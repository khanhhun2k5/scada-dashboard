"""Dòng lệnh: python -m motor_dw {generate,etl,map,web,all}."""
from __future__ import annotations

import argparse
import sys

from motor_dw.config import SimulationConfig, default_paths
from motor_dw.etl.pipeline import WarehousePipeline
from motor_dw.site_map import render_site_map
from motor_dw.simulation.writer import generate_sources
from motor_dw.web_export import export_web_data


def main() -> None:
    sys.stdout.reconfigure(encoding="utf-8")  # chuyển hướng ra tệp trên Windows mặc định là cp1252, thiếu chữ tiếng Việt
    parser = argparse.ArgumentParser(prog="motor_dw", description=__doc__)
    parser.add_argument("command", choices=["generate", "etl", "map", "web", "all"])
    command = parser.parse_args().command
    paths = default_paths()
    if command in ("generate", "all"):
        summary = generate_sources(SimulationConfig(), paths)
        print(f"Đã sinh {summary['readings']:,} dòng, {summary['raw_bytes'] / 1e6:.1f} MB CSV")
    if command in ("map", "all"):
        paths.site_map.parent.mkdir(parents=True, exist_ok=True)
        paths.site_map.write_text(render_site_map(), encoding="utf-8")
    if command in ("etl", "all"):
        print(WarehousePipeline(paths).run().to_string(index=False))
    if command in ("web", "all"):
        print(f"Đã ghi {export_web_data(paths) / 1e6:.2f} MB vào {paths.web_data.relative_to(paths.root)}")


if __name__ == "__main__":
    main()
