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
    assert sum(a[1] for m in motors for a in m["legacy"]) == alerts
    assert sum(len(m["events"]) for m in motors) == events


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
