"""Audit head-only labels, decodable images and split integrity before training.

Numeric checks cannot prove that a box covers a head. Review annotation crops
visually too. Matching video sequence names are reported separately from exact
file duplicates; absence of an exact duplicate does not prove independence.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import re
import sys
from pathlib import Path

from PIL import Image

sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from bus_counter.density_training import IMAGE_SUFFIXES, load_yolo_boxes


def audit(root: Path, reference: Path | None = None):
    errors=[]
    splits={}
    hashes={}
    sequences={}
    reference_differences=[]
    for split in ('train','val','test'):
        image_dir=root/'images'/split
        label_dir=root/'labels'/split
        images=sorted(p for p in image_dir.iterdir() if p.suffix.lower() in IMAGE_SUFFIXES)
        if not images:
            errors.append(f'Empty {split} image split')
        boxes=empty=0
        hashes[split]={}
        sequences[split]=set()
        for path in images:
            try:
                with Image.open(path) as image:
                    image.load()
                    labels=load_yolo_boxes(label_dir/f'{path.stem}.txt',*image.size)
                boxes+=len(labels)
                empty+=not labels
                digest=hashlib.sha256(path.read_bytes()).hexdigest()
                hashes[split].setdefault(digest,[]).append(path.name)
                # Added images have a different prefix from the initial merge;
                # normalize to the original video ID rather than that prefix.
                camera=re.search(r'(cam\d+_\d{4}-\d{2}-\d{2}_\d{2}-\d{2}-\d{2}_s\d+)_f\d+',path.stem)
                bus=re.search(r'bus_counter_(.+?)_mp4-\d+',path.stem)
                if camera or bus:
                    sequences[split].add(camera.group(1) if camera else 'bus_counter_'+bus.group(1))
            except (OSError,ValueError) as error:
                errors.append(f'{path}: {error}')
        extra_labels=sorted(p.name for p in label_dir.glob('*.txt') if p.stem not in {i.stem for i in images})
        if extra_labels:
            errors.append(f'{split}: labels without images: {extra_labels}')
        splits[split]=dict(images=len(images),boxes=boxes,empty_images=empty)
        if reference is not None and split != 'train':
            for kind in ('images','labels'):
                left={p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in (root/kind/split).iterdir() if p.is_file()}
                right={p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in (reference/kind/split).iterdir() if p.is_file()}
                if left != right:
                    reference_differences.append(f'{kind}/{split}')
    shared_files={}
    shared_sequences={}
    for first,second in [('train','val'),('train','test'),('val','test')]:
        key=f'{first}/{second}'
        shared_files[key]=[dict(first=hashes[first][d],second=hashes[second][d]) for d in sorted(hashes[first].keys()&hashes[second].keys())]
        shared_sequences[key]=sorted(sequences[first]&sequences[second])
    return dict(root=str(root.resolve()),splits=splits,errors=errors,
                preserved_reference_splits=not reference_differences if reference is not None else None,
                reference_differences=reference_differences,
                exact_cross_split_duplicates=shared_files,
                shared_source_sequences=shared_sequences,
                limitation='Numeric/image integrity audit, not semantic label review or proof of unseen-video generalization. Repeated training crops are deliberate oversampling.')


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--data-root',required=True,type=Path)
    parser.add_argument('--reference',type=Path)
    parser.add_argument('--output',required=True,type=Path)
    args=parser.parse_args()
    result=audit(args.data_root,args.reference)
    args.output.parent.mkdir(parents=True,exist_ok=True)
    args.output.write_text(json.dumps(result,indent=2))
    print(json.dumps({k:v for k,v in result.items() if k not in ('shared_source_sequences','exact_cross_split_duplicates')},indent=2))
    print('Shared video sequence counts:',{k:len(v) for k,v in result['shared_source_sequences'].items()})
    print('Exact cross-split duplicate counts:',{k:len(v) for k,v in result['exact_cross_split_duplicates'].items()})
    if result['errors'] or result['reference_differences'] or any(result['exact_cross_split_duplicates'].values()):
        raise SystemExit(1)


if __name__=='__main__':
    main()
