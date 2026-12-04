"""Add reviewed head/negative crops to a copy of the existing training split.

Validation and test splits remain untouched. The annotated clip becomes a
training/regression source and must not be claimed as an independent test.
"""
from __future__ import annotations

import argparse
import json
import shutil
from pathlib import Path

import cv2


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--annotations", type=Path, default=Path("data/door_corrections.json"))
    parser.add_argument("--base", type=Path, default=Path("data/processed/head_detection_yolo"))
    parser.add_argument("--output", type=Path, default=Path("data/processed/head_corrections_yolo"))
    parser.add_argument("--copies", type=int, default=3)
    parser.add_argument("--full-frame-copies", type=int, default=0,
                        help="Copies of exhaustively annotated full frames, preserving camera scale")
    args = parser.parse_args()
    output = args.output.resolve()
    workspace = Path.cwd().resolve()
    if workspace not in output.parents or output.exists():
        raise ValueError("Output must be a new subdirectory of the workspace")
    if args.copies < 1:
        raise ValueError("Copies must be positive")
    shutil.copytree(args.base.resolve(), output)
    annotations = json.loads(args.annotations.read_text(encoding="utf-8"))
    capture = cv2.VideoCapture(annotations["video"])
    if not capture.isOpened():
        raise RuntimeError("Cannot open annotation source video")
    frames = {}
    count = 0
    manifest = []
    try:
        for positive, entries in ((True, annotations["heads"]), (False, annotations["negatives"])):
            for index, entry in enumerate(entries):
                number = entry["frame"]
                if number not in frames:
                    capture.set(cv2.CAP_PROP_POS_FRAMES, number)
                    ok, frame = capture.read()
                    if not ok:
                        raise RuntimeError(f"Cannot read annotated frame {number}")
                    frames[number] = frame
                frame = frames[number]
                height, width = frame.shape[:2]
                for margin_index, margin in enumerate((0.1, 0.25, 0.4) if positive else (0.0,)):
                    x1, y1, x2, y2 = entry["bbox"] if positive else entry["crop"]
                    pad_x, pad_y = (x2 - x1) * margin, (y2 - y1) * margin
                    left, top = max(0, round(x1 - pad_x)), max(0, round(y1 - pad_y))
                    right, bottom = min(width, round(x2 + pad_x)), min(height, round(y2 + pad_y))
                    crop = frame[top:bottom, left:right]
                    crop_h, crop_w = crop.shape[:2]
                    if crop_h == 0 or crop_w == 0:
                        raise ValueError(f"Empty crop: {entry}")
                    label = ""
                    if positive:
                        label = (f"0 {((x1+x2)/2-left)/crop_w:.6f} "
                                 f"{((y1+y2)/2-top)/crop_h:.6f} "
                                 f"{(x2-x1)/crop_w:.6f} {(y2-y1)/crop_h:.6f}\n")
                    for repeat in range(args.copies):
                        stem = f"correction_{'head' if positive else 'negative'}_{index}_{margin_index}_{repeat}"
                        path = output / "images/train" / f"{stem}.jpg"
                        if not cv2.imwrite(str(path), crop):
                            raise RuntimeError(f"Cannot save {path}")
                        (output / "labels/train" / f"{stem}.txt").write_text(label, encoding="utf-8")
                        manifest.append({"image": path.name, "frame": number,
                                         "crop": [left, top, right, bottom],
                                         "annotation": entry, "positive": positive})
                        count += 1
        for entry in annotations.get("full_frames", []) + annotations.get("context_crops", []):
            if args.full_frame_copies <= 0:
                break
            number = entry["frame"]
            if number not in frames:
                capture.set(cv2.CAP_PROP_POS_FRAMES, number)
                ok, frame = capture.read()
                if not ok:
                    raise RuntimeError(f"Cannot read annotated frame {number}")
                frames[number] = frame
            frame = frames[number]
            left, top = 0, 0
            crop = entry.get("image_crop")
            if crop is not None:
                left,top,right,bottom=map(int,crop)
                if not (0 <= left < right <= frame.shape[1] and 0 <= top < bottom <= frame.shape[0]):
                    raise ValueError(f"Context crop outside source frame: {entry}")
                frame=frame[top:bottom,left:right]
            height, width = frame.shape[:2]
            labels = []
            for x1, y1, x2, y2 in entry["boxes"]:
                x1,x2,y1,y2=x1-left,x2-left,y1-top,y2-top
                if not (0 <= x1 < x2 <= width and 0 <= y1 < y2 <= height):
                    raise ValueError(f"Head box outside annotated context: {entry}")
                labels.append(f"0 {(x1+x2)/2/width:.6f} {(y1+y2)/2/height:.6f} "
                              f"{(x2-x1)/width:.6f} {(y2-y1)/height:.6f}")
            for repeat in range(args.full_frame_copies):
                stem = f"correction_{'context' if crop is not None else 'full'}_{number}_{repeat}"
                cv2.imwrite(str(output / "images/train" / f"{stem}.jpg"), frame)
                (output / "labels/train" / f"{stem}.txt").write_text("\n".join(labels)+"\n", encoding="utf-8")
                manifest.append({"image": stem+".jpg", "frame": number, "annotation": entry,
                                 "positive": True, "full_frame": crop is None})
                count += 1
    finally:
        capture.release()
    for cache in (output / "labels").glob("*.cache"):
        cache.unlink()
    (output / "data.yaml").write_text(
        f"path: {output.as_posix()}\ntrain: images/train\nval: images/val\ntest: images/test\n"
        "names:\n  0: head\n", encoding="utf-8")
    (output / "correction_manifest.json").write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    print(f"Added {count} correction crops; validation/test unchanged: {output}")


if __name__ == "__main__":
    main()
