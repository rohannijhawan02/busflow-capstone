"""Compare confirmed crossings against manually reviewed event timestamps.

Ground truth JSON: {"events": [{"frame": 123, "direction": "entered"}, ...]}
"""
from __future__ import annotations

import argparse
import csv
import json
from pathlib import Path


def evaluate(expected: list[dict], predicted: list[dict], tolerance: int) -> dict:
    matches = []
    unused = set(range(len(predicted)))
    for event in expected:
        candidates = [i for i in unused
                      if predicted[i]["direction"] == event["direction"]
                      and abs(int(predicted[i]["frame"]) - int(event["frame"])) <= tolerance]
        if candidates:
            best = min(candidates, key=lambda i: abs(int(predicted[i]["frame"]) - int(event["frame"])))
            unused.remove(best)
            matches.append((event, predicted[best]))
    tp = len(matches)
    return {
        "reference_events": len(expected),
        "predicted_events": len(predicted),
        "matched": tp,
        "missed": len(expected) - tp,
        "extra": len(unused),
        "precision": round(tp / len(predicted), 3) if predicted else 0.0,
        "recall": round(tp / len(expected), 3) if expected else 0.0,
        "reference_entered": sum(e["direction"] == "entered" for e in expected),
        "reference_exited": sum(e["direction"] == "exited" for e in expected),
        "predicted_entered": sum(e["direction"] == "entered" for e in predicted),
        "predicted_exited": sum(e["direction"] == "exited" for e in predicted),
    }


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--truth", required=True, type=Path)
    parser.add_argument("--events-csv", required=True, type=Path)
    parser.add_argument("--tolerance-frames", type=int, default=15)
    args = parser.parse_args()
    expected = json.loads(args.truth.read_text(encoding="utf-8"))["events"]
    with args.events_csv.open(newline="", encoding="utf-8") as fh:
        predicted = list(csv.DictReader(fh))
    print(json.dumps(evaluate(expected, predicted, args.tolerance_frames), indent=2))


if __name__ == "__main__":
    main()
