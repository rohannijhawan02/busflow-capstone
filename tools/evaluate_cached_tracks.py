"""Measure displayed observed tracks on reviewed head and negative examples.

The detector cache is replayed through the actual tracker. This distinguishes
raw model false positives from boxes surviving track confirmation. These are
training-source regression examples, not independent accuracy estimates.
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from bus_counter.config import load_config
from bus_counter.schemas import Detection
from bus_counter.tracking import LightweightByteTracker, iou


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--cache', required=True, type=Path)
    parser.add_argument('--config', required=True, type=Path)
    parser.add_argument('--annotations', default='data/door_corrections.json', type=Path)
    parser.add_argument('--output', required=True, type=Path)
    args = parser.parse_args()
    labels = json.loads(args.annotations.read_text())
    wanted = {item['frame'] for key in ('heads', 'negatives') for item in labels[key]}
    config = load_config(args.config)
    tracker = LightweightByteTracker(config.tracking)
    snapshots = {}
    with args.cache.open(encoding='utf-8') as handle:
        for line in handle:
            row = json.loads(line)
            detections = [Detection(tuple(d['bbox']), d['score'], d.get('class_id', 0))
                          for d in row['detections'] if d['score'] >= config.model.confidence_threshold]
            tracks = tracker.update(detections)
            if row['frame'] in wanted:
                snapshots[row['frame']] = [dict(bbox=t.bbox, track_id=t.track_id, score=t.score)
                                            for t in tracks if t.lost_frames == 0]
    missing = wanted - snapshots.keys()
    if missing:
        raise ValueError(f'Cache lacks reviewed frames: {sorted(missing)}')
    heads = [{**item, 'observed_track': any(iou(item['bbox'], t['bbox']) >= .3
                                           for t in snapshots[item['frame']])}
             for item in labels['heads']]
    negatives = []
    for item in labels['negatives']:
        x1, y1, x2, y2 = item['crop']
        false = [t for t in snapshots[item['frame']] if
                 x1 <= (t['bbox'][0] + t['bbox'][2]) / 2 <= x2 and
                 y1 <= (t['bbox'][1] + t['bbox'][3]) / 2 <= y2]
        negatives.append({**item, 'false_observed_tracks': false})
    summary = dict(config=str(args.config), cache=str(args.cache),
                   blue_examples=sum(h['identity'] == 'blue_green_dupatta' for h in heads),
                   blue_examples_with_tracks=sum(h['identity'] == 'blue_green_dupatta' and h['observed_track'] for h in heads),
                   other_examples=sum(h['identity'] != 'blue_green_dupatta' for h in heads),
                   other_examples_with_tracks=sum(h['identity'] != 'blue_green_dupatta' and h['observed_track'] for h in heads),
                   negative_regions=len(negatives),
                   negative_regions_with_false_tracks=sum(bool(n['false_observed_tracks']) for n in negatives),
                   limitation=__doc__.strip())
    args.output.write_text(json.dumps(dict(summary=summary, heads=heads, negatives=negatives), indent=2))
    print(json.dumps(summary, indent=2))


if __name__ == '__main__':
    main()
