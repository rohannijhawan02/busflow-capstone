"""Extend corrected bus data with officially split SCUT-HEAD Part B images.

Creates a new dataset; old training data stays unchanged. Official validation
and test images never enter training. Run audit_head_dataset.py on the result
before starting training. Existing bus sequence overlap still needs reporting.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import shutil
from pathlib import Path


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--base', default='data/processed/head_expanded_v6_yolo', type=Path)
    parser.add_argument('--scut', default='data/raw/scut_head_part_b_yolo', type=Path)
    parser.add_argument('--output', default='data/processed/head_research_v7_yolo', type=Path)
    args = parser.parse_args()
    if args.output.exists():
        raise FileExistsError(f'Use a new output directory: {args.output}')
    report = json.loads((args.scut / 'conversion_report.json').read_text())
    if not report['official_splits'] or report['target'] != 'head':
        raise ValueError('Part B must have verified official head-only splits')
    # The official lists have different file IDs for some identical photos.
    # Keep the test copy, then validation, and exclude duplicates from earlier
    # splits. Do not move a test photograph into training under another name.
    selected = {}
    previous_hashes = {}
    excluded = []
    for source_split in ('test', 'valid', 'train'):
        current = []
        current_hashes = {}
        for image in sorted((args.scut / source_split / 'images').glob('*.jpg')):
            digest = hashlib.sha256(image.read_bytes()).hexdigest()
            if digest in previous_hashes:
                excluded.append(dict(source_split=source_split, image=image.name,
                                     retained=previous_hashes[digest], sha256=digest))
            else:
                current.append(image)
                current_hashes[digest] = dict(source_split=source_split, image=image.name)
        selected[source_split] = current
        previous_hashes.update(current_hashes)
    shutil.copytree(args.base, args.output)
    added = {}
    for source_split, target_split in [('train', 'train'), ('valid', 'val'), ('test', 'test')]:
        images = selected[source_split]
        added[target_split] = len(images)
        for image in images:
            label = args.scut / source_split / 'labels' / f'{image.stem}.txt'
            for kind, source in [('images', image), ('labels', label)]:
                destination = args.output / kind / target_split / f'scut_b_{source.name}'
                if destination.exists():
                    raise FileExistsError(destination)
                shutil.copy2(source, destination)
    (args.output / 'data.yaml').write_text(
        f'path: {args.output.resolve().as_posix()}\ntrain: images/train\nval: images/val\n'
        'test: images/test\nnames:\n  0: head\n', encoding='utf-8')
    manifest = dict(base=str(args.base.resolve()), addition='SCUT-HEAD Part B',
                    source='https://github.com/HCIILAB/SCUT-HEAD-Dataset-Release',
                    license='Academic research use only', added_images=added,
                    excluded_cross_split_duplicate_photos=excluded,
                    split_policy='Official Part B train/val/test lists with duplicate exclusions; test has priority, then validation. Base files retain their splits.',
                    base_validation_test_preserved=True,
                    limitation='Base bus splits share video sequences; Part B addition does not repair that overlap.')
    # Verify every base validation/test image and label remains byte-identical.
    for split in ('val', 'test'):
        for kind in ('images', 'labels'):
            for source in (args.base / kind / split).iterdir():
                if source.is_file():
                    target = args.output / kind / split / source.name
                    if hashlib.sha256(source.read_bytes()).digest() != hashlib.sha256(target.read_bytes()).digest():
                        raise ValueError(f'Base validation/test file changed: {source}')
    (args.output / 'research_manifest.json').write_text(json.dumps(manifest, indent=2), encoding='utf-8')
    print(json.dumps(manifest, indent=2))


if __name__ == '__main__':
    main()
