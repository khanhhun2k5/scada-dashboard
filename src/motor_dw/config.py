"""Cấu hình dùng chung. Module này không phụ thuộc module nào khác trong gói."""
from __future__ import annotations

from dataclasses import dataclass, replace
from datetime import datetime
from pathlib import Path


@dataclass(frozen=True)
class ProjectPaths:
    """Vị trí các vùng dữ liệu, suy ra từ thư mục gốc của dự án."""

    root: Path

    @property
    def raw(self) -> Path:
        return self.root / "data" / "raw"

    @property
    def oltp_db(self) -> Path:
        return self.root / "data" / "oltp" / "cmms.sqlite"

    @property
    def fault_truth(self) -> Path:
        return self.root / "data" / "oltp" / "fault_truth.csv"

    @property
    def warehouse_db(self) -> Path:
        return self.root / "data" / "warehouse" / "motor_dw.duckdb"

    @property
    def export(self) -> Path:
        return self.root / "data" / "warehouse" / "powerbi"

    @property
    def site_map(self) -> Path:
        return self.root / "dashboard" / "ban_do_nha_may.svg"

    @property
    def web_data(self) -> Path:
        return self.root / "web" / "data.js"

    @property
    def sql(self) -> Path:
        return self.root / "sql"


@dataclass(frozen=True)
class InsulationClass:
    """Cấp cách điện và ngưỡng vận hành (°C).

    `limit_c` theo cấp chịu nhiệt IEC 60085. Hai ngưỡng cảnh báo là GIẢ ĐỊNH
    của dự án: cảnh báo = giới hạn - 25, nguy hiểm = giới hạn - 10.
    """

    code: str
    limit_c: int
    rated_rise_c: float

    @property
    def warning_c(self) -> int:
        return self.limit_c - 25

    @property
    def critical_c(self) -> int:
        return self.limit_c - 10


INSULATION_CLASSES: dict[str, InsulationClass] = {
    "B": InsulationClass("B", 130, 68.0),
    "F": InsulationClass("F", 155, 88.0),
    "H": InsulationClass("H", 180, 110.0),
}

LEGACY_THRESHOLD_C = 100.0
"""Ngưỡng chung mà hệ thống giám sát cũ áp cho mọi động cơ."""


@dataclass(frozen=True)
class SimulationConfig:
    """Tham số bộ sinh dữ liệu. Cùng cấu hình thì cho ra cùng dữ liệu.

    `history_start` thêm giai đoạn trước `start`, sinh bằng hạt giống riêng nên không làm đổi
    dữ liệu từ `start` trở đi. Đặt bằng `start` để không sinh lịch sử.
    """

    history_start: datetime = datetime(2025, 1, 1)
    start: datetime = datetime(2026, 6, 1)
    end: datetime = datetime(2026, 12, 1)
    interval_minutes: int = 10
    seed: int = 20261224
    missing_rate: float = 0.004
    duplicate_rate: float = 0.002
    spike_rate: float = 0.0008

    @property
    def steps(self) -> int:
        return int((self.end - self.start).total_seconds() // 60 // self.interval_minutes)

    @property
    def history(self) -> SimulationConfig:
        """Cấu hình của giai đoạn lịch sử, kết thúc đúng lúc giai đoạn chính bắt đầu."""
        return replace(self, start=self.history_start, end=self.start, seed=self.seed + 1)

    @property
    def steps_per_day(self) -> int:
        return 24 * 60 // self.interval_minutes


def default_paths() -> ProjectPaths:
    return ProjectPaths(Path(__file__).resolve().parents[2])
