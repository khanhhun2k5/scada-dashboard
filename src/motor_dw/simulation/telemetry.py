"""Mô hình nhiệt bậc nhất và tín hiệu cảm biến.

Nhiệt độ cuộn dây tiến về trạng thái ổn định:
    T_ổn_định = T_môi_trường + ΔT_định_mức * (0,25 + 0,75 * tải²) * hệ_số_nhiệt_trở
với hằng số thời gian τ của từng động cơ. Chạm giới hạn cách điện thì rơ-le nhiệt cắt máy.
"""
from __future__ import annotations

from dataclasses import dataclass

import numpy as np
import pandas as pd

from motor_dw.config import INSULATION_CLASSES, SimulationConfig
from motor_dw.simulation.faults import Fault, FaultKind
from motor_dw.simulation.fleet import AREAS, Motor, avoids_peak_tariff, rated_rise
from motor_dw.simulation.schedule import KILN_AREA_ID, kiln_trip_mask, peak_tariff_mask, planned_stop_mask


TRIP_HOURS = 4
"""Thời gian để nguội và kiểm tra trước khi chạy lại sau khi rơ-le nhiệt cắt."""


@dataclass(frozen=True)
class Signals:
    """Tín hiệu sạch, mỗi mảng có dạng (bước thời gian, động cơ)."""

    timestamps: pd.DatetimeIndex
    running: np.ndarray
    load: np.ndarray
    ambient: np.ndarray
    winding: np.ndarray
    bearing: np.ndarray
    vibration: np.ndarray
    unbalance: np.ndarray


def _smooth_noise(rng: np.random.Generator, shape: tuple[int, int], rho: float, sd: float) -> np.ndarray:
    """Nhiễu AR(1): dao động tải thực tế có quán tính, không phải nhiễu trắng."""
    shocks = rng.normal(0, sd * np.sqrt(1 - rho**2), shape)
    out = np.empty(shape)
    out[0] = shocks[0]
    for step in range(1, shape[0]):
        out[step] = rho * out[step - 1] + shocks[step]
    return out


# Nhiệt độ nền theo ngày trong năm (ngày, °C): đông lạnh, hè nóng từ tháng 6 đến hết tháng 7.
_SEASON_DAY = (1, 15, 60, 105, 135, 152, 212, 334, 366)
_SEASON_C = (21.0, 19.5, 22.0, 27.0, 30.0, 31.5, 31.5, 24.5, 21.0)
# Các đợt nắng nóng, mỗi ngày cộng thêm 4 °C.
_HEATWAVES = (("2025-07-08", "2025-07-18"), ("2026-06-19", "2026-07-01"))


def _ambient(ts: pd.DatetimeIndex, motors: list[Motor], rng: np.random.Generator) -> np.ndarray:
    hour = ts.hour.to_numpy() + ts.minute.to_numpy() / 60
    season = np.interp(ts.day_of_year.to_numpy(), _SEASON_DAY, _SEASON_C)
    date = ts.normalize()
    heatwave = 4.0 * np.any([(date >= first) & (date <= last) for first, last in _HEATWAVES], axis=0)
    daily = 3.5 * np.sin((hour - 9) / 24 * 2 * np.pi)
    offsets = {area.area_id: area.ambient_offset_c for area in AREAS}
    base = (season + heatwave + daily)[:, None] + np.array([offsets[m.area_id] for m in motors])
    return base + _smooth_noise(rng, (len(ts), len(motors)), 0.98, 1.0)


def _cooling_drift(ts: pd.DatetimeIndex, motor_count: int, seed: int) -> np.ndarray:
    """Hệ số nhiệt trở của máy khỏe cũng trôi chậm vài phần trăm vì bụi, độ ẩm và sai số lắp cảm biến.

    Dùng hạt giống riêng để không làm đổi các tín hiệu ngẫu nhiên khác.
    """
    days = np.arange(len(ts)) * (ts[1] - ts[0]) / pd.Timedelta(days=1)
    knots = np.arange(int(days[-1]) + 2)
    daily = _smooth_noise(np.random.default_rng([seed, 1]), (len(knots), motor_count), np.exp(-1 / 20), 0.025)
    return 1 + np.column_stack([np.interp(days, knots, daily[:, j]) for j in range(motor_count)])


def _run_state(ts: pd.DatetimeIndex, motors: list[Motor], interval_minutes: int, rng: np.random.Generator) -> np.ndarray:
    running = np.ones((len(ts), len(motors)), dtype=bool)
    weekend = ts.day_of_week.to_numpy() == 6
    runs_weekend = {area.area_id: area.runs_weekend for area in AREAS}
    kiln_trip, peak = kiln_trip_mask(ts, interval_minutes, rng), peak_tariff_mask(ts)
    for j, motor in enumerate(motors):
        running[planned_stop_mask(ts, motor.area_id), j] = False
        if motor.area_id == KILN_AREA_ID:
            running[kiln_trip, j] = False
        if avoids_peak_tariff(motor):
            running[peak, j] = False
        if not runs_weekend[motor.area_id]:
            running[weekend, j] = False
        for _ in range(int(rng.integers(14, 26))):
            start = int(rng.integers(0, len(ts)))
            running[start : start + int(rng.integers(6, 48)), j] = False
    return running


def simulate(config: SimulationConfig, motors: list[Motor], faults: list[Fault], rng: np.random.Generator) -> Signals:
    ts = pd.date_range(config.start, periods=config.steps, freq=f"{config.interval_minutes}min")
    n, m = len(ts), len(motors)
    column = {motor.motor_code: j for j, motor in enumerate(motors)}

    ambient = _ambient(ts, motors, rng)
    running = _run_state(ts, motors, config.interval_minutes, rng)
    shift_effect = np.where((ts.hour >= 6) & (ts.hour < 22), 0.03, -0.05)[:, None]
    load = np.array([motor.base_load for motor in motors]) + shift_effect + _smooth_noise(rng, (n, m), 0.93, 1.0) * np.array([motor.load_sd for motor in motors])
    load = np.clip(load, 0.25, 1.04)

    resistance = _cooling_drift(ts, m, config.seed)
    bearing_wear = np.zeros((n, m))
    unbalance = np.abs(rng.normal(0.6, 0.18, (n, m)))
    for fault in faults:
        j, window = column[fault.motor_code], slice(fault.start_step, fault.end_step)
        progress = np.linspace(0, 1, fault.end_step - fault.start_step)
        if fault.kind is FaultKind.COOLING:
            resistance[window, j] += fault.severity * progress**1.5
        elif fault.kind is FaultKind.BEARING:
            bearing_wear[window, j] = fault.severity * progress**2
            resistance[window, j] += 0.45 * fault.severity * progress**2
        elif fault.kind is FaultKind.VOLTAGE:
            unbalance[window, j] += 3.0
            resistance[window, j] += fault.severity
        else:
            load[window, j] = fault.severity + rng.normal(0, 0.015, len(progress))
        if fault.resolved and fault.kind is not FaultKind.OVERLOAD:
            # Dừng máy để sửa: 4 đến 12 giờ sau khi kết thúc sự cố.
            running[fault.end_step : fault.end_step + int(rng.integers(24, 72)), j] = False
    load = np.where(running, load, 0.0)

    rise = np.tile([rated_rise(motor.insulation_class) for motor in motors], (n, 1))
    # Quấn lại dây (SpecChange) không đổi tổn hao: chỉ ngưỡng thay đổi, không phải nhiệt độ.
    steady_rise = np.where(running, rise * (0.25 + 0.75 * load**2) * resistance, 0.0)
    limit = np.array([INSULATION_CLASSES[motor.insulation_class].limit_c for motor in motors])
    trip_steps = TRIP_HOURS * 60 // config.interval_minutes
    decay = np.exp(-config.interval_minutes / np.array([motor.thermal_tau_min for motor in motors]))
    winding = np.empty((n, m))
    winding[0] = ambient[0] + steady_rise[0]
    for step in range(1, n):
        steady = ambient[step] + steady_rise[step]
        winding[step] = steady + (winding[step - 1] - steady) * decay
        for j in np.flatnonzero((winding[step] >= limit) & running[step]):
            off = slice(step + 1, step + 1 + trip_steps)
            running[off, j], load[off, j], steady_rise[off, j] = False, 0.0, 0.0

    bearing = ambient + (winding - ambient) * 0.42 + bearing_wear * 42
    vibration = np.where(running, 1.6 + 0.8 * load + bearing_wear * 5.5 + rng.normal(0, 0.15, (n, m)), 0.05)
    return Signals(ts, running, load, ambient, winding, bearing, np.clip(vibration, 0, None), unbalance)


def to_readings(signals: Signals, motors: list[Motor], rng: np.random.Generator) -> pd.DataFrame:
    """Chuyển tín hiệu thành bảng bản ghi như gateway cảm biến gửi về."""
    n, m = signals.load.shape
    noise = lambda sd: rng.normal(0, sd, (n, m))  # noqa: E731
    rated_current = np.array([motor.rated_current_a for motor in motors])
    rated_speed = np.array([motor.rated_speed_rpm for motor in motors])
    frame = {
        "reading_ts": np.repeat(signals.timestamps.strftime("%Y-%m-%d %H:%M:%S").to_numpy(), m),
        "motor_code": np.tile([motor.motor_code for motor in motors], n),
        "gateway_id": np.tile([f"GW-{motor.area_id:02d}" for motor in motors], n),
        "winding_u_c": signals.winding + noise(0.5),
        "winding_v_c": signals.winding - 0.8 + noise(0.5),
        "winding_w_c": signals.winding - 0.4 + noise(0.5),
        "bearing_de_c": signals.bearing + noise(0.4),
        "bearing_nde_c": signals.bearing - 3.0 + noise(0.4),
        "ambient_c": signals.ambient + noise(0.3),
        "load_pct": np.clip(signals.load * 100 + np.where(signals.running, noise(0.6), 0), 0, None),
        "current_a": np.where(signals.running, rated_current * (0.12 + 0.88 * signals.load) + noise(0.8), 0),
        "voltage_v": np.array([motor.rated_voltage_v for motor in motors]) * (1 + noise(0.006)),
        "voltage_unbalance_pct": signals.unbalance,
        "speed_rpm": np.where(signals.running, rated_speed + (1 - signals.load) * 12, 0),
        "vibration_mm_s": signals.vibration,
        "run_state": np.where(signals.running, "RUN", "STOP"),
    }
    decimals = {"voltage_unbalance_pct": 2, "speed_rpm": 0, "vibration_mm_s": 2}
    table = {
        name: values if values.ndim == 1 else np.round(values, decimals.get(name, 1)).ravel()
        if values.dtype.kind == "f" else values.ravel()
        for name, values in frame.items()
    }
    return pd.DataFrame(table)


def corrupt(readings: pd.DataFrame, config: SimulationConfig, rng: np.random.Generator) -> pd.DataFrame:
    """Chèn lỗi thường gặp của cảm biến: mất giá trị, giá trị phi lý, bản ghi trùng."""
    dirty = readings.copy()
    size = len(dirty)
    phases = ["winding_u_c", "winding_v_c", "winding_w_c"]
    dirty.loc[rng.random(size) < config.missing_rate, phases] = np.nan
    spikes = rng.random(size) < config.spike_rate
    dirty.loc[spikes, "winding_u_c"] = rng.choice([-999.0, 850.0], spikes.sum())
    duplicates = dirty[rng.random(size) < config.duplicate_rate]
    return pd.concat([dirty, duplicates]).sort_values("reading_ts", kind="stable", ignore_index=True)
