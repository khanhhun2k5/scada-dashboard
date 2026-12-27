"""Bản web: dữ liệu xuất ra khớp kho, và các độ đo cho kết luận đúng."""
import json
import shutil
import subprocess
from pathlib import Path

import pytest

from motor_dw.web_export import export_web_data

WEB = Path(__file__).resolve().parents[1] / "web"


@pytest.fixture(scope="module")
def web(paths, warehouse):
    export_web_data(paths)
    text = paths.web_data.read_text(encoding="utf-8")
    return json.loads(text.removeprefix("window.DATA=").removesuffix(";\n"))


def test_web_has_every_current_motor_and_day(web):
    assert len(web["motors"]) == 40
    assert all(len(m[name]) == web["days"] for m in web["motors"] for name in ("peak", "trend", "cooling", "ambient"))
    assert all(len(m["forecast"]) == 15 and None not in m["status"] + m["weeks"] for m in web["motors"])


def test_web_totals_match_warehouse(web, warehouse):
    hot, episodes, alerts, events = warehouse.execute("""SELECT (SELECT sum(warning_minutes + critical_minutes) FROM dw.fact_motor_hour),
        (SELECT count(*) FROM dw.fact_overheat_episode), (SELECT count(*) FROM dw.fact_legacy_alert), (SELECT count(*) FROM dw.fact_motor_event)""").fetchone()
    motors = web["motors"]
    assert sum(h[2] for m in motors for h in m["hot"]) == hot
    assert sum(len(m["episodes"]) for m in motors) == episodes
    assert sum(h[2] for m in motors for h in m["hotCauses"]) == hot
    assert sum(a[1] for m in motors for a in m["legacy"]) == alerts
    assert sum(len(m["events"]) for m in motors) == events


def test_web_hot_time_is_split_by_real_day(web):
    """Đợt kéo qua đêm phải chia đúng ngày: cùng tổng với "hot" từng ngày và không máy nào nóng quá 24 giờ một ngày."""
    for motor in web["motors"]:
        by_day, by_cause = {}, {}
        for day, _, minutes in motor["hot"]:
            by_day[day] = by_day.get(day, 0) + minutes
        for day, _, minutes in motor["hotCauses"]:
            by_cause[day] = by_cause.get(day, 0) + minutes
        assert by_cause == by_day
        assert max(by_day.values(), default=0) <= 24 * 60


def test_web_limits_follow_rewinding(web, warehouse):
    """DC-02 được quấn lại từ cấp F lên cấp H, nên số đo cũ phải so với ngưỡng cũ."""
    limits = {m["code"]: m["limits"] for m in web["motors"]}
    changed = warehouse.execute("SELECT date_diff('day', (SELECT min(full_date) FROM dw.dim_date), valid_from::DATE) FROM dw.dim_motor WHERE motor_code = 'DC-02' AND is_current").fetchone()[0]
    assert limits["DC-02"] == [[0, 130, 145, 155], [changed, 155, 170, 180]]
    assert all(len(rows) == 1 for code, rows in limits.items() if code != "DC-02")


def test_web_counts_days_at_serious_level(web, warehouse):
    expected = dict(warehouse.execute("""SELECT motor_code, count(*) FROM (
            SELECT motor_code, alert_level, max(CASE WHEN alert_level > 2 THEN date_key ELSE 0 END) OVER (PARTITION BY motor_code) AS calm, date_key
            FROM dw.fact_motor_status JOIN dw.dim_motor USING (motor_key)) WHERE date_key > calm GROUP BY motor_code""").fetchall())
    assert {m["code"]: m["serious"] for m in web["motors"] if m["serious"]} == expected


@pytest.mark.skipif(shutil.which("node") is None, reason="cần Node.js")
def test_published_metrics():
    """Giá trị chuẩn đọc từ bản Power BI, trừ thẻ "chạm giới hạn sau" của bản web nêu khoảng ngày trước."""
    script = """
        global.window = {}; require(process.argv[1] + '/data.js'); const data = window.DATA; delete global.window;
        const M = require(process.argv[1] + '/metrics.js').create(data), all = M.motors, m = [...all].sort(M.byRisk)[0];
        const cards = [M.homeCards(all, m), M.trendCards(all, m), M.motorCards(m)].map((p) => p.map((c) => [c.value, c.change.text]));
        console.log(JSON.stringify([m.code, M.homeHeadline(all), M.trendHeadline(m), M.motorHeadline(m), cards]));"""
    done = subprocess.run(["node", "-e", script, WEB.as_posix()], capture_output=True, text=True, encoding="utf-8", check=True)
    assert json.loads(done.stdout) == [
        "DC-15",
        "Dừng DC-15 để vệ sinh đường gió và quạt, đã trễ 2 ngày; mở lệnh sửa cho DC-22",
        "DC-15 có thể chạm giới hạn từ 01/12, khả năng cao nhất 03/12",
        "Mức khẩn cấp. Dừng máy: vệ sinh đường gió và quạt, hạn 28/11 (trễ 2 ngày)",
        [
            [["1", "+ DC-15"], ["233", "▲ 63%"], ["0,5", "▼ 7,5 °C"], ["2", "1 trễ hạn"]],
            [["2", "Không đổi"], ["166", "▲ 14 °C"], ["493", "▲ 434 giờ"], ["1–14+", "Dễ nhất: 3"]],
            [["154,5", "▲ 7,5 °C"], ["0,5", "▼ 7,5 °C"], ["1,5", "▲ 6%"], ["122", "▲ 22 giờ"]],
        ],
    ]


@pytest.mark.skipif(shutil.which("node") is None, reason="cần Node.js")
def test_home_headline_names_urgent_motors_hidden_by_filter():
    script = """
        global.window = {}; require(process.argv[1] + '/data.js'); const data = window.DATA; delete global.window;
        const M = require(process.argv[1] + '/metrics.js').create(data), pick = (code) => M.homeHeadline(M.motors.filter((m) => m.code === code));
        console.log(JSON.stringify([pick('DC-06'), pick('không có'), pick('DC-15')]));"""
    done = subprocess.run(["node", "-e", script, WEB.as_posix()], capture_output=True, text=True, encoding="utf-8", check=True)
    normal, empty, urgent = json.loads(done.stdout)
    assert normal == "Không có động cơ khẩn cấp trong bộ lọc; ngoài bộ lọc còn DC-15 khẩn cấp"
    assert empty.endswith("ngoài bộ lọc còn DC-15 khẩn cấp")
    assert "ngoài bộ lọc" not in urgent


@pytest.mark.skipif(shutil.which("node") is None, reason="cần Node.js")
def test_table_cells_sort_by_meaning_not_by_text():
    script = """
        const { compareCells } = require(process.argv[1] + '/metrics.js'), sort = (list, dir) => [...list].sort((a, b) => compareCells(a, b, dir));
        console.log(JSON.stringify([sort(['1.014', '59', '', '9,5', '-2'], 1), sort(['1.014', '', '59'], -1), sort(['02/01/2026', '30/11/2025', '15/12/2025'], 1),
            sort(['Bình thường', 'Cao', 'Khẩn cấp', 'Theo dõi'], 1), sort(['DC-15', 'DC-02', 'DC-9'], 1)]));"""
    done = subprocess.run(["node", "-e", script, WEB.as_posix()], capture_output=True, text=True, encoding="utf-8", check=True)
    assert json.loads(done.stdout) == [
        ["-2", "9,5", "59", "1.014", ""], ["1.014", "59", ""], ["30/11/2025", "15/12/2025", "02/01/2026"],
        ["Khẩn cấp", "Cao", "Theo dõi", "Bình thường"], ["DC-02", "DC-9", "DC-15"],
    ]
