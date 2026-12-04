from __future__ import annotations

import argparse

from ultralytics import YOLO


def main() -> int:
    parser = argparse.ArgumentParser(description="Export trained YOLO detector to ONNX")
    parser.add_argument("--model", default="models/passenger_detector.pt")
    parser.add_argument("--imgsz", type=int, default=640)
    parser.add_argument("--dynamic", action="store_true")
    args = parser.parse_args()

    model = YOLO(args.model)
    output = model.export(format="onnx", imgsz=args.imgsz, dynamic=args.dynamic, simplify=False)
    print(f"exported {output}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
