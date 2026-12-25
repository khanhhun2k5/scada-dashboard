import shutil
from xml.etree import ElementTree
from dataclasses import replace

import pandas as pd
import pytest

from conftest import SMALL
from motor_dw.config import INSULATION_CLASSES, ProjectPaths
from motor_dw.etl.pipeline import EXPORT_TABLES, DataQualityError, WarehousePipeline
from motor_dw.olap import load_queries
from motor_dw.simulation.site_plan import BUILDINGS, POSITIONS, ROADS, ROUND_STRUCTURES, walking_distance, walking_route
from motor_dw.site_map import render_site_map, short_name
from motor_dw.simulation.writer import generate_sources


def scalar(db, sql):
    return db.execute(sql).fetchone()[0]


def test_thresholds_are_ordered():
    assert all(c.warning_c < c.critical_c < c.limit_c for c in INSULATION_CLASSES.values())


def test_all_checks_pass(warehouse):
    assert scalar(warehouse, "SELECT sum(violations) FROM etl.check_result") == 0


def test_dirty_data_is_injected_and_removed(warehouse):
    assert scalar(warehouse, "SELECT min(affected_rows) FROM etl.quality_event") > 0
    assert scalar(warehouse, "SELECT max(winding_c) FROM dw.fact_reading") < 250
    assert scalar(warehouse, "SELECT min(winding_c) FROM dw.fact_reading") > 0


def test_scd2_keeps_history(warehouse):
    rows = warehouse.execute(
        "SELECT insulation_class, warning_c, is_current FROM dw.dim_motor WHERE motor_code = 'DC-02' ORDER BY valid_from").fetchall()
    assert rows == [("F", 130, False), ("H", 155, True)]


def test_moved_motor_keeps_old_position_in_history(warehouse):
    rows = warehouse.execute(
        "SELECT area_name, building FROM dw.dim_motor WHERE motor_code = 'DC-33' ORDER BY valid_from").fetchall()
    assert rows == [("Khí nén và bơm", "Trạm khí nén"), ("Nghiền", "Nhà nghiền xi măng")]


def test_every_position_is_inside_its_building():
    buildings = {b.name: b for b in BUILDINGS}
    for p in POSITIONS:
        b = buildings[p.building]
        assert b.area_id == p.area_id
        assert b.x < p.site_x_m < b.x + b.width and b.y < p.site_y_m < b.y + b.height


def test_buildings_do_not_overlap_each_other_or_roads():
    boxes = [(b.name, b.x, b.y, b.x + b.width, b.y + b.height) for b in BUILDINGS]
    boxes += [(s.name, s.x - s.radius, s.y - s.radius, s.x + s.radius, s.y + s.radius) for s in ROUND_STRUCTURES]
    roads = [(f"đường {r}", *(v - r.width / 2 for v in (min(r.x1, r.x2), min(r.y1, r.y2))),
              *(v + r.width / 2 for v in (max(r.x1, r.x2), max(r.y1, r.y2)))) for r in ROADS]
    for i, a in enumerate(boxes):
        for b in boxes[i + 1:] + roads:
            assert a[3] <= b[1] or b[3] <= a[1] or a[4] <= b[2] or b[4] <= a[2], (a[0], b[0])


def test_walking_route_reaches_motor_from_workshop():
    for p in POSITIONS:
        route = walking_route(p)
        assert route[-1] == (p.site_x_m, p.site_y_m) and walking_distance(p) > 0
        assert all(a[0] == b[0] or a[1] == b[1] for a, b in zip(route, route[1:]))


def test_site_map_is_valid_and_names_every_building():
    text = "".join(ElementTree.fromstring(render_site_map()).itertext())
    assert all(short_name(b.name) in text for b in BUILDINGS)


def test_facts_use_version_valid_at_reading_time(warehouse):
    assert scalar(warehouse, """SELECT count(*) FROM dw.fact_reading f JOIN dw.dim_motor m USING (motor_key)
                                WHERE f.reading_ts < m.valid_from OR f.reading_ts >= m.valid_to""") == 0


def test_severity_matches_class_threshold(warehouse):
    assert scalar(warehouse, """SELECT count(*) FROM dw.fact_reading f JOIN dw.dim_motor m USING (motor_key)
        WHERE (severity_key >= 1) <> coalesce(winding_c >= warning_c, false)
           OR (severity_key = 2) <> coalesce(winding_c >= critical_c, false)""") == 0


def test_hourly_average_matches_atomic(warehouse):
    hourly = scalar(warehouse, "SELECT sum(winding_sum_c) / sum(valid_readings) FROM dw.fact_motor_hour")
    assert hourly == pytest.approx(scalar(warehouse, "SELECT avg(winding_c) FROM dw.fact_reading"))


def test_diagnosis_agrees_with_simulated_truth(warehouse, paths):
    truth = pd.read_csv(paths.fault_truth, parse_dates=["start_at", "end_at"])
    episodes = warehouse.execute("""SELECT motor_code, started_at, cause_code FROM dw.fact_overheat_episode
        JOIN dw.dim_motor USING (motor_key) JOIN dw.dim_cause USING (cause_key)""").df()
    joined = episodes.merge(truth, on="motor_code")
    joined = joined[(joined.started_at >= joined.start_at) & (joined.started_at <= joined.end_at)]
    correct = joined.assign(ok=joined.cause_code == joined.kind).groupby(["motor_code", "started_at"]).ok.any()
    assert correct.mean() > 0.8


def test_forecast_beats_repeating_last_day(warehouse):
    ours, naive = warehouse.execute("""SELECT sum(mean_error_c * trials) / sum(trials), sum(naive_error_c * trials) / sum(trials)
        FROM dw.fact_forecast_error WHERE is_rising""").fetchone()
    assert ours < naive


def test_outlook_does_not_mix_past_and_future(warehouse):
    assert scalar(warehouse, """SELECT count(*) FROM dw.fact_motor_outlook
        WHERE (horizon_day > 0 AND peak_c IS NOT NULL) OR (horizon_day > 0 AND forecast_c IS NULL)""") == 0


def test_forecast_line_starts_where_trend_ends(warehouse):
    joined = warehouse.execute("""SELECT count(*), count(*) FILTER (forecast_c = trend_c) FROM dw.fact_motor_outlook
        WHERE horizon_day = 0 AND forecast_c IS NOT NULL""").fetchone()
    assert joined == (40, 40)


def test_backtest_covers_more_days_than_forecast(warehouse):
    assert scalar(warehouse, "SELECT max(horizon_day) FROM dw.fact_forecast_error") > scalar(
        warehouse, "SELECT max(horizon_day) FROM dw.fact_motor_outlook")


def test_alert_level_follows_rules(warehouse):
    assert scalar(warehouse, """SELECT count(*) FROM dw.fact_motor_status
        WHERE alert_level <> CASE WHEN days_to_limit <= 3 OR is_surging THEN 1 WHEN days_to_limit <= 7 OR hot_hours_7d >= 12 OR margin_7d_c < 5 THEN 2
                                  WHEN hot_hours_7d > 0 THEN 3 ELSE 4 END""") == 0


def test_every_motor_has_four_signs(warehouse):
    assert warehouse.execute("SELECT count(*), min(value) >= 0 FROM dw.fact_motor_sign").fetchone() == (160, True)


def test_history_does_not_change_current_period(paths, summary, tmp_path):
    alone = ProjectPaths(tmp_path)
    shutil.copytree(paths.sql, alone.sql)
    generate_sources(replace(SMALL, history_start=SMALL.start), alone)
    name = "telemetry_2026-06.csv.gz"
    assert pd.read_csv(alone.raw / name).equals(pd.read_csv(paths.raw / name))


def test_export_writes_every_table(warehouse, paths):
    assert {p.stem for p in paths.export.glob("*.parquet")} == set(EXPORT_TABLES)


@pytest.mark.parametrize("name", load_queries(__import__("pathlib").Path(__file__).resolve().parents[1] / "sql"))
def test_olap_query_returns_rows(warehouse, paths, name):
    assert not warehouse.execute(load_queries(paths.sql)[name]).df().empty


def test_failed_check_blocks_export(paths, warehouse, tmp_path):
    broken = ProjectPaths(tmp_path)
    shutil.copytree(paths.root / "sql", tmp_path / "sql")
    shutil.copytree(paths.root / "data" / "oltp", tmp_path / "data" / "oltp")
    shutil.copytree(paths.raw, broken.raw)
    checks = tmp_path / "sql" / "warehouse" / "04_checks.sql"
    checks.write_text("SELECT 'luôn sai' AS check_name, 1 AS violations", encoding="utf-8")
    with pytest.raises(DataQualityError):
        WarehousePipeline(broken).run()
    assert not broken.export.exists()


def test_thermal_relay_limits_overheating(warehouse):
    # Rơ-le cắt khi chạm giới hạn nên máy không thể chạy lâu ở trên giới hạn.
    above, total = warehouse.execute("SELECT count(*) FILTER (margin_c < -2 AND is_running), count(*) FROM dw.fact_reading").fetchone()
    assert above / total < 0.0005


def test_kiln_area_stops_together_in_planned_stop(warehouse):
    assert scalar(warehouse, """SELECT count(*) FROM dw.fact_reading JOIN dw.dim_motor USING (motor_key)
        WHERE area_name = 'Lò nung' AND reading_ts >= '2026-08-10' AND reading_ts < '2026-08-15' AND is_running""") == 0


def test_cement_mills_avoid_peak_tariff(warehouse):
    assert scalar(warehouse, """SELECT count(*) FROM dw.fact_reading JOIN dw.dim_motor USING (motor_key)
        WHERE equipment LIKE 'Máy nghiền bi%' AND is_running AND isodow(reading_ts) <> 7
          AND ((reading_ts < '2026-11-01' AND hour(reading_ts) IN (17, 18, 19)) OR (reading_ts >= '2026-11-01' AND hour(reading_ts) IN (18, 19, 20, 21)))""") == 0


def test_work_order_steps_are_in_order(warehouse):
    assert scalar(warehouse, """SELECT count(*) FROM dw.fact_work_order
        WHERE accepted_at < opened_at OR started_at < accepted_at OR completed_at < started_at OR assigned_to IS NULL""") == 0


def test_open_order_waits_for_repair(warehouse):
    assert warehouse.execute("""SELECT motor_code, progress_step FROM dw.fact_work_order JOIN dw.dim_motor USING (motor_key)
        WHERE progress_step < 4""").fetchall() == [("DC-15", 2)]


def test_repair_is_due_before_limit_can_be_reached(warehouse):
    assert scalar(warehouse, """SELECT count(*) FROM dw.fact_motor_status
        WHERE (alert_level <= 2) <> (due_in_days IS NOT NULL) OR (due_in_days > 0 AND due_in_days >= earliest_days)""") == 0


def test_expected_day_is_inside_its_range(warehouse):
    assert scalar(warehouse, """SELECT count(*) FROM dw.fact_motor_status
        WHERE is_rising AND (earliest_days > days_to_limit OR latest_days < days_to_limit)""") == 0


def test_cooled_motor_is_not_urgent_without_new_risk(warehouse):
    assert scalar(warehouse, "SELECT count(*) FROM dw.fact_motor_status WHERE is_cooled") > 0
    assert scalar(warehouse, """SELECT count(*) FROM dw.fact_motor_status
        WHERE is_cooled AND alert_level = 1 AND days_to_limit IS NULL AND NOT is_surging""") == 0


def test_surge_warning_comes_before_limit(surge_warehouse):
    total, reached, shortest = surge_warehouse.execute(
        "SELECT count(*), count(reached_at), min(lead_minutes) FROM dw.fact_surge_warning").fetchone()
    assert reached / total > 0.3 and shortest > 0


def test_surge_warning_catches_most_overload_trips(surge_warehouse):
    # Lần chạm đầu tiên sau ít nhất 12 giờ không chạm; cảnh báo phải có trước đó.
    trips, warned = surge_warehouse.execute("""WITH over AS (
            SELECT motor_code, reading_ts, lag(reading_ts) OVER (PARTITION BY motor_code ORDER BY reading_ts) AS previous
            FROM dw.fact_reading JOIN dw.dim_motor USING (motor_key) WHERE margin_c < 0
        ), trip AS (SELECT * FROM over WHERE previous IS NULL OR reading_ts - previous > INTERVAL 12 HOURS)
        SELECT count(*), count(*) FILTER (EXISTS (SELECT 1 FROM dw.fact_surge_warning s JOIN dw.dim_motor m USING (motor_key)
            WHERE m.motor_code = trip.motor_code AND s.warned_at < trip.reading_ts AND s.ended_at >= trip.reading_ts - INTERVAL 1 HOUR)) FROM trip""").fetchone()
    assert trips > 5 and warned / trips > 0.7
