from __future__ import annotations

import argparse
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

import cv2

from bus_counter.config import load_config
from bus_counter.pipeline import PassengerCountingPipeline
from bus_counter.telemetry import StdoutPublisher


def main() -> int:
    parser = argparse.ArgumentParser(description="Run detector/counting overlay on one frame")
    parser.add_argument("--image", default=None, help="Path to image file")
    parser.add_argument("--video", default="CameraModule/video5.mp4", help="Path to video file to grab frame from")
    parser.add_argument("--frame-idx", type=int, default=15, help="Frame index to grab from video")
    parser.add_argument("--model", default="models/head_detector.pt")
    parser.add_argument("--config", default="configs/default.toml")
    parser.add_argument("--ensemble", action="store_true", help="Use compatible auxiliary head detector")
    parser.add_argument("--side-by-side", action="store_true", help="Render density diagnostic view")
    parser.add_argument("--output", default="debug_count_frame.jpg")
    args = parser.parse_args()

    if args.image:
        frame = cv2.imread(args.image)
    else:
        cap = cv2.VideoCapture(args.video)
        if not cap.isOpened():
            raise RuntimeError(f"Could not open video: {args.video}")
        cap.set(cv2.CAP_PROP_POS_FRAMES, args.frame_idx)
        ok, frame = cap.read()
        cap.release()
        if not ok or frame is None:
            raise RuntimeError(f"Could not read frame {args.frame_idx} from {args.video}")

    if frame is None:
        raise RuntimeError("Failed to load frame")

    pipeline = PassengerCountingPipeline(
        load_config(args.config),
        StdoutPublisher(),
        model_path=args.model,
        use_ensemble=args.ensemble,
    )
    result = pipeline.process_frame(frame)
    annotated = pipeline.annotate_frame(frame.copy(), result, side_by_side=args.side_by_side)
    cv2.imwrite(args.output, annotated)
    print(result.as_payload(pipeline.occupancy))
    print(f"wrote {args.output}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
