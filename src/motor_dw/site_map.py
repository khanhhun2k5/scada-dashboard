"""Vẽ mặt bằng nhà máy thành SVG để làm nền cho bản đồ trong Power BI.

Một đơn vị SVG bằng một mét, nên trục của biểu đồ (0 đến 480, 0 đến 280) khớp với hình nền.
"""
from __future__ import annotations

from motor_dw.simulation.site_plan import (
    BUILDINGS, GATE, GRID_CELL_M, ROADS, ROUND_STRUCTURES, SITE_HEIGHT_M, SITE_WIDTH_M, Building,
)

# Nền nhạt và ít màu để máy cần xử lý nổi lên; nhà có động cơ là phần sáng nhất của nền.
_GROUND, _ROAD = "#EEF2F6", "#D5DDE6"
_MOTOR_BUILDING, _OTHER_BUILDING, _OUTLINE = "#FFFFFF", "#E3E9EF", "#9AAABB"
_EQUIPMENT, _TEXT, _MUTED, _GRID = "#E3EAF2", "#33475B", "#5B6B7B", "#DCE3EA"

# Khối thiết bị tĩnh để người đọc nhận ra công trình: (x tây nam, y tây nam, rộng, cao), mét.
_EQUIPMENT_BOXES = (
    *((x, y0 + dy, w, h) for y0 in (212, 156) for x, dy, w, h in ((206, 6, 14, 30), (232, 16, 70, 7), (302, 10, 32, 17))),
    (98, 208, 22, 18), (98, 166, 22, 8), (415, 210, 22, 20), (415, 196, 22, 6),
    (258, 84, 84, 6), (258, 44, 84, 6),
)


def _flip(y: float) -> float:
    return SITE_HEIGHT_M - y


def _rect(x: float, y: float, w: float, h: float, fill: str, extra: str = "") -> str:
    return f"<rect x='{x:g}' y='{_flip(y + h):g}' width='{w:g}' height='{h:g}' fill='{fill}'{extra}/>"


def _text(x: float, y: float, label: str, size: float, fill: str = _TEXT, extra: str = "") -> str:
    return f"<text x='{x:g}' y='{_flip(y):g}' font-size='{size:g}' fill='{fill}'{extra}>{label}</text>"


def _building(b: Building) -> str:
    if b.area_id is None:
        return _rect(b.x, b.y, b.width, b.height, _OTHER_BUILDING, " rx='1.5'")
    return _rect(b.x, b.y, b.width, b.height, _MOTOR_BUILDING, f" rx='1.5' stroke='{_OUTLINE}' stroke-width='.8'")


def short_name(name: str) -> str:
    """Tên ghi trên bản đồ: bỏ chữ "Nhà" cho vừa khung."""
    rest = name.removeprefix("Nhà ")
    return rest[0].upper() + rest[1:]


def _building_label(b: Building, size: float) -> str:
    if b.area_id is None:
        return _text(b.x + b.width / 2, b.y + b.height / 2 - size / 3, short_name(b.name), size, _MUTED, " text-anchor='middle'")
    return _text(b.x + 2.5, b.y + b.height - size - .5, short_name(b.name), size, extra=" font-weight='600'")


def plan_shapes(label_size: float = 7.6, detailed: bool = False) -> str:
    """Các hình của mặt bằng, chưa có thẻ svg bao ngoài.

    `detailed` dùng cho khung phóng to: thêm khối thiết bị, bỏ lưới ô và tên nhà có động cơ
    vì khung cắt ngang chữ.
    """
    parts = [_rect(0, 0, SITE_WIDTH_M, SITE_HEIGHT_M, _GROUND)]
    if not detailed:
        parts.append(_grid())
    parts += [f"<path d='M{r.x1:g} {_flip(r.y1):g}L{r.x2:g} {_flip(r.y2):g}' stroke='{_ROAD}' "
              f"stroke-width='{r.width:g}' stroke-linecap='square'/>" for r in ROADS]
    parts += [_building(b) for b in BUILDINGS]
    if detailed:
        parts += [_rect(*box, _EQUIPMENT, " rx='2'") for box in _EQUIPMENT_BOXES]
    for s in ROUND_STRUCTURES:
        parts.append(f"<circle cx='{s.x:g}' cy='{_flip(s.y):g}' r='{s.radius:g}' fill='{_OTHER_BUILDING}'/>")
        first, rest = s.name.split(" ", 1)
        parts.append(_text(s.x, s.y + 1, first, label_size * .85, _MUTED, " text-anchor='middle'"))
        parts.append(_text(s.x, s.y - label_size + 1, rest, label_size * .85, _MUTED, " text-anchor='middle'"))
    parts += [_building_label(b, label_size) for b in BUILDINGS if not detailed or b.area_id is None]
    parts.append(_text(GATE[0] - 3, GATE[1] - 2.5, "Cổng chính →", label_size, extra=" text-anchor='end' font-weight='600'"))
    return "".join(parts)


def _grid() -> str:
    lines = "".join(f"M{x} 0V{SITE_HEIGHT_M}" for x in range(GRID_CELL_M, SITE_WIDTH_M, GRID_CELL_M))
    lines += "".join(f"M0 {y}H{SITE_WIDTH_M}" for y in range(GRID_CELL_M, SITE_HEIGHT_M, GRID_CELL_M))
    centred = " text-anchor='middle' font-weight='600'"
    letters = [_text(x + GRID_CELL_M / 2, 3, chr(65 + i), 7, _MUTED, centred)
               for i, x in enumerate(range(0, SITE_WIDTH_M, GRID_CELL_M))]
    numbers = [_text(4.5, SITE_HEIGHT_M - y - GRID_CELL_M / 2 - 2, str(i + 1), 7, _MUTED, centred)
               for i, y in enumerate(range(0, SITE_HEIGHT_M, GRID_CELL_M)) if i not in (3, 6)]
    # Hàng 4 và 7 có đường chạy qua giữa ô nên đặt số lệch khỏi đường.
    numbers += [_text(4.5, y, row, 7, _MUTED, centred) for row, y in (("4", 148), ("7", 11))]
    north = _text(441, SITE_HEIGHT_M - 13, "↑ Bắc", 7, _TEXT, centred)
    return f"<path d='{lines}' stroke='{_GRID}' stroke-width='.6'/>" + "".join(letters + numbers) + north


def render_site_map() -> str:
    """Bản đồ toàn nhà máy, có lưới ô để gọi vị trí qua bộ đàm."""
    return (f"<svg xmlns='http://www.w3.org/2000/svg' width='{SITE_WIDTH_M * 4}' height='{SITE_HEIGHT_M * 4}' "
            f"viewBox='0 0 {SITE_WIDTH_M} {SITE_HEIGHT_M}' preserveAspectRatio='none' font-family='Segoe UI' fill='none'>"
            f"{plan_shapes()}</svg>")
