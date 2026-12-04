"""Frame-aligned detection cache for repeatable offline counting."""
from __future__ import annotations

import json
from pathlib import Path

import numpy as np

from bus_counter.schemas import Detection, ModelOutput


class DetectionCacheReader:
    def __init__(self, path: str | Path, min_confidence: float = 0.0):
        self.path = Path(path)
        self.min_confidence = min_confidence
        self._file = self.path.open(encoding="utf-8")
        self.expected_frame: int | None = None

    def infer(self, frame_bgr: np.ndarray) -> ModelOutput:
        line = self._file.readline()
        if not line:
            raise RuntimeError(f"Detection cache ended before video: {self.path}")
        record = json.loads(line)
        if self.expected_frame is not None and record["frame"] != self.expected_frame:
            raise ValueError(f"Detection cache frame {record['frame']} does not match video frame {self.expected_frame}")
        height, width = frame_bgr.shape[:2]
        if (record["width"], record["height"]) != (width, height):
            raise ValueError(f"Detection cache frame dimensions differ from video: {self.path}")
        detections = [
            Detection(bbox=tuple(item["bbox"]), score=float(item["score"]),
                      class_id=int(item.get("class_id", 0)))
            for item in record["detections"] if float(item["score"]) >= self.min_confidence
        ]
        return ModelOutput(detections, np.zeros((height, width), dtype=np.float32), False)

    def close(self) -> None:
        self._file.close()


class DetectionCacheWriter:
    def __init__(self, path: str | Path):
        self.path = Path(path)
        self.path.parent.mkdir(parents=True, exist_ok=True)
        self._file = self.path.open("w", encoding="utf-8")

    def write(self, frame_index: int, frame_bgr: np.ndarray, detections: list[Detection]) -> None:
        height, width = frame_bgr.shape[:2]
        record = {
            "frame": frame_index, "width": width, "height": height,
            "detections": [
                {"bbox": list(det.bbox), "score": det.score, "class_id": det.class_id}
                for det in detections
            ],
        }
        self._file.write(json.dumps(record, separators=(",", ":")) + "\n")

    def close(self) -> None:
        self._file.close()
