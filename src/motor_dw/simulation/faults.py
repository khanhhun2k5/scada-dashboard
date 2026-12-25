"""Kịch bản sự cố. Đây là "sự thật" của mô phỏng, ETL không được đọc."""
from __future__ import annotations

from dataclasses import dataclass
from enum import StrEnum

import numpy as np

from motor_dw.config import SimulationConfig


class FaultKind(StrEnum):
    COOLING = "COOLING"
    OVERLOAD = "OVERLOAD"
    BEARING = "BEARING"
    VOLTAGE = "VOLTAGE"


@dataclass(frozen=True)
class Fault:
    """Một sự cố trên một động cơ, tính theo bước thời gian [start, end)."""

    kind: FaultKind
    motor_code: str
    start_step: int
    end_step: int
    severity: float
    resolved: bool = True


# (động cơ, ngày bắt đầu, số ngày, mức độ, đã xử lý chưa); ngày tính từ đầu giai đoạn
FaultRow = tuple[str, int, int, float, bool]


@dataclass(frozen=True)
class FaultPlan:
    """Các sự cố được đặt sẵn trong một giai đoạn mô phỏng."""

    cooling: tuple[FaultRow, ...]
    bearing: tuple[FaultRow, ...]
    voltage: tuple[FaultRow, ...]
    overload_count: int


CURRENT_PLAN = FaultPlan(
    cooling=(
        ("DC-14", 12, 34, 0.78, True), ("DC-14", 98, 38, 0.82, True),
        ("DC-17", 30, 30, 0.70, True), ("DC-17", 120, 32, 0.74, True),
        ("DC-20", 58, 34, 0.72, True), ("DC-04", 75, 30, 0.74, True),
        ("DC-08", 20, 26, 0.62, True), ("DC-08", 135, 28, 0.68, True),
        ("DC-15", 118, 95, 0.53, False), ("DC-22", 122, 95, 0.90, False),
        ("DC-24", 88, 24, 0.62, True), ("DC-36", 45, 24, 0.60, True),
    ),
    bearing=(
        ("DC-03", 40, 16, 1.0, True), ("DC-11", 102, 18, 1.1, True),
        ("DC-26", 66, 14, 0.9, True), ("DC-35", 128, 16, 1.0, True),
    ),
    voltage=(
        ("DC-12", 52, 4, 0.42, True), ("DC-30", 110, 3, 0.45, True),
        ("DC-39", 84, 4, 0.40, True), ("DC-19", 141, 3, 0.42, True),
    ),
    overload_count=75,
)

# Lịch sử từ 01/01/2025 (516 ngày). Bụi và nóng làm tắc làm mát dày hơn trong tháng 4 đến 9.
HISTORY_PLAN = FaultPlan(
    cooling=(
        ("DC-17", 12, 28, 0.62, True), ("DC-08", 55, 30, 0.66, True), ("DC-14", 92, 34, 0.78, True),
        ("DC-20", 105, 32, 0.72, True), ("DC-24", 121, 26, 0.64, True), ("DC-15", 134, 36, 0.80, True),
        ("DC-36", 150, 26, 0.60, True), ("DC-04", 163, 30, 0.72, True), ("DC-22", 178, 34, 0.76, True),
        ("DC-17", 190, 30, 0.72, True), ("DC-08", 208, 28, 0.66, True), ("DC-14", 221, 34, 0.80, True),
        ("DC-20", 262, 32, 0.70, True), ("DC-24", 301, 26, 0.62, True), ("DC-15", 338, 34, 0.76, True),
        ("DC-17", 372, 30, 0.70, True), ("DC-22", 434, 34, 0.74, True), ("DC-08", 446, 28, 0.66, True),
        ("DC-14", 460, 32, 0.76, True), ("DC-04", 474, 28, 0.70, True), ("DC-36", 484, 24, 0.60, True),
    ),
    bearing=(
        ("DC-11", 47, 16, 1.0, True), ("DC-26", 112, 16, 1.0, True), ("DC-03", 171, 18, 1.1, True),
        ("DC-35", 236, 14, 0.9, True), ("DC-07", 318, 16, 1.0, True), ("DC-29", 395, 16, 1.0, True),
        ("DC-11", 452, 16, 1.0, True),
    ),
    voltage=(
        ("DC-30", 71, 3, 0.42, True), ("DC-12", 139, 4, 0.42, True), ("DC-19", 187, 3, 0.44, True),
        ("DC-39", 244, 4, 0.40, True), ("DC-02", 333, 3, 0.42, True), ("DC-12", 431, 4, 0.42, True),
        ("DC-30", 489, 3, 0.44, True),
    ),
    overload_count=205,
)


@dataclass(frozen=True)
class OpenOrder:
    """Lệnh sửa chữa đã mở nhưng chưa làm vào cuối kỳ. `accepted_at` là None khi chưa ai nhận việc."""

    motor_code: str
    kind: FaultKind
    opened_at: str
    accepted_at: str | None


# Truyền động lò không dừng riêng được: tổ sửa chữa đã nhận nhưng phải chờ dừng lò.
OPEN_ORDERS = (OpenOrder("DC-15", FaultKind.COOLING, "2026-11-27 08:20:00", "2026-11-27 09:05:00"),)
_OVERLOAD_MOTORS = ["DC-01", "DC-04", "DC-06", "DC-09", "DC-16", "DC-23", "DC-28", "DC-34"]


def build_faults(config: SimulationConfig, plan: FaultPlan, rng: np.random.Generator) -> list[Fault]:
    day = config.steps_per_day
    faults = [
        Fault(kind, code, start * day, min((start + length) * day, config.steps), severity, resolved)
        for kind, rows in (
            (FaultKind.COOLING, plan.cooling),
            (FaultKind.BEARING, plan.bearing),
            (FaultKind.VOLTAGE, plan.voltage),
        )
        for code, start, length, severity, resolved in rows
    ]
    for _ in range(plan.overload_count):
        start = int(rng.integers(day, config.steps - day))
        hours = float(rng.uniform(2, 8))
        faults.append(
            Fault(
                FaultKind.OVERLOAD,
                str(rng.choice(_OVERLOAD_MOTORS)),
                start,
                start + int(hours * 60 / config.interval_minutes),
                float(rng.uniform(1.12, 1.28)),
            )
        )
    return faults
