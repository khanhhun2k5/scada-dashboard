"""Mặt bằng nhà máy giả định và vị trí lắp đặt của từng động cơ.

Gốc tọa độ là góc tây nam hàng rào; x hướng đông, y hướng bắc, đơn vị mét. Mọi kích thước,
tên công trình và tọa độ GPS đều là GIẢ ĐỊNH của dự án, không phải một nhà máy có thật.
"""
from __future__ import annotations

from dataclasses import dataclass
from math import cos, radians

SITE_WIDTH_M = 480
SITE_HEIGHT_M = 280
GRID_CELL_M = 40
"""Cạnh một ô bản đồ. Cột A đến L từ tây sang đông, hàng 1 đến 7 từ bắc xuống nam."""

_ORIGIN_LATITUDE = 20.5000
_ORIGIN_LONGITUDE = 105.8500
_METRES_PER_DEGREE = 111_320.0


@dataclass(frozen=True)
class Building:
    """Công trình hình chữ nhật. (x, y) là góc tây nam; `door` là điểm vào, nằm sát đường."""

    name: str
    x: float
    y: float
    width: float
    height: float
    area_id: int | None = None
    door: tuple[float, float] | None = None


@dataclass(frozen=True)
class RoundStructure:
    """Silo hoặc tháp tròn."""

    name: str
    x: float
    y: float
    radius: float


@dataclass(frozen=True)
class Road:
    """Đường nội bộ, thẳng ngang hoặc dọc, cho bằng tim đường."""

    x1: float
    y1: float
    x2: float
    y2: float
    width: float = 10


@dataclass(frozen=True)
class MountPosition:
    """Một chỗ lắp động cơ. Động cơ có thể chuyển chỗ, vị trí thì cố định."""

    position_code: str
    area_id: int
    building: str
    floor_name: str
    elevation_m: float
    site_x_m: float
    site_y_m: float
    isolation_panel: str

    @property
    def grid_ref(self) -> str:
        column = int(self.site_x_m // GRID_CELL_M)
        row = int((SITE_HEIGHT_M - self.site_y_m) // GRID_CELL_M)
        return f"{chr(ord('A') + column)}{row + 1}"

    @property
    def latitude(self) -> float:
        return round(_ORIGIN_LATITUDE + self.site_y_m / _METRES_PER_DEGREE, 6)

    @property
    def longitude(self) -> float:
        return round(_ORIGIN_LONGITUDE + self.site_x_m / (_METRES_PER_DEGREE * cos(radians(_ORIGIN_LATITUDE))), 6)


_WEST_ROAD_X = 82
_EAST_ROAD_X = 365
_MAIN_ROAD_Y = 140

ROADS = (
    Road(0, _MAIN_ROAD_Y, SITE_WIDTH_M, _MAIN_ROAD_Y, 14),
    Road(0, 25, SITE_WIDTH_M, 25, 12),
    Road(_WEST_ROAD_X, 25, _WEST_ROAD_X, 270),
    Road(_EAST_ROAD_X, 25, _EAST_ROAD_X, 270),
    Road(_WEST_ROAD_X, 270, _EAST_ROAD_X, 270, 8),
)

WORKSHOP = Building("Xưởng cơ điện", 14, 88, 58, 36, door=(43, _MAIN_ROAD_Y))
"""Nơi tổ sửa chữa xuất phát; mọi quãng đường đi bộ tính từ cửa xưởng này."""

BUILDINGS = (
    Building("Nhà nghiền liệu", 92, 156, 74, 102, 1, door=(129, _MAIN_ROAD_Y)),
    Building("Dây chuyền lò 1", 176, 212, 180, 46, 2, door=(266, 270)),
    Building("Dây chuyền lò 2", 176, 156, 180, 46, 2, door=(266, _MAIN_ROAD_Y)),
    Building("Nhà nghiền xi măng", 410, 156, 62, 102, 1, door=(441, _MAIN_ROAD_Y)),
    Building("Trạm khí nén", 92, 86, 58, 38, 4, door=(121, _MAIN_ROAD_Y)),
    Building("Tháp giải nhiệt", 92, 40, 58, 38, 4, door=(121, 25)),
    Building("Trạm bơm", 160, 40, 62, 84, 4, door=(191, _MAIN_ROAD_Y)),
    Building("Nhà đóng bao", 232, 40, 123, 84, 3, door=(293, _MAIN_ROAD_Y)),
    WORKSHOP,
    Building("Kho phụ tùng", 14, 40, 58, 38),
    Building("Kho đá vôi", 10, 156, 62, 102),
    Building("Phòng điều khiển", 410, 90, 62, 34),
    Building("Văn phòng", 410, 40, 62, 38),
)

ROUND_STRUCTURES = (
    RoundStructure("Silo clinker", 390, 235, 15),
    RoundStructure("Silo clinker", 390, 185, 15),
    RoundStructure("Silo xi măng", 388, 105, 14),
    RoundStructure("Silo xi măng", 388, 60, 14),
)

GATE = (SITE_WIDTH_M, 25)


def _positions() -> tuple[MountPosition, ...]:
    ground = "Tầng trệt"
    rows = (
        # Thứ tự là DC-01 đến DC-40.
        ("XM-01", 1, "Nhà nghiền xi măng", ground, 0, 425, 240, "MCC-XM1"),
        ("NL-01", 1, "Nhà nghiền liệu", ground, 0, 108, 224, "MCC-NL1"),
        ("NL-02", 1, "Nhà nghiền liệu", "Sàn băng tải", 6, 129, 240, "MCC-NL1"),
        ("XM-02", 1, "Nhà nghiền xi măng", "Sàn đỉnh gầu", 32, 457, 240, "MCC-XM1"),
        ("NL-03", 1, "Nhà nghiền liệu", ground, 0, 150, 224, "MCC-NL1"),
        ("XM-03", 1, "Nhà nghiền xi măng", "Sàn máy cán", 12, 457, 219, "MCC-XM1"),
        ("XM-04", 1, "Nhà nghiền xi măng", ground, 0, 425, 195, "MCC-XM2"),
        ("NL-04", 1, "Nhà nghiền liệu", ground, 0, 108, 180, "MCC-NL2"),
        ("NL-05", 1, "Nhà nghiền liệu", "Sàn băng tải", 6, 129, 193, "MCC-NL2"),
        ("XM-05", 1, "Nhà nghiền xi măng", "Sàn đỉnh gầu", 32, 457, 200, "MCC-XM2"),
        ("NL-06", 1, "Nhà nghiền liệu", ground, 0, 150, 180, "MCC-NL2"),
        ("XM-06", 1, "Nhà nghiền xi măng", "Sàn máy cán", 12, 457, 176, "MCC-XM2"),
        ("L1-01", 2, "Dây chuyền lò 1", ground, 0, 190, 228, "MCC-L1"),
        ("L1-02", 2, "Dây chuyền lò 1", ground, 0, 318, 228, "MCC-L1"),
        ("L1-03", 2, "Dây chuyền lò 1", "Bệ đỡ lò số 2", 12, 266, 230, "MCC-L1"),
        ("L1-04", 2, "Dây chuyền lò 1", "Hầm băng tải", -4, 343, 236, "MCC-L1"),
        ("L1-05", 2, "Dây chuyền lò 1", "Sàn ống gió", 18, 226, 243, "MCC-L1"),
        ("L2-01", 2, "Dây chuyền lò 2", ground, 0, 190, 172, "MCC-L2"),
        ("L2-02", 2, "Dây chuyền lò 2", ground, 0, 318, 172, "MCC-L2"),
        ("L2-03", 2, "Dây chuyền lò 2", "Bệ đỡ lò số 2", 12, 266, 174, "MCC-L2"),
        ("L2-04", 2, "Dây chuyền lò 2", "Hầm băng tải", -4, 343, 180, "MCC-L2"),
        ("L2-05", 2, "Dây chuyền lò 2", "Sàn ống gió", 18, 226, 187, "MCC-L2"),
        ("DB-01", 3, "Nhà đóng bao", "Sàn đóng bao", 7, 268, 109, "MCC-DB1"),
        ("DB-02", 3, "Nhà đóng bao", ground, 0, 293, 97, "MCC-DB1"),
        ("DB-03", 3, "Nhà đóng bao", "Sàn mái", 15, 245, 97, "MCC-DB1"),
        ("DB-04", 3, "Nhà đóng bao", "Sàn đóng bao", 7, 318, 109, "MCC-DB1"),
        ("DB-05", 3, "Nhà đóng bao", ground, 0, 342, 97, "MCC-DB1"),
        ("DB-06", 3, "Nhà đóng bao", "Sàn đóng bao", 7, 268, 67, "MCC-DB2"),
        ("DB-07", 3, "Nhà đóng bao", ground, 0, 293, 58, "MCC-DB2"),
        ("DB-08", 3, "Nhà đóng bao", "Sàn mái", 15, 245, 58, "MCC-DB2"),
        ("DB-09", 3, "Nhà đóng bao", "Sàn đóng bao", 7, 318, 67, "MCC-DB2"),
        ("DB-10", 3, "Nhà đóng bao", ground, 0, 342, 58, "MCC-DB2"),
        ("KN-01", 4, "Trạm khí nén", ground, 0, 107, 104, "MCC-KN"),
        ("BM-01", 4, "Trạm bơm", ground, 0, 175, 103, "MCC-BM"),
        ("BM-02", 4, "Trạm bơm", "Hầm bơm", -3, 206, 103, "MCC-BM"),
        ("TN-01", 4, "Tháp giải nhiệt", "Sàn quạt", 9, 107, 58, "MCC-BM"),
        ("KN-02", 4, "Trạm khí nén", ground, 0, 135, 104, "MCC-KN"),
        ("BM-03", 4, "Trạm bơm", ground, 0, 175, 62, "MCC-BM"),
        ("BM-04", 4, "Trạm bơm", "Hầm bơm", -3, 206, 62, "MCC-BM"),
        ("TN-02", 4, "Tháp giải nhiệt", "Sàn quạt", 9, 135, 58, "MCC-BM"),
        # Chỗ mới của DC-33 sau khi điều chuyển sang khu Nghiền.
        ("XM-07", 1, "Nhà nghiền xi măng", ground, 0, 425, 172, "MCC-XM2"),
    )
    return tuple(MountPosition(*row) for row in rows)


POSITIONS = _positions()


def initial_position(motor_number: int) -> str:
    """Chỗ lắp ban đầu của động cơ thứ `motor_number`, tính từ 1."""
    return POSITIONS[motor_number - 1].position_code


def walking_route(position: MountPosition) -> list[tuple[float, float]]:
    """Đường đi bộ từ cửa xưởng cơ điện tới máy, bám theo tim đường nội bộ."""
    door = next(b.door for b in BUILDINGS if b.name == position.building)
    start = WORKSHOP.door
    if door[1] == start[1]:
        corners = []
    else:
        # Cửa quay ra đường bắc hoặc đường nam: rẽ ở đường dọc nào cho quãng đường ngắn hơn.
        turn = min((_WEST_ROAD_X, _EAST_ROAD_X), key=lambda x: abs(x - start[0]) + abs(x - door[0]))
        corners = [(turn, start[1]), (turn, door[1])]
    inside = (door[0], position.site_y_m)
    points = [(WORKSHOP.door[0], WORKSHOP.y + WORKSHOP.height), start, *corners, door, inside,
              (position.site_x_m, position.site_y_m)]
    return [p for i, p in enumerate(points) if i == 0 or p != points[i - 1]]


def walking_distance(position: MountPosition) -> int:
    """Quãng đường trên mặt đất (m), làm tròn đến 5 m; chưa tính cầu thang."""
    route = walking_route(position)
    length = sum(abs(a[0] - b[0]) + abs(a[1] - b[1]) for a, b in zip(route, route[1:]))
    return int(5 * round(length / 5))
