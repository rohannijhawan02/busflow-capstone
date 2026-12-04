"""Expand training with unused supplied bus-head images; preserve held-out splits."""
from __future__ import annotations

import argparse
import hashlib
import json
import math
import random
import shutil
from pathlib import Path

import cv2


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--base', default='data/processed/head_corrections_v4_yolo')
    parser.add_argument('--output', default='data/processed/head_expanded_v5_yolo')
    parser.add_argument('--extra-images', type=int, default=800)
    args = parser.parse_args()
    base, output = Path(args.base).resolve(), Path(args.output).resolve()
    workspace = Path.cwd().resolve()
    if workspace not in output.parents or output.exists():
        raise ValueError('Output must be a new directory inside the workspace')
    seen = {digest(p) for p in (base/'images').rglob('*') if p.is_file()}
    candidates = list(Path('data/raw/bus_people_head_good/train/images').glob('*'))
    random.Random(42).shuffle(candidates)
    selected, rejected = [], []
    for img in candidates:
        if len(selected) >= args.extra_images:
            break
        label = img.parent.parent/'labels'/(img.stem+'.txt')
        if not label.exists() or digest(img) in seen:
            continue
        lines = []
        valid = True
        for line in label.read_text().splitlines():
            try:
                c, x, y, w, h = map(float, line.split())
                if c != 0 or not all(math.isfinite(v) for v in (x,y,w,h)) or not (
                    0 <= x < 1 and 0 <= y < 1 and 0 < w <= 1 and 0 < h <= 1
                ):
                    valid = False
                lines.append(line)
            except ValueError:
                valid = False
        if not valid:
            rejected.append(str(img))
            continue
        selected.append((img, label))
        seen.add(digest(img))
    shutil.copytree(base, output)
    for img, label in selected:
        stem = 'bus_extra_' + img.stem
        shutil.copy2(img, output/'images/train'/(stem+img.suffix))
        shutil.copy2(label, output/'labels/train'/(stem+'.txt'))
    # Additional reviewed non-head crops from the original failure clip.
    # These annotations are training data, never runtime exclusion regions.
    negatives = [(362,(1300,275,1460,475),'strap'),
                 (362,(1315,600,1425,740),'hand'),
                 (421,(1145,260,1285,505),'strap')]
    cap = cv2.VideoCapture('CameraModule/video5.mp4')
    for frame, box, kind in negatives:
        cap.set(cv2.CAP_PROP_POS_FRAMES,frame)
        ok, image = cap.read()
        if not ok:
            raise RuntimeError(f'Cannot read annotated frame {frame}')
        x1,y1,x2,y2 = box
        crop = image[y1:y2,x1:x2]
        for copy in range(12):
            stem=f'negative_extra_{kind}_{frame}_{copy}'
            if not cv2.imwrite(str(output/'images/train'/(stem+'.jpg')),crop):
                raise RuntimeError('Failed to write training crop')
            (output/'labels/train'/(stem+'.txt')).write_text('')
    cap.release()
    for cache in output.rglob('*.cache'):
        cache.unlink()
    (output/'data.yaml').write_text(f'path: {output.as_posix()}\ntrain: images/train\nval: images/val\ntest: images/test\nnames:\n  0: head\n')
    manifest = dict(base=str(base),output=str(output),extra_images=len(selected),
                    extra_negatives=36, selected=[str(i) for i,l in selected],
                    rejected_invalid_labels=rejected,
                    negative_annotations=negatives,heldout_unchanged=True,
                    external_videos_used_for_training=False)
    for split in ('val','test'):
        for folder in ('images','labels'):
            for original in (base/folder/split).iterdir():
                if original.suffix == '.cache':
                    continue
                if digest(original) != digest(output/folder/split/original.name):
                    raise RuntimeError('Held-out split changed')
    (output/'expansion_manifest.json').write_text(json.dumps(manifest,indent=2))
    print(json.dumps({k:v for k,v in manifest.items() if k not in ('selected',)},indent=2))


if __name__ == '__main__':
    main()
