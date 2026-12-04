"""Convert SCUT-HEAD VOC-XML annotations to head-only YOLO format.

SCUT_HEAD uses Pascal VOC XML with 'head' bounding boxes.
This script converts them into YOLO txt labels (class 0 = head)
and creates train/valid/test splits compatible with prepare_detection_dataset.py.
"""
from __future__ import annotations

import argparse
import json
import random
import shutil
import xml.etree.ElementTree as ET
from pathlib import Path
from PIL import Image

IMAGE_SUFFIXES = {".jpg", ".jpeg", ".png", ".bmp"}


def parse_voc_xml(xml_path: Path) -> list[tuple[int, int, int, int]]:
    """Return list of (xmin, ymin, xmax, ymax) from a VOC XML annotation."""
    tree = ET.parse(xml_path)
    root = tree.getroot()
    boxes = []
    for obj in root.iter("object"):
        bndbox = obj.find("bndbox")
        if bndbox is None:
            continue
        xmin = int(float(bndbox.findtext("xmin", "0")))
        ymin = int(float(bndbox.findtext("ymin", "0")))
        xmax = int(float(bndbox.findtext("xmax", "0")))
        ymax = int(float(bndbox.findtext("ymax", "0")))
        boxes.append((xmin, ymin, xmax, ymax))
    return boxes


def get_image_size_from_xml(xml_path: Path) -> tuple[int, int]:
    """Return (width, height) from VOC XML <size> element."""
    tree = ET.parse(xml_path)
    root = tree.getroot()
    size = root.find("size")
    if size is None:
        raise ValueError(f"No <size> element in {xml_path}")
    width = int(size.findtext("width", "0"))
    height = int(size.findtext("height", "0"))
    return width, height


def voc_to_yolo_label(boxes: list[tuple[int, int, int, int]], width: int, height: int) -> str:
    """Convert VOC boxes to YOLO format lines (class 0, normalized xywh)."""
    lines = []
    for xmin, ymin, xmax, ymax in boxes:
        cx = ((xmin + xmax) / 2.0) / width
        cy = ((ymin + ymax) / 2.0) / height
        bw = (xmax - xmin) / width
        bh = (ymax - ymin) / height
        lines.append(f"0 {cx:.6f} {cy:.6f} {bw:.6f} {bh:.6f}")
    return "\n".join(lines) + "\n" if lines else ""


def main() -> int:
    parser = argparse.ArgumentParser(description="Convert SCUT_HEAD VOC XML to YOLO format")
    parser.add_argument("--input", default="data/raw/scut_head/SCUT_HEAD_Part_A")
    parser.add_argument("--output", default="data/raw/scut_head_yolo")
    parser.add_argument("--train-ratio", type=float, default=0.8)
    parser.add_argument("--val-ratio", type=float, default=0.1)
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument('--official-splits', action='store_true',
                        help='Preserve ImageSets/Main train/val/test; do not randomly repartition the official test set')
    args = parser.parse_args()

    input_root = Path(args.input)
    output_root = Path(args.output)
    annotations_dir = input_root / "Annotations"
    images_dir = input_root / "JPEGImages"

    if not annotations_dir.exists():
        print(f"[SKIP] SCUT_HEAD not found: {annotations_dir}")
        return 0

    # Find all annotation/image pairs
    pairs = []
    for xml_path in sorted(annotations_dir.glob("*.xml")):
        stem = xml_path.stem
        image_path = None
        for suffix in IMAGE_SUFFIXES:
            candidate = images_dir / f"{stem}{suffix}"
            if candidate.exists():
                image_path = candidate
                break
        if image_path is not None:
            pairs.append((xml_path, image_path))

    if not pairs:
        print(f"[SKIP] No annotation/image pairs found in {input_root}")
        return 0

    if args.official_splits:
        pairs_by_stem = {image.stem: (xml, image) for xml, image in pairs}
        splits = {}
        assigned = set()
        for name, target in [('train', 'train'), ('val', 'valid'), ('test', 'test')]:
            split_path = input_root / 'ImageSets/Main' / f'{name}.txt'
            stems = [line.split()[0] for line in split_path.read_text().splitlines() if line.strip()]
            if len(stems) != len(set(stems)) or assigned.intersection(stems):
                raise ValueError(f'Duplicate or overlapping official split entries: {split_path}')
            missing = set(stems) - pairs_by_stem.keys()
            if missing:
                raise ValueError(f'Official split has missing image/annotation pairs: {sorted(missing)[:5]}')
            splits[target] = [pairs_by_stem[stem] for stem in stems]
            assigned.update(stems)
        if assigned != pairs_by_stem.keys():
            raise ValueError('Images exist outside the official train/val/test lists')
    else:
        random.Random(args.seed).shuffle(pairs)
        n = len(pairs)
        n_train = int(n * args.train_ratio)
        n_val = int(n * args.val_ratio)
        splits = {
            'train': pairs[:n_train],
            'valid': pairs[n_train:n_train + n_val],
            'test': pairs[n_train + n_val:],
        }

    converted = 0
    metadata_repairs = []
    clipped_boxes = []
    for split_name, split_pairs in splits.items():
        img_dir = output_root / split_name / "images"
        lbl_dir = output_root / split_name / "labels"
        img_dir.mkdir(parents=True, exist_ok=True)
        lbl_dir.mkdir(parents=True, exist_ok=True)

        for xml_path, image_path in split_pairs:
            boxes = parse_voc_xml(xml_path)
            declared_size = get_image_size_from_xml(xml_path)
            with Image.open(image_path) as image:
                width, height = image.size
            if declared_size != (width, height):
                if min(declared_size) > 0:
                    raise ValueError(f'Nonzero XML dimensions disagree with image: {xml_path}, {declared_size}, {(width, height)}')
                metadata_repairs.append(dict(image=image_path.name, xml_size=declared_size,
                                             decoded_size=[width, height]))
            valid_boxes = []
            for box in boxes:
                xmin, ymin, xmax, ymax = box
                bounded = (max(0, xmin), max(0, ymin), min(width, xmax), min(height, ymax))
                if bounded[2] <= bounded[0] or bounded[3] <= bounded[1]:
                    raise ValueError(f'Empty or outside head annotation: {xml_path}: {box}')
                if bounded != box:
                    clipped_boxes.append(dict(image=image_path.name, original=box, bounded=bounded))
                valid_boxes.append(bounded)
            boxes = valid_boxes
            yolo_label = voc_to_yolo_label(boxes, width, height)

            dest_image = img_dir / image_path.name
            dest_label = lbl_dir / f"{image_path.stem}.txt"
            shutil.copy2(image_path, dest_image)
            dest_label.write_text(yolo_label, encoding="utf-8")
            converted += 1

    print(f"Converted {converted} SCUT_HEAD images to YOLO format at {output_root}")
    report = dict(source=str(input_root.resolve()), target='head',
                  official_splits=args.official_splits,
                  split_images={name:len(items) for name,items in splits.items()},
                  converted_images=converted, invalid_size_metadata_repaired=metadata_repairs,
                  border_boxes_clipped=clipped_boxes)
    (output_root / 'conversion_report.json').write_text(json.dumps(report, indent=2), encoding='utf-8')
    print(f'Repaired {len(metadata_repairs)} invalid XML dimensions; clipped {len(clipped_boxes)} border boxes')
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
