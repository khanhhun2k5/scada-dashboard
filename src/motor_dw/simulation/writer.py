"""Ghi dữ liệu nguồn ra đĩa: CSV nén gzip theo tháng và cơ sở dữ liệu SQLite."""
from __future__ import annotations

import sqlite3
from contextlib import closing
from dataclasses import asdict
from datetime import datetime

import numpy as np
import pandas as pd

from motor_dw.config import INSULATION_CLASSES, ProjectPaths, SimulationConfig
from motor_dw.simulation.faults import CURRENT_PLAN, HISTORY_PLAN, FaultPlan, build_faults
from motor_dw.simulation.fleet import AREAS, SPEC_CHANGES, Motor, build_fleet
from motor_dw.simulation.operations import build_legacy_alerts, build_work_orders
from motor_dw.simulation.site_plan import POSITIONS, walking_distance, walking_route
from motor_dw.simulation.telemetry import corrupt, simulate, to_readings


def _write_readings(readings: pd.DataFrame, paths: ProjectPaths) -> int:
    paths.raw.mkdir(parents=True, exist_ok=True)
    total = 0
    for month, chunk in readings.groupby(readings["reading_ts"].str[:7], sort=True):
        target = paths.raw / f"telemetry_{month}.csv.gz"
        chunk.to_csv(target, index=False, compression={"method": "gzip", "compresslevel": 5, "mtime": 0})
        total += target.stat().st_size
    return total


def _position_rows() -> pd.DataFrame:
    return pd.DataFrame([
        asdict(p) | {"grid_ref": p.grid_ref, "latitude": p.latitude, "longitude": p.longitude,
                     "walk_from_workshop_m": walking_distance(p),
                     "walk_route": " ".join(f"{x:g},{y:g}" for x, y in walking_route(p))}
        for p in POSITIONS])


def _write_oltp(paths: ProjectPaths, config: SimulationConfig, motors: list[Motor],
                alerts: pd.DataFrame, orders: pd.DataFrame) -> None:
    paths.oltp_db.parent.mkdir(parents=True, exist_ok=True)
    paths.oltp_db.unlink(missing_ok=True)
    changes = pd.DataFrame([asdict(change) for change in SPEC_CHANGES])
    current = changes.set_index("motor_code")[["insulation_class", "area_id", "position_code"]].to_dict("index")
    motor_rows = pd.DataFrame([asdict(motor) for motor in motors]).drop(columns=["base_load", "load_sd", "thermal_tau_min"])
    initial = motor_rows[["motor_code", "insulation_class", "area_id", "position_code"]].assign(
        effective_from=config.history_start.date(), reason="Khởi tạo")
    for code, spec in current.items():
        motor_rows.loc[motor_rows["motor_code"] == code, list(spec)] = list(spec.values())
    tables = {
        "area": pd.DataFrame([(a.area_id, a.name) for a in AREAS], columns=["area_id", "area_name"]),
        "insulation_class": pd.DataFrame(
            [(c.code, c.limit_c, c.warning_c, c.critical_c) for c in INSULATION_CLASSES.values()],
            columns=["class_code", "limit_c", "warning_c", "critical_c"]),
        "mount_position": _position_rows(),
        "motor": motor_rows,
        "motor_spec_history": pd.concat([initial, changes], ignore_index=True),
        "alert_log": alerts,
        "work_order": orders,
    }
    with closing(sqlite3.connect(paths.oltp_db)) as connection:
        connection.executescript((paths.sql / "oltp" / "01_schema.sql").read_text(encoding="utf-8"))
        for name, table in tables.items():
            as_text = table.copy()
            for column in as_text.columns:
                if pd.api.types.is_datetime64_any_dtype(as_text[column]):
                    as_text[column] = as_text[column].dt.strftime("%Y-%m-%d %H:%M:%S")
                elif column in ("install_date", "effective_from"):
                    as_text[column] = as_text[column].astype(str)
            as_text.to_sql(name, connection, if_exists="append", index=False)
        connection.commit()


def _generate_period(config: SimulationConfig, plan: FaultPlan, motors: list[Motor], rng: np.random.Generator,
                     open_until: datetime | None) -> dict[str, pd.DataFrame]:
    faults = build_faults(config, plan, rng)
    signals = simulate(config, motors, faults, rng)
    readings = corrupt(to_readings(signals, motors, rng), config, rng)
    alerts = build_legacy_alerts(signals, motors, rng, open_until)
    orders = build_work_orders(config, signals, motors, faults, rng)
    truth = pd.DataFrame([asdict(fault) for fault in faults])
    for edge in ("start", "end"):
        truth[f"{edge}_at"] = config.start + pd.to_timedelta(truth.pop(f"{edge}_step") * config.interval_minutes, unit="min")
    return {"readings": readings, "alerts": alerts, "orders": orders, "truth": truth}


def _with_id(name: str, table: pd.DataFrame) -> pd.DataFrame:
    numbered = table.copy()
    numbered.insert(0, name, np.arange(1, len(numbered) + 1))
    return numbered


def generate_sources(config: SimulationConfig, paths: ProjectPaths) -> dict[str, int]:
    """Sinh toàn bộ dữ liệu nguồn, trả về số liệu tóm tắt."""
    rng = np.random.default_rng(config.seed)
    motors = build_fleet(rng)
    periods = [_generate_period(config, CURRENT_PLAN, motors, rng, None)]
    if config.history_start < config.start:
        history = config.history
        periods.insert(0, _generate_period(history, HISTORY_PLAN, motors, np.random.default_rng(history.seed), history.end))
    merged = {name: pd.concat([period[name] for period in periods], ignore_index=True) for name in periods[0]}

    size = _write_readings(merged["readings"], paths)
    alerts, orders = _with_id("alert_id", merged["alerts"]), _with_id("work_order_id", merged["orders"])
    _write_oltp(paths, config, motors, alerts, orders)
    merged["truth"].to_csv(paths.fault_truth, index=False)
    return {"readings": len(merged["readings"]), "raw_bytes": size, "legacy_alerts": len(alerts), "work_orders": len(orders)}
