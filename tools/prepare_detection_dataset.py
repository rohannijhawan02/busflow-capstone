from __future__ import annotations

import argparse
import shutil
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from bus_counter.density_training import load_yolo_boxes


# All dataset sources: name -> raw data path
# Each is expected to have train/valid(or val)/test subdirectories
# with images/ and labels/ inside each split.
SOURCES = {
    "bus_people_head_good": Path("data/raw/bus_people_head_good"),
    "bus_counter": Path("data/raw/bus_counter"),
    "scut_head": Path("data/raw/scut_head_yolo"),
}
SPLITS = ("train", "valid", "test")
IMAGE_SUFFIXES = {".jpg", ".jpeg", ".png", ".bmp"}


def main() -> int:
    parser = argparse.ArgumentParser(description="Merge extracted YOLO datasets into one counting dataset")
    parser.add_argument("--output", default="data/processed/head_detection_yolo")
    parser.add_argument("--max-images-per-source-split", type=int, default=None)
    args = parser.parse_args()

    output = Path(args.output).resolve()
    workspace = Path.cwd().resolve()
    if output == workspace or workspace not in output.parents:
        raise ValueError(f"Output must be a subdirectory of the workspace: {output}")
    if output.exists():
        shutil.rmtree(output)

    copied = 0
    source_stats: dict[str, int] = {}
    for source_name, source_root in SOURCES.items():
        if not source_root.exists():
            print(f"[SKIP] {source_name}: missing {source_root}")
            continue
        source_count = 0
        for split in SPLITS:
            split_name = "val" if split == "valid" else split
            image_dir = source_root / split / "images"
            label_dir = source_root / split / "labels"
            if not image_dir.exists() or not label_dir.exists():
                continue

            image_paths = [p for p in sorted(image_dir.iterdir()) if p.suffix.lower() in IMAGE_SUFFIXES]
            if args.max_images_per_source_split is not None:
                image_paths = image_paths[: args.max_images_per_source_split]

            for image_path in image_paths:
                label_path = label_dir / f"{image_path.stem}.txt"
                target_stem = f"{source_name}_{image_path.stem}"
                target_image = output / "images" / split_name / f"{target_stem}{image_path.suffix.lower()}"
                target_label = output / "labels" / split_name / f"{target_stem}.txt"
                target_image.parent.mkdir(parents=True, exist_ok=True)
                target_label.parent.mkdir(parents=True, exist_ok=True)
                shutil.copy2(image_path, target_image)
                _copy_single_class_label(label_path, target_label)
                copied += 1
                source_count += 1
        source_stats[source_name] = source_count
        print(f"[OK] {source_name}: {source_count} images")

    yaml_path = output / "data.yaml"
    yaml_path.write_text(
        "\n".join(
            [
                f"path: {output.resolve().as_posix()}",
                "train: images/train",
                "val: images/val",
                "test: images/test",
                "names:",
                "  0: head",
                "",
            ]
        ),
        encoding="utf-8",
    )
    print(f"\nPrepared {copied} total images at {output}")
    print(f"YOLO config: {yaml_path}")
    print(f"Sources: {source_stats}")
    return 0


def _copy_single_class_label(source: Path, target: Path) -> None:
    """Validate head-only labels; unknown/missing annotations are not negatives.

    Source selection establishes head semantics. Class IDs cannot prove that a
    box is a head, and remapping body/bag classes to zero would poison training.
    """
    load_yolo_boxes(source, 1, 1)
    shutil.copyfile(source, target)


if __name__ == "__main__":
    raise SystemExit(main())
