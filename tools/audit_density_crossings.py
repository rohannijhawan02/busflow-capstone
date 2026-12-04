"""Verify cached crossings using actual RGB density inference at event frames.

This faster offline check uses the runtime's stateless spatial validator.
It replays all detections and counts with forward, empty and reversed controls;
it evaluates density only at candidate crossing frames. It does not measure
continuous optical flow, refresh detector predictions or establish ground truth.
"""
from __future__ import annotations

import argparse
import json
import sys
import time
from pathlib import Path

import cv2
import torch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from bus_counter.config import load_config
from bus_counter.density import DensityTrackValidator
from bus_counter.models import DensityHeadEngine
from bus_counter.schemas import CountDelta, Track
from tools.audit_detection_cache import audit


def audit_density_crossings(cache_path, config_path, video_path, model_path):
    start = time.perf_counter()
    result = audit(Path(cache_path), Path(config_path))
    config = load_config(config_path)
    if not config.density.validator_enabled or config.density.validator_mode != 'spatial':
        raise ValueError('This audit requires an enabled spatial density validator')
    validator = DensityTrackValidator(config.density, config.geometry)
    engine = DensityHeadEngine(model_path)
    capture = cv2.VideoCapture(str(video_path))
    if not capture.isOpened():
        raise ValueError(f'Cannot open video: {video_path}')
    maps = {}
    try:
        for control in result['controls']:
            control['raw_entered'] = control['entered']
            control['raw_exited'] = control['exited']
            accepted = []
            rejected = []
            for event in control['events']:
                frame_number = event['source_frame']
                if frame_number not in maps:
                    capture.set(cv2.CAP_PROP_POS_FRAMES, frame_number)
                    ok, frame = capture.read()
                    if not ok:
                        raise ValueError(f'Cannot decode candidate crossing frame {frame_number}')
                    maps[frame_number] = engine.estimate_density(frame)
                track = Track(event['track_id'], tuple(event['bbox']), event['score'],
                              lost_frames=0 if event['observed'] else 1)
                delta = CountDelta(entered=int(event['direction'] == 'entered'),
                                   exited=int(event['direction'] == 'exited'))
                _, ids, masses = validator.validate_spatial(
                    delta, [(track.track_id, event['direction'])], [track], maps[frame_number])
                event = {**event, 'head_mass': masses.get(track.track_id, 0.0)}
                (accepted if track.track_id in ids else rejected).append(event)
            control['events'] = accepted
            control['rejected_events'] = rejected
            control['entered'] = sum(e['direction'] == 'entered' for e in accepted)
            control['exited'] = sum(e['direction'] == 'exited' for e in accepted)
    finally:
        capture.release()
    result.update(video=str(Path(video_path).resolve()), density_model=str(Path(model_path).resolve()),
                  density_frames_evaluated=len(maps), elapsed_seconds=time.perf_counter() - start,
                  min_head_mass=config.density.validator_min_head_mass,
                  limitation=__doc__.strip())
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--cache', required=True)
    parser.add_argument('--config', required=True)
    parser.add_argument('--video', required=True)
    parser.add_argument('--density-model', required=True)
    parser.add_argument('--output', required=True, type=Path)
    args = parser.parse_args()
    torch.set_num_threads(4)
    result = audit_density_crossings(args.cache, args.config, args.video, args.density_model)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(result, indent=2), encoding='utf-8')
    for control in result['controls']:
        print(f"{control['mode']}: accepted IN={control['entered']} OUT={control['exited']}; "
              f"rejected={len(control['rejected_events'])}")
    print(f"Density inference on {result['density_frames_evaluated']} event frames; "
          f"{result['elapsed_seconds']:.1f}s elapsed")


if __name__ == '__main__':
    main()
