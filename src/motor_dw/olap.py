"""Đọc các truy vấn OLAP có tên trong sql/olap (đánh dấu bằng `-- name:`)."""
from __future__ import annotations

import re
from pathlib import Path

_MARKER = re.compile(r"^-- name: (\w+)\s*$", re.MULTILINE)


def load_queries(sql_dir: Path) -> dict[str, str]:
    queries: dict[str, str] = {}
    for file in sorted((sql_dir / "olap").glob("*.sql")):
        parts = _MARKER.split(file.read_text(encoding="utf-8"))
        queries.update(zip(parts[1::2], (body.strip() for body in parts[2::2])))
    return queries
