"""Gộp các tệp Parquet thành một tệp JavaScript cho bản web tĩnh.

Tệp là `window.DATA = {...}` thay vì JSON để mở được index.html ngay từ ổ đĩa, không cần máy chủ.
Module chỉ gộp và làm gọn; các độ đo được tính trong web/metrics.js, theo đúng DAX của bản Power BI.
"""
from __future__ import annotations

import json
from typing import Any

import duckdb

from motor_dw.config import ProjectPaths
from motor_dw.site_map import plan_shapes

TABLES = (
    "dim_date", "dim_motor", "dim_cause", "fact_motor_hour", "fact_overheat_episode", "fact_legacy_alert", "fact_work_order",
    "fact_motor_outlook", "fact_motor_status", "fact_motor_sign", "fact_motor_load_point", "fact_motor_event",
)

# Ngày được ghi bằng số thứ tự tính từ ngày đầu (0, 1, 2...). Mỗi truy vấn trả (motor_code, ...) theo thứ tự cố định.
_QUERIES = {
    # [ngày, khung 4 giờ, phút quá nhiệt], chỉ gồm khung có quá nhiệt.
    "hot": """SELECT motor_code, day, hour_key // 4, sum(warning_minutes + critical_minutes)::INTEGER AS minutes
        FROM hour GROUP BY ALL HAVING minutes > 0 ORDER BY ALL""",
    # [ngày, nguyên nhân, phút quá nhiệt]. Mỗi giờ quá nhiệt thuộc đúng một đợt, vì các đợt cách nhau hơn 60 phút;
    # nhờ vậy đợt kéo qua đêm được chia đúng ngày, và tổng theo nguyên nhân bằng tổng của "hot".
    "hotCauses": """SELECT h.motor_code, h.day, e.cause_key, sum(h.warning_minutes + h.critical_minutes)::INTEGER
        FROM hour h JOIN dim_date d USING (date_key) JOIN episode e ON e.motor_code = h.motor_code
            AND d.full_date + to_hours(h.hour_key) BETWEEN date_trunc('hour', e.started_at) AND e.ended_at - INTERVAL 1 SECOND
        WHERE h.warning_minutes + h.critical_minutes > 0 GROUP BY ALL ORDER BY ALL""",
    # [từ ngày, cảnh báo, nguy hiểm, giới hạn]; có nhiều dòng khi máy được quấn lại sang cấp cách điện khác.
    "limits": """SELECT motor_code, greatest(date_diff('day', (SELECT min(full_date) FROM dim_date), min(valid_from)::DATE), 0) AS since, warning_c, critical_c, limit_c
        FROM dim_motor GROUP BY motor_code, warning_c, critical_c, limit_c ORDER BY motor_code, since""",
    "legacy": """SELECT motor_code, day, count(*) FROM fact_legacy_alert JOIN motor USING (motor_key) JOIN day USING (date_key)
        GROUP BY ALL ORDER BY ALL""",
    # [ngày bắt đầu, nguyên nhân, phút quá nhiệt, có chạm giới hạn]
    "episodes": """SELECT motor_code, day, cause_key, hot_minutes, (margin_min_c < 0)::INTEGER
        FROM fact_overheat_episode JOIN motor USING (motor_key) JOIN day ON date_key = start_date_key ORDER BY motor_code, started_at""",
    # [ngày thứ mấy, dự báo, thấp, cao]
    "forecast": """SELECT motor_code, horizon_day, round(forecast_c, 2), round(low_c, 2), round(high_c, 2)
        FROM fact_motor_outlook JOIN motor USING (motor_key) WHERE forecast_c IS NOT NULL ORDER BY motor_code, horizon_day""",
    "signs": """SELECT motor_code, sign_name, round(value, 2), unit, threshold::DOUBLE, round(threshold_ratio, 4)
        FROM fact_motor_sign JOIN motor USING (motor_key) ORDER BY motor_code, threshold_ratio DESC""",
    # [là bảy ngày cuối, tải %, độ nóng hơn môi trường]
    "loads": """SELECT motor_code, (period_name = 'Bảy ngày cuối')::INTEGER AS recent, round(load_pct, 1), round(rise_c, 1)
        FROM fact_motor_load_point JOIN motor USING (motor_key) ORDER BY motor_code, recent, point_ts""",
    # [ngày, loại, chi tiết, giờ, °C], mới nhất ở trên.
    "events": """SELECT motor_code, day, event_type, detail, round(hours, 1), round(peak_c, 1)
        FROM fact_motor_event JOIN motor USING (motor_key) JOIN day USING (date_key) ORDER BY motor_code, event_at DESC, event_type""",
    # [bước, ngày hết hạn, tổ phụ trách, phút dừng máy], chỉ lệnh sửa chữa.
    "repairs": """SELECT motor_code, progress_step, date_diff('day', (SELECT min(full_date) FROM dim_date), due_at::DATE), assigned_to, downtime_minutes
        FROM fact_work_order JOIN motor USING (motor_key) WHERE order_type = 'Sửa chữa' ORDER BY motor_code, opened_at""",
}


def _connect(paths: ProjectPaths) -> duckdb.DuckDBPyConnection:
    db = duckdb.connect()
    for table in TABLES:
        source = (paths.export / f"{table}.parquet").as_posix().replace("'", "''")
        db.execute(f"CREATE VIEW {table} AS SELECT * FROM '{source}'")
    db.execute("CREATE TABLE motor AS SELECT motor_key, motor_code FROM dim_motor")
    db.execute("CREATE TABLE day AS SELECT date_key, date_diff('day', min(full_date) OVER (), full_date)::INTEGER AS day FROM dim_date")
    db.execute("CREATE TABLE episode AS SELECT motor_code, cause_key, started_at, ended_at FROM fact_overheat_episode JOIN motor USING (motor_key)")
    db.execute("CREATE TABLE hour AS SELECT * FROM fact_motor_hour JOIN motor USING (motor_key) JOIN day USING (date_key)")
    return db


def _records(db: duckdb.DuckDBPyConnection, sql: str) -> list[dict[str, Any]]:
    cursor = db.execute(sql)
    names = [c[0] for c in cursor.description]
    return [dict(zip(names, row)) for row in cursor.fetchall()]


def _motors(db: duckdb.DuckDBPyConnection) -> dict[str, dict[str, Any]]:
    rows = _records(db, """SELECT motor_code AS code, equipment AS name, area_name AS area, manufacturer AS maker, power_kw AS kw,
            criticality, year(install_date) AS installed, insulation_class AS insulation, warning_c AS warning, critical_c AS critical,
            limit_c AS "limit", position_code AS position, building, floor_name AS floor, elevation_m AS elevation, site_x_m AS x, site_y_m AS y,
            grid_ref AS grid, latitude AS lat, longitude AS lon, isolation_panel AS panel, walk_from_workshop_m AS walk, walk_route AS route
        FROM dim_motor WHERE is_current ORDER BY motor_code""")
    return {row["code"]: row | {name: [] for name in _QUERIES} for row in rows}


def _add_daily(db: duckdb.DuckDBPyConnection, motors: dict[str, dict[str, Any]]) -> None:
    """Chuỗi theo ngày, phần tử thứ i là ngày thứ i: đỉnh, xu hướng, chỉ số nhiệt trở, môi trường."""
    rows = db.execute("""
        WITH outlook AS (
            SELECT motor_code, day, round(peak_c, 1) AS peak, round(trend_c, 1) AS trend
            FROM fact_motor_outlook JOIN motor USING (motor_key) JOIN day USING (date_key) WHERE horizon_day = 0
        ), hourly AS (
            SELECT motor_code, day, round(sum(cooling_index_sum) / nullif(sum(cooling_index_readings), 0), 3) AS cooling,
                round(sum(ambient_sum_c) / nullif(sum(ambient_readings), 0), 1) AS ambient
            FROM hour GROUP BY ALL
        )
        SELECT c.motor_code, list(peak ORDER BY day), list(trend ORDER BY day), list(cooling ORDER BY day), list(ambient ORDER BY day)
        FROM (SELECT DISTINCT motor_code FROM motor) c CROSS JOIN day
        LEFT JOIN outlook USING (motor_code, day) LEFT JOIN hourly USING (motor_code, day) GROUP BY ALL""").fetchall()
    for code, *series in rows:
        motors[code].update(zip(("peak", "trend", "cooling", "ambient"), series))


def _add_weeks(db: duckdb.DuckDBPyConnection, motors: dict[str, dict[str, Any]]) -> None:
    """`weeks[0]` là 7 ngày cuối, `weeks[1]` là 7 ngày trước đó: [đỉnh, biên nhiệt nhỏ nhất, chỉ số nhiệt trở]."""
    for motor in motors.values():
        motor["weeks"] = [None, None]
    for code, week, *values in db.execute("""
            SELECT motor_code, ((SELECT max(day) FROM day) - day) // 7 AS week, round(max(winding_max_c), 1), round(min(margin_min_c), 1),
                round(sum(cooling_index_sum) / nullif(sum(cooling_index_readings), 0), 4)
            FROM hour GROUP BY ALL HAVING week < 2""").fetchall():
        motors[code]["weeks"][week] = values


def _add_status(db: duckdb.DuckDBPyConnection, motors: dict[str, dict[str, Any]]) -> None:
    """`status[0]` là cuối ngày cuối, `status[1]` là 7 ngày trước đó. `serious`: số ngày liền tới ngày cuối ở mức Cao hoặc Khẩn cấp."""
    for motor in motors.values():
        motor["status"] = [None, None]
    for row in _records(db, """
            SELECT motor_code, ((SELECT max(day) FROM day) - day) // 7 AS week, alert_level AS level, is_rising AS rising, is_cooled AS cooled,
                is_surging AS surging, days_to_limit AS days, earliest_days AS earliest, latest_days AS latest, due_in_days AS due
            FROM fact_motor_status JOIN motor USING (motor_key) JOIN day USING (date_key)
            WHERE (SELECT max(day) FROM day) - day IN (0, 7)"""):
        motors[row.pop("motor_code")]["status"][row.pop("week")] = row
    for code, days in db.execute("""
            SELECT motor_code, (SELECT max(day) FROM day) - coalesce(max(day) FILTER (alert_level > 2), -1)
            FROM fact_motor_status JOIN motor USING (motor_key) JOIN day USING (date_key) GROUP BY ALL""").fetchall():
        motors[code]["serious"] = days


def build_web_data(paths: ProjectPaths) -> dict[str, Any]:
    with _connect(paths) as db:
        motors = _motors(db)
        for name, sql in _QUERIES.items():
            for code, *values in db.execute(sql).fetchall():
                motors[code][name].append(values)
        _add_daily(db, motors)
        _add_weeks(db, motors)
        _add_status(db, motors)
        first, days = db.execute("SELECT min(full_date)::VARCHAR, count(*) FROM dim_date").fetchone()
        reporting = db.execute("""SELECT count(DISTINCT motor_code) FROM hour
            WHERE valid_readings > 0 AND day = (SELECT max(day) FROM day)""").fetchone()[0]
        causes = db.execute("SELECT cause_name, recommended_action FROM dim_cause ORDER BY cause_key").fetchall()
    return {
        "first": first, "days": days, "reporting": reporting, "causes": causes, "motors": list(motors.values()),
        "plan": plan_shapes(), "planDetail": plan_shapes(4.6, detailed=True),
    }


def export_web_data(paths: ProjectPaths) -> int:
    """Ghi web/data.js, trả về số byte."""
    text = json.dumps(build_web_data(paths), ensure_ascii=False, separators=(",", ":"))
    paths.web_data.parent.mkdir(parents=True, exist_ok=True)
    return paths.web_data.write_bytes(f"window.DATA={text};\n".encode())
