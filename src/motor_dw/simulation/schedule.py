"""Lịch vận hành nhà máy: những lúc cả khu dừng máy theo kế hoạch, theo sự cố lò hoặc theo giá điện."""
from __future__ import annotations

from dataclasses import dataclass

import numpy as np
import pandas as pd

KILN_AREA_ID = 2


@dataclass(frozen=True)
class PlannedStop:
    """Các khu dừng máy từ đầu ngày `first` đến hết ngày `last`."""

    first: str
    last: str
    area_ids: tuple[int, ...]
    reason: str


# Độ dài đợt đại tu lò là GIẢ ĐỊNH, chưa có nguồn công bố để đối chiếu.
PLANNED_STOPS = (
    PlannedStop("2025-01-28", "2025-02-02", (3,), "Nghỉ Tết, ngừng xuất hàng"),
    PlannedStop("2025-02-10", "2025-02-24", (KILN_AREA_ID,), "Đại tu lò"),
    PlannedStop("2025-08-18", "2025-08-22", (KILN_AREA_ID,), "Vá gạch lò"),
    PlannedStop("2026-02-16", "2026-02-21", (3,), "Nghỉ Tết, ngừng xuất hàng"),
    PlannedStop("2026-02-23", "2026-03-09", (KILN_AREA_ID,), "Đại tu lò"),
    PlannedStop("2026-08-10", "2026-08-14", (KILN_AREA_ID,), "Vá gạch lò"),
)
_KILN_TRIPS_PER_YEAR = 5

# Khung giờ cao điểm thứ Hai đến thứ Bảy. Khung mới gom vào buổi tối, áp dụng từ 01/11/2026 (Quyết định 963/QĐ-BCT).
_NEW_TARIFF_FROM = pd.Timestamp("2026-11-01")
_OLD_PEAK_HOURS = ((9.5, 11.5), (17.0, 20.0))
_NEW_PEAK_HOURS = ((17.5, 22.5),)


def planned_stop_mask(ts: pd.DatetimeIndex, area_id: int) -> np.ndarray:
    date = ts.normalize()
    stopped = np.zeros(len(ts), dtype=bool)
    for stop in PLANNED_STOPS:
        if area_id in stop.area_ids:
            stopped |= np.asarray((date >= stop.first) & (date <= stop.last))
    return stopped


def kiln_trip_mask(ts: pd.DatetimeIndex, interval_minutes: int, rng: np.random.Generator) -> np.ndarray:
    """Lò dừng đột xuất 8 đến 40 giờ thì mọi máy trong khu lò cùng dừng."""
    stopped = np.zeros(len(ts), dtype=bool)
    days = len(ts) * interval_minutes / 1440
    for _ in range(int(rng.poisson(_KILN_TRIPS_PER_YEAR * days / 365))):
        # Chừa 30 ngày cuối: hiện trạng cuối kỳ do kịch bản sự cố quyết định.
        start = int(rng.integers(0, max(1, len(ts) - 30 * 1440 // interval_minutes)))
        stopped[start : start + int(rng.uniform(8, 40) * 60 / interval_minutes)] = True
    return stopped


def peak_tariff_mask(ts: pd.DatetimeIndex) -> np.ndarray:
    hour = ts.hour.to_numpy() + ts.minute.to_numpy() / 60
    within = lambda windows: np.any([(hour >= a) & (hour < b) for a, b in windows], axis=0)  # noqa: E731
    peak = np.where(ts >= _NEW_TARIFF_FROM, within(_NEW_PEAK_HOURS), within(_OLD_PEAK_HOURS))
    return peak & (ts.day_of_week.to_numpy() != 6)
