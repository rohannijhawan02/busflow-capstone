"""Measure recent observed head support around cached crossing events.

This is an investigation, not a new counting rule. Every support measurement
uses RGB density inference and the historical box of that same tracker ID.
Reverse is a control using source frames in reversed order, not real exits.
"""
from __future__ import annotations

import argparse
import json
import sys
from collections import defaultdict, deque
from pathlib import Path

import cv2
import numpy as np
import torch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from bus_counter.config import load_config
from bus_counter.counting import SpatialStateMachine
from bus_counter.models import DensityHeadEngine
from bus_counter.schemas import Detection
from bus_counter.tracking import LightweightByteTracker


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--cache', required=True, type=Path)
    parser.add_argument('--config', required=True)
    parser.add_argument('--video', required=True)
    parser.add_argument('--density-model', required=True)
    parser.add_argument('--history-frames', type=int, default=12)
    parser.add_argument('--output', required=True, type=Path)
    args = parser.parse_args()
    torch.set_num_threads(4)
    rows = [json.loads(line) for line in args.cache.read_text().splitlines() if line.strip()]
    events = []
    for mode in ('forward', 'reverse'):
        config = load_config(args.config)
        tracker = LightweightByteTracker(config.tracking)
        counter = SpatialStateMachine(config.geometry)
        histories = defaultdict(deque)
        for step, row in enumerate(rows if mode == 'forward' else reversed(rows)):
            detections = [Detection(tuple(d['bbox']), d['score']) for d in row['detections']
                          if d['score'] >= config.model.confidence_threshold]
            tracks = tracker.update(detections)
            for track in tracks:
                if track.lost_frames == 0:
                    histories[track.track_id].append(dict(step=step, source_frame=row['frame'],
                                                          bbox=list(track.bbox), score=track.score))
            for track_id in list(histories):
                history = histories[track_id]
                while history and history[0]['step'] < step - args.history_frames + 1:
                    history.popleft()
                if not history:
                    del histories[track_id]
            counter.update(tracks)
            for track_id, direction in counter.last_events:
                events.append(dict(mode=mode, track_id=track_id, direction=direction,
                                   source_frame=row['frame'], observations=list(histories[track_id])))
    queries = defaultdict(list)
    for event in events:
        for observation in event['observations']:
            queries[observation['source_frame']].append(observation)
    capture = cv2.VideoCapture(args.video)
    engine = DensityHeadEngine(args.density_model)
    try:
        for frame_number, observations in sorted(queries.items()):
            capture.set(cv2.CAP_PROP_POS_FRAMES, frame_number)
            ok, frame = capture.read()
            if not ok:
                raise ValueError(f'Cannot read frame {frame_number}')
            density = engine.estimate_density(frame)
            height, width = density.shape
            for observation in observations:
                x1, y1, x2, y2 = observation['bbox']
                left, top = max(0, min(width, int(np.floor(x1)))), max(0, min(height, int(np.floor(y1))))
                right, bottom = max(0, min(width, int(np.ceil(x2)))), max(0, min(height, int(np.ceil(y2))))
                observation['head_mass'] = float(np.maximum(density[top:bottom, left:right], 0).sum()) / config.density.person_density_mass
    finally:
        capture.release()
    for event in events:
        masses = [o['head_mass'] for o in event['observations']]
        event.update(current_mass=masses[-1], max_mass=max(masses), mean_mass=float(np.mean(masses)),
                     supported_observations=sum(m >= config.density.validator_min_head_mass for m in masses))
    args.output.write_text(json.dumps(dict(cache=str(args.cache), video=args.video,
                                           density_model=args.density_model, history_frames=args.history_frames,
                                           density_frames_evaluated=len(queries), events=events,
                                           limitation=__doc__.strip()), indent=2))
    for event in events:
        print(f"{event['mode']} frame {event['source_frame']}: current={event['current_mass']:.3f}, "
              f"max={event['max_mass']:.3f}, supported={event['supported_observations']}")


if __name__ == '__main__':
    main()
