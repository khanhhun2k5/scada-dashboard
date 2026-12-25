"""Dữ liệu thưa (mỗi giờ một lần đo) sinh trong thư mục tạm, không chạm vào data/ của dự án."""
from __future__ import annotations

import shutil
import sys
from dataclasses import replace
from datetime import datetime
from pathlib import Path

import duckdb
import pytest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))

from motor_dw.config import ProjectPaths, SimulationConfig  # noqa: E402
from motor_dw.etl.pipeline import WarehousePipeline  # noqa: E402
from motor_dw.simulation.writer import generate_sources  # noqa: E402

SMALL = SimulationConfig(start=datetime(2026, 6, 1), end=datetime(2026, 12, 1), interval_minutes=60)


@pytest.fixture(scope="session")
def paths(tmp_path_factory) -> ProjectPaths:
    root = tmp_path_factory.mktemp("motor_dw")
    shutil.copytree(ROOT / "sql", root / "sql")
    return ProjectPaths(root)


@pytest.fixture(scope="session")
def summary(paths) -> dict[str, int]:
    return generate_sources(SMALL, paths)


@pytest.fixture(scope="session")
def warehouse(paths, summary):
    from motor_dw.etl.pipeline import EtlSettings

    WarehousePipeline(paths, EtlSettings(sample_minutes=60, episode_gap_minutes=120)).run()
    with duckdb.connect(str(paths.warehouse_db), read_only=True) as db:
        yield db


@pytest.fixture(scope="session")
def surge_warehouse(tmp_path_factory):
    """Đo mỗi 10 phút như thật: quá tải làm nóng máy trong một đến hai giờ nên dữ liệu mỗi giờ quá thưa."""
    root = tmp_path_factory.mktemp("surge")
    shutil.copytree(ROOT / "sql", root / "sql")
    paths = ProjectPaths(root)
    generate_sources(replace(SMALL, history_start=SMALL.start, interval_minutes=10), paths)
    WarehousePipeline(paths).run()
    with duckdb.connect(str(paths.warehouse_db), read_only=True) as db:
        yield db
