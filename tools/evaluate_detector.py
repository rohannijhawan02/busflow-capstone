"""Evaluate a YOLO head checkpoint on a held-out local image split."""
from __future__ import annotations

import argparse
import json
import tempfile
from pathlib import Path

from ultralytics import YOLO


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--model", required=True, type=Path)
    parser.add_argument("--data", type=Path, default=Path("data/processed/head_detection_yolo/data.yaml"))
    parser.add_argument("--bus-only", action="store_true", help="Use held-out bus_counter/test images")
    parser.add_argument("--imgsz", type=int, default=640)
    args = parser.parse_args()
    data_path = args.data
    temporary = None
    if args.bus_only:
        root = Path("data/raw/bus_counter").resolve()
        temporary = tempfile.TemporaryDirectory()
        data_path = Path(temporary.name) / "bus_test.yaml"
        data_path.write_text(
            f"path: {root.as_posix()}\ntrain: train/images\nval: valid/images\ntest: test/images\nnames:\n  0: head\n",
            encoding="utf-8",
        )
    try:
        metrics = YOLO(str(args.model)).val(
            data=str(data_path.resolve()), split="test", imgsz=args.imgsz,
            batch=8, device="cpu", workers=0, plots=False, verbose=False,
        )
        print(json.dumps({
            "model": str(args.model),
            "dataset": "bus_counter/test" if args.bus_only else str(args.data),
            "precision": round(float(metrics.box.mp), 4),
            "recall": round(float(metrics.box.mr), 4),
            "mAP50": round(float(metrics.box.map50), 4),
            "mAP50_95": round(float(metrics.box.map), 4),
        }, indent=2))
    finally:
        if temporary is not None:
            temporary.cleanup()


if __name__ == "__main__":
    main()
