from __future__ import annotations

import argparse
import shutil
from pathlib import Path

import torch
from ultralytics import YOLO


def main() -> int:
    parser = argparse.ArgumentParser(description="Train custom YOLO passenger detector")
    parser.add_argument("--data", default="data/processed/head_detection_yolo/data.yaml")
    parser.add_argument("--base", default="yolov8n.pt")
    parser.add_argument("--epochs", type=int, default=30)
    parser.add_argument("--imgsz", type=int, default=640)
    parser.add_argument("--batch", type=int, default=8)
    parser.add_argument("--device", default="cpu")
    parser.add_argument("--project", default="runs/detect")
    parser.add_argument("--name", default="bus_passenger_yolo")
    parser.add_argument("--output", default="models/head_detector.pt")
    parser.add_argument("--threads", type=int, default=4, help="CPU inference/training thread count")
    parser.add_argument("--freeze", type=int, default=None, help="Freeze the first N layers while fine-tuning")
    parser.add_argument("--optimizer", default="auto")
    parser.add_argument("--lr0", type=float, default=0.01)
    parser.add_argument("--save-period", type=int, default=-1)
    parser.add_argument("--resume", type=Path, help="Resume an interrupted run from its last.pt, preserving saved training settings")
    args = parser.parse_args()

    if args.threads < 1:
        parser.error("--threads must be positive")
    torch.set_num_threads(args.threads)
    model = YOLO(str(args.resume) if args.resume else args.base)
    results = model.train(resume=True) if args.resume else model.train(
        data=args.data,
        epochs=args.epochs,
        imgsz=args.imgsz,
        batch=args.batch,
        device=args.device,
        project=args.project,
        name=args.name,
        exist_ok=True,
        workers=0,
        freeze=args.freeze,
        optimizer=args.optimizer,
        lr0=args.lr0,
        save_period=args.save_period,
        warmup_epochs=1.0,
        close_mosaic=0,
    )

    save_dir = Path(results.save_dir)
    best = save_dir / "weights" / "best.pt"
    last = save_dir / "weights" / "last.pt"
    selected = best if best.exists() else last
    output = Path(args.output)
    output.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(selected, output)
    print(f"saved {output}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
