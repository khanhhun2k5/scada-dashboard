"""Điều phối ETL. Phép biến đổi nằm trong sql/warehouse, module này chỉ chạy theo thứ tự."""
from __future__ import annotations

import sqlite3
from collections.abc import Callable
from contextlib import closing
from dataclasses import dataclass
from datetime import datetime

import duckdb
import pandas as pd

from motor_dw.config import ProjectPaths

SOURCE_TABLES = ("area", "insulation_class", "mount_position", "motor", "motor_spec_history", "alert_log", "work_order")
EXPORT_TABLES = (
    "dim_date", "dim_hour", "dim_motor", "dim_severity", "dim_cause",
    "fact_motor_hour", "fact_overheat_episode", "fact_legacy_alert", "fact_work_order",
    "fact_motor_outlook", "fact_forecast_error", "fact_motor_status",
    "fact_motor_sign", "fact_motor_load_point", "fact_motor_event",
)


class DataQualityError(RuntimeError):
    """Có kiểm tra sau nạp không đạt; dữ liệu không được xuất."""


@dataclass(frozen=True)
class EtlSettings:
    sample_minutes: int = 10
    episode_gap_minutes: int = 60
    baseline_days: int = 10
    steady_hours: int = 6
    forecast_days: int = 14
    backtest_days: int = 21
    trend_days: int = 10
    rising_index: float = 0.1
    rising_corr: float = 0.8
    min_trend_days: int = 7
    surge_readings: int = 3
    surge_gap_minutes: int = 120
    surge_match_minutes: int = 120
    near_margin_c: float = 5.0
    urgent_days: int = 3
    high_days: int = 7
    high_hours: int = 12
    recent_days: int = 7


class WarehousePipeline:
    """Nạp lại toàn bộ, chạy nhiều lần cho cùng kết quả."""

    def __init__(self, paths: ProjectPaths, settings: EtlSettings = EtlSettings()) -> None:
        self._paths = paths
        self._settings = settings

    def run(self) -> pd.DataFrame:
        """Chạy đủ các bước, trả về nhật ký lô nạp."""
        self._paths.warehouse_db.parent.mkdir(parents=True, exist_ok=True)
        steps: list[tuple[str, Callable[[duckdb.DuckDBPyConnection], None]]] = [
            ("extract_oltp", self._extract_oltp),
            ("staging", lambda db: self._run_sql(db, "01_staging.sql")),
            ("dimensions", lambda db: self._run_sql(db, "02_dimensions.sql")),
            ("facts", lambda db: self._run_sql(db, "03_facts.sql")),
            ("forecast", lambda db: self._run_sql(db, "03b_forecast.sql")),
            ("status", lambda db: self._run_sql(db, "03c_status.sql")),
            ("motor_detail", lambda db: self._run_sql(db, "03d_motor_detail.sql")),
            ("checks", self._check),
            ("export", self._export),
        ]
        log = []
        with duckdb.connect(str(self._paths.warehouse_db)) as db:
            self._prepare(db)
            for name, step in steps:
                started = datetime.now()
                step(db)
                log.append((name, started, (datetime.now() - started).total_seconds()))
            batch = pd.DataFrame(log, columns=["step", "started_at", "seconds"])
            db.register("batch", batch)
            db.execute("CREATE OR REPLACE TABLE etl.batch_log AS SELECT * FROM batch")
        return batch

    def _prepare(self, db: duckdb.DuckDBPyConnection) -> None:
        for schema in ("src", "stg", "dw", "etl"):
            db.execute(f"CREATE SCHEMA IF NOT EXISTS {schema}")
        db.execute("SET VARIABLE raw_glob = ?", [str(self._paths.raw / "telemetry_*.csv.gz")])
        for name, value in vars(self._settings).items():
            db.execute(f"SET VARIABLE {name} = ?", [value])

    def _extract_oltp(self, db: duckdb.DuckDBPyConnection) -> None:
        with closing(sqlite3.connect(self._paths.oltp_db)) as source:
            for table in SOURCE_TABLES:
                db.register("incoming", pd.read_sql_query(f"SELECT * FROM {table}", source))
                db.execute(f"CREATE OR REPLACE TABLE src.{table} AS SELECT * FROM incoming")
                db.unregister("incoming")

    def _run_sql(self, db: duckdb.DuckDBPyConnection, filename: str) -> None:
        db.execute(self._read_sql(filename))

    def _check(self, db: duckdb.DuckDBPyConnection) -> None:
        results = db.execute(self._read_sql("04_checks.sql")).df()
        db.register("results", results)
        db.execute("CREATE OR REPLACE TABLE etl.check_result AS SELECT * FROM results")
        failed = results[results["violations"] != 0]
        if not failed.empty:
            raise DataQualityError(failed.to_string(index=False))

    def _export(self, db: duckdb.DuckDBPyConnection) -> None:
        self._paths.export.mkdir(parents=True, exist_ok=True)
        for table in EXPORT_TABLES:
            target = (self._paths.export / f"{table}.parquet").as_posix().replace("'", "''")
            db.execute(f"COPY dw.{table} TO '{target}' (FORMAT parquet, COMPRESSION snappy)")

    def _read_sql(self, filename: str) -> str:
        return (self._paths.sql / "warehouse" / filename).read_text(encoding="utf-8")
