"""Check video decode and the complete ONNX counting path without a camera."""

from pathlib import Path
import csv
import os
import subprocess
import sys
from tempfile import TemporaryDirectory

import cv2
import numpy as np


ROOT = Path(__file__).resolve().parent


def main() -> None:
    with TemporaryDirectory() as temp:
        video = Path(temp) / "empty.avi"
        events = Path(temp) / "events.csv"
        size = (1920, 1080)
        writer = cv2.VideoWriter(str(video), cv2.VideoWriter_fourcc(*"MJPG"), 15, size)
        if not writer.isOpened():
            raise RuntimeError("Could not create the smoke-test video")
        try:
            frame = np.full((size[1], size[0], 3), 114, dtype=np.uint8)
            for _ in range(12):
                writer.write(frame)
        finally:
            writer.release()

        result = subprocess.run(
            [sys.executable, "-m", "bus_counter.cli", "run", "--no-realtime",
             "--source", str(video), "--events-csv", str(events),
             "--config", "configs/raspberry_pi.toml", "--model", "models/head_detector_v6.onnx"],
            cwd=ROOT, env={**os.environ, "OPENCV_FOR_THREADS_NUM": "1"},
            check=True, capture_output=True, text=True,
        )
        with events.open(newline="", encoding="utf-8") as stream:
            event_rows = list(csv.DictReader(stream))
        print(result.stdout.strip())
        if event_rows or "Processed 12 frames; final occupancy=0; total_in=0; total_out=0;" not in result.stdout:
            raise RuntimeError("Empty-video smoke test did not return 12 frames and zero crossings")
        print("Smoke test OK")


if __name__ == "__main__":
    try:
        main()
    except subprocess.CalledProcessError as exc:
        sys.exit(exc.stderr or str(exc))
