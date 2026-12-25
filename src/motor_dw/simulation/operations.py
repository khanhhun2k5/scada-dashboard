"""Dữ liệu vận hành suy ra từ mô phỏng: nhật ký cảnh báo cũ và lệnh bảo trì."""
from __future__ import annotations

from datetime import datetime, timedelta

import numpy as np
import pandas as pd

from motor_dw.config import LEGACY_THRESHOLD_C, SimulationConfig
from motor_dw.simulation.faults import OPEN_ORDERS, Fault, FaultKind
from motor_dw.simulation.fleet import AREAS, Motor
from motor_dw.simulation.telemetry import Signals

_WORK = {
    FaultKind.COOLING: "Vệ sinh đường gió và quạt làm mát",
    FaultKind.BEARING: "Thay ổ bi và bôi trơn lại",
    FaultKind.VOLTAGE: "Siết lại đầu cực, cân bằng pha",
}
_TEAMS = {area.area_id: f"Tổ cơ điện {area.name}" for area in AREAS}
_DUE_DAYS = {"A": 1, "B": 3, "C": 7}
"""Hạn sửa theo nhóm quan trọng của máy, GIẢ ĐỊNH."""


def build_legacy_alerts(
    signals: Signals, motors: list[Motor], rng: np.random.Generator, open_until: datetime | None = None
) -> pd.DataFrame:
    """Hệ thống cũ: mỗi lần vượt 100 °C tạo một cảnh báo, không có vùng trễ.

    Giả định hành vi: càng nhiều cảnh báo trong 24 giờ trước, thời gian xác nhận
    càng dài (mỏi cảnh báo); ca đêm chậm hơn ca ngày.
    Cảnh báo còn mở ở cuối giai đoạn nhận giờ đóng `open_until`; None nghĩa là vẫn đang mở.
    """
    above = signals.winding > LEGACY_THRESHOLD_C
    rows = []
    for j, motor in enumerate(motors):
        edges = np.diff(np.concatenate([[0], above[:, j].astype(int), [0]]))
        for start, stop in zip(np.flatnonzero(edges == 1), np.flatnonzero(edges == -1)):
            closed = signals.timestamps[stop] if stop < len(signals.timestamps) else open_until
            rows.append((motor.motor_code, signals.timestamps[start], closed, signals.winding[start:stop, j].max()))
    alerts = pd.DataFrame(rows, columns=["motor_code", "raised_at", "closed_at", "peak_c"])
    alerts = alerts.sort_values(["raised_at", "motor_code"], ignore_index=True)

    raised = alerts["raised_at"].to_numpy()
    recent = np.arange(len(alerts)) - np.searchsorted(raised, raised - np.timedelta64(24, "h"))
    hour = alerts["raised_at"].dt.hour
    night = (hour >= 22) | (hour < 6)
    median_minutes = (5 + 0.42 * recent) * np.where(night, 1.6, 1.0)
    minutes = median_minutes * rng.lognormal(0, 0.55, len(alerts))
    alerts["acknowledged_at"] = (alerts["raised_at"] + pd.to_timedelta(minutes, unit="min")).dt.floor("s")
    alerts["threshold_c"] = LEGACY_THRESHOLD_C
    alerts["peak_c"] = alerts["peak_c"].round(1)
    return alerts


def build_work_orders(
    config: SimulationConfig, signals: Signals, motors: list[Motor], faults: list[Fault], rng: np.random.Generator
) -> pd.DataFrame:
    column = {motor.motor_code: j for j, motor in enumerate(motors)}
    by_code = {motor.motor_code: motor for motor in motors}
    step = timedelta(minutes=config.interval_minutes)
    rows = []
    for fault in faults:
        if not fault.resolved or fault.kind is FaultKind.OVERLOAD:
            continue
        stopped = signals.running[fault.end_step :, column[fault.motor_code]]
        downtime_steps = int(np.argmax(stopped)) if stopped.any() else len(stopped)
        started = config.start + fault.end_step * step
        opened = started - timedelta(hours=float(rng.uniform(4, 60)))
        motor = by_code[fault.motor_code]
        accepted = opened + (started - opened) * float(rng.uniform(0.05, 0.4))
        rows.append((fault.motor_code, "Sửa chữa", fault.kind.value, _WORK[fault.kind], _TEAMS[motor.area_id], opened, accepted,
                     opened + timedelta(days=_DUE_DAYS[motor.criticality]), started,
                     started + downtime_steps * step, downtime_steps * config.interval_minutes))
    for motor in motors:
        for month in range(round(config.steps / config.steps_per_day / 30)):
            started = config.start + timedelta(days=month * 30 + int(rng.integers(1, 29)), hours=int(rng.integers(7, 15)))
            minutes = int(rng.integers(20, 60))
            rows.append((motor.motor_code, "Định kỳ", None, "Kiểm tra định kỳ", _TEAMS[motor.area_id],
                         started - timedelta(days=3), started - timedelta(days=2), started, started,
                         started + timedelta(minutes=minutes), 0))
    for order in OPEN_ORDERS:
        opened = datetime.fromisoformat(order.opened_at)
        if config.start <= opened < config.end:
            motor = by_code[order.motor_code]
            rows.append((order.motor_code, "Sửa chữa", order.kind.value, _WORK[order.kind], _TEAMS[motor.area_id], opened,
                         order.accepted_at, opened + timedelta(days=_DUE_DAYS[motor.criticality]), None, None, 0))
    orders = pd.DataFrame(rows, columns=["motor_code", "order_type", "fault_code", "description", "assigned_to",
                                         "opened_at", "accepted_at", "due_at", "started_at", "completed_at", "downtime_minutes"])
    for name in ("opened_at", "accepted_at", "due_at", "started_at", "completed_at"):
        orders[name] = pd.to_datetime(orders[name]).dt.floor("s")
    orders = orders.sort_values(["opened_at", "motor_code"], ignore_index=True)
    return orders
