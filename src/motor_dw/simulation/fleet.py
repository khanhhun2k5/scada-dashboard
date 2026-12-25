"""Danh mục 40 động cơ của nhà máy xi măng giả định."""
from __future__ import annotations

from dataclasses import dataclass
from datetime import date, timedelta

import numpy as np

from motor_dw.config import INSULATION_CLASSES
from motor_dw.simulation.site_plan import initial_position


@dataclass(frozen=True)
class Area:
    area_id: int
    name: str
    ambient_offset_c: float
    runs_weekend: bool


@dataclass(frozen=True)
class Motor:
    motor_code: str
    area_id: int
    position_code: str
    equipment: str
    manufacturer: str
    power_kw: int
    rated_voltage_v: int
    rated_current_a: float
    rated_speed_rpm: int
    insulation_class: str
    criticality: str
    install_date: date
    base_load: float
    load_sd: float
    thermal_tau_min: float


@dataclass(frozen=True)
class SpecChange:
    """Thay đổi thông số giữa kỳ; là nguồn của SCD loại 2."""

    motor_code: str
    effective_from: date
    insulation_class: str
    area_id: int
    position_code: str
    reason: str


AREAS = (
    Area(1, "Nghiền", 2.0, True),
    Area(2, "Lò nung", 7.0, True),
    Area(3, "Đóng bao", 0.0, False),
    Area(4, "Khí nén và bơm", 1.0, True),
)

@dataclass(frozen=True)
class EquipmentSpec:
    """Thông số điển hình của một loại thiết bị. Công suất là GIẢ ĐỊNH cho dây chuyền cỡ 5.000 tấn clinker/ngày.

    Nhóm quan trọng: A dừng cả dây chuyền, B dừng một công đoạn, C có máy thay thế.
    """

    power_kw: int
    criticality: str
    load_sd: float
    avoids_peak_tariff: bool = False


EQUIPMENT_SPECS = {
    "Máy nghiền bi": EquipmentSpec(3200, "A", 0.03, avoids_peak_tariff=True),
    "Máy nghiền đứng": EquipmentSpec(3000, "A", 0.04),
    "Băng tải liệu": EquipmentSpec(37, "C", 0.06),
    "Gầu nâng": EquipmentSpec(90, "B", 0.05),
    "Quạt tuần hoàn": EquipmentSpec(1800, "A", 0.03),
    "Máy cán": EquipmentSpec(900, "B", 0.05, avoids_peak_tariff=True),
    "Quạt ID": EquipmentSpec(2000, "A", 0.03),
    "Quạt làm nguội": EquipmentSpec(250, "B", 0.03),
    "Truyền động lò": EquipmentSpec(630, "A", 0.03),
    "Băng tải clinker": EquipmentSpec(55, "B", 0.05),
    "Quạt gió bậc ba": EquipmentSpec(315, "A", 0.03),
    "Máy đóng bao": EquipmentSpec(22, "C", 0.06),
    "Băng tải bao": EquipmentSpec(11, "C", 0.06),
    "Quạt lọc bụi": EquipmentSpec(132, "B", 0.03),
    "Vít tải": EquipmentSpec(15, "C", 0.06),
    "Máy xếp bao": EquipmentSpec(30, "C", 0.06),
    "Máy nén khí": EquipmentSpec(250, "B", 0.05),
    "Bơm nước làm mát": EquipmentSpec(90, "B", 0.03),
    "Bơm tuần hoàn": EquipmentSpec(55, "C", 0.03),
    "Quạt tháp giải nhiệt": EquipmentSpec(45, "C", 0.03),
}
_MEDIUM_VOLTAGE_FROM_KW = 630

_EQUIPMENT = {
    1: ["Máy nghiền bi", "Máy nghiền đứng", "Băng tải liệu", "Gầu nâng", "Quạt tuần hoàn", "Máy cán"],
    2: ["Quạt ID", "Quạt làm nguội", "Truyền động lò", "Băng tải clinker", "Quạt gió bậc ba"],
    3: ["Máy đóng bao", "Băng tải bao", "Quạt lọc bụi", "Vít tải", "Máy xếp bao"],
    4: ["Máy nén khí", "Bơm nước làm mát", "Bơm tuần hoàn", "Quạt tháp giải nhiệt"],
}
# Cấp cách điện theo từng khu; khu nóng dùng nhiều cấp H hơn.
_CLASSES = {
    1: "FFFFBFHFFBFF",
    2: "HFFHFHFFHF",
    3: "BFBFFBFFBF",
    4: "FFBFHFFB",
}


def build_fleet(rng: np.random.Generator) -> list[Motor]:
    motors: list[Motor] = []
    for area in AREAS:
        for position, insulation in enumerate(_CLASSES[area.area_id]):
            names = _EQUIPMENT[area.area_id]
            name = names[position % len(names)]
            spec = EQUIPMENT_SPECS[name]
            voltage = 6000 if spec.power_kw >= _MEDIUM_VOLTAGE_FROM_KW else 400
            motors.append(
                Motor(
                    motor_code=f"DC-{len(motors) + 1:02d}",
                    area_id=area.area_id,
                    position_code=initial_position(len(motors) + 1),
                    equipment=f"{name} {position // len(names) + 1}",
                    manufacturer=str(rng.choice(["ABB", "Siemens", "WEG", "Hem"], p=[0.3, 0.3, 0.2, 0.2])),
                    power_kw=spec.power_kw,
                    rated_voltage_v=voltage,
                    # I = P / (√3 * U * cosφ * η)
                    rated_current_a=round(spec.power_kw * 1000 / (3**0.5 * voltage * 0.87 * 0.95), 1),
                    rated_speed_rpm=int(rng.choice([985, 1480, 1485])),
                    insulation_class=insulation,
                    criticality=spec.criticality,
                    install_date=date(2010, 1, 1) + timedelta(days=int(rng.integers(0, 5000))),
                    base_load=float(rng.uniform(0.66, 0.86)),
                    load_sd=spec.load_sd,
                    # Máy càng lớn càng nóng chậm: khoảng 30 phút với 11 kW, 140 phút với 3.200 kW.
                    thermal_tau_min=float(25 + 2 * spec.power_kw**0.5),
                )
            )
    return motors


SPEC_CHANGES = (
    SpecChange("DC-02", date(2026, 9, 14), "H", 1, "NL-01", "Quấn lại dây, nâng cấp cách điện F lên H"),
    SpecChange("DC-33", date(2026, 8, 17), "F", 1, "XM-07", "Điều chuyển từ khu Khí nén và bơm sang khu Nghiền"),
)


def avoids_peak_tariff(motor: Motor) -> bool:
    """Máy nghiền xi măng và máy cán nghỉ giờ cao điểm để giảm tiền điện."""
    return EQUIPMENT_SPECS[motor.equipment.rsplit(" ", 1)[0]].avoids_peak_tariff


def rated_rise(insulation_class: str) -> float:
    return INSULATION_CLASSES[insulation_class].rated_rise_c
