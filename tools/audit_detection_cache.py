"""Audit counting from detections with forward, empty, and reverse controls.

This bypasses the detector and GUI. It verifies input dependence, not detector
accuracy or passenger ground truth. Use the per-event boxes for visual review.
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from bus_counter.config import load_config
from bus_counter.counting import SpatialStateMachine
from bus_counter.schemas import Detection
from bus_counter.tracking import LightweightByteTracker


def audit(cache_path: Path, config_path: Path) -> dict:
    with cache_path.open(encoding="utf-8") as handle:
        rows = [json.loads(line) for line in handle if line.strip()]
    if not rows:
        raise ValueError("Detection cache is empty")
    results = []
    for mode in ("forward", "empty", "reverse"):
        config = load_config(config_path)
        config.geometry.frame_width = rows[0]["width"]
        config.geometry.frame_height = rows[0]["height"]
        tracker = LightweightByteTracker(config.tracking)
        counter = SpatialStateMachine(config.geometry)
        entered = exited = 0
        events = []
        for row in reversed(rows) if mode == "reverse" else rows:
            detections = [] if mode == "empty" else [
                Detection(bbox=tuple(d["bbox"]), score=d["score"],
                          class_id=d.get("class_id", 0))
                for d in row["detections"] if d["score"] >= config.model.confidence_threshold
            ]
            tracks = tracker.update(detections)
            delta = counter.update(tracks)
            entered += delta.entered
            exited += delta.exited
            for track_id, direction in counter.last_events:
                track = next(t for t in tracks if t.track_id == track_id)
                events.append({
                    "source_frame": row["frame"], "track_id": track_id,
                    "direction": direction,
                    "basis": counter.last_event_kinds[track_id],
                    "bbox": track.bbox, "score": track.score,
                    "observed": track.lost_frames == 0,
                    "recent_observed_centroids": track.history,
                })
        results.append({"mode": mode, "entered": entered,
                        "exited": exited, "events": events})
    return {"cache": str(cache_path.resolve()),
            "config": str(config_path.resolve()), "frames": len(rows),
            "limitation": "Input-dependence audit; not an accuracy benchmark",
            "controls": results}


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache", required=True, type=Path)
    parser.add_argument("--config", required=True, type=Path)
    parser.add_argument("--output", required=True, type=Path)
    args = parser.parse_args()
    result = audit(args.cache, args.config)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(result, indent=2), encoding="utf-8")
    for control in result["controls"]:
        print(f"{control['mode']}: in={control['entered']} out={control['exited']}")
    print(f"Audit saved to {args.output.resolve()}")


if __name__ == "__main__":
    main()
