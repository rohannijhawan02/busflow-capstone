"""Check annotated failure examples in full frames, not training crops.

This is a regression check. The annotation video contains training crops and
must not be reported as independent detector validation.
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path

import cv2
import torch
from ultralytics import YOLO


def overlap(a, b) -> float:
    area = max(0, min(a[2], b[2]) - max(a[0], b[0])) * max(0, min(a[3], b[3]) - max(a[1], b[1]))
    union = (a[2]-a[0])*(a[3]-a[1]) + (b[2]-b[0])*(b[3]-b[1]) - area
    return area / union if union > 0 else 0.0


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--model", required=True, type=Path)
    parser.add_argument("--annotations", type=Path, default=Path("data/door_corrections.json"))
    parser.add_argument("--output", required=True, type=Path)
    parser.add_argument("--imgsz", type=int, default=640)
    parser.add_argument("--conf", type=float, default=0.2)
    args = parser.parse_args()
    torch.set_num_threads(4)
    data = json.loads(args.annotations.read_text(encoding="utf-8"))
    model = YOLO(str(args.model))
    capture = cv2.VideoCapture(data["video"])
    detections = {}
    try:
        for number in sorted({item["frame"] for group in ("heads", "negatives") for item in data[group]}):
            capture.set(cv2.CAP_PROP_POS_FRAMES, number)
            ok, frame = capture.read()
            if not ok:
                raise RuntimeError(f"Cannot read frame {number}")
            prediction = model.predict(frame, imgsz=args.imgsz, conf=args.conf, iou=.45,
                                       classes=[0], verbose=False)[0]
            detections[number] = [{"bbox": box, "score": score}
                                  for box, score in zip(prediction.boxes.xyxy.tolist(), prediction.boxes.conf.tolist())]
    finally:
        capture.release()
    heads = []
    for item in data["heads"]:
        matches = sorted(detections[item["frame"]], key=lambda d: overlap(d["bbox"], item["bbox"]), reverse=True)
        best = matches[0] if matches else None
        best_iou = overlap(best["bbox"], item["bbox"]) if best else 0.0
        heads.append({**item, "detected_iou_0_3": best_iou >= .3,
                      "best_iou": round(best_iou, 4), "best_detection": best})
    negatives = []
    for item in data["negatives"]:
        x1, y1, x2, y2 = item["crop"]
        false_boxes = [d for d in detections[item["frame"]]
                       if x1 <= (d["bbox"][0]+d["bbox"][2])/2 <= x2
                       and y1 <= (d["bbox"][1]+d["bbox"][3])/2 <= y2]
        negatives.append({**item, "false_boxes": false_boxes})
    blue = [h for h in heads if h["identity"] == "blue_green_dupatta"]
    summary = {"model": str(args.model.resolve()), "confidence": args.conf,
               "imgsz": args.imgsz, "blue_head_examples_detected": sum(h["detected_iou_0_3"] for h in blue),
               "blue_head_examples": len(blue),
               "other_head_examples_detected": sum(h["detected_iou_0_3"] for h in heads if h not in blue),
               "other_head_examples": len(heads)-len(blue),
               "negative_regions_with_false_boxes": sum(bool(n["false_boxes"]) for n in negatives),
               "negative_regions": len(negatives),
               "limitation": "Training-source regression examples, not independent validation"}
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps({"summary": summary, "heads": heads, "negatives": negatives}, indent=2), encoding="utf-8")
    print(json.dumps(summary, indent=2))


if __name__ == "__main__":
    main()
