"""Full-frame RGB density with cached detections, forward/reverse/empty controls.

Reverse playback is a synthetic control, not an actual alighting benchmark.
This uses the runtime fusion validator but does not compute optical flow.
"""
from __future__ import annotations

import argparse
import json
import sys
import time
from pathlib import Path

import cv2
import numpy as np
import torch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from bus_counter.config import load_config
from bus_counter.counting import SpatialStateMachine
from bus_counter.fusion import DynamicFusionEngine
from bus_counter.models import DensityHeadEngine
from bus_counter.schemas import Detection, DensityFlowResult
from bus_counter.tracking import LightweightByteTracker


def decoded_frames(capture, count, reverse=False, block_size=32):
    """Decode small contiguous blocks so reverse controls avoid one seek per frame."""
    if not reverse:
        for source in range(count):
            ok, frame = capture.read()
            if not ok:
                raise ValueError(f'Cannot decode source frame {source}')
            yield source, frame
        return
    for end in range(count, 0, -block_size):
        start = max(0, end - block_size)
        capture.set(cv2.CAP_PROP_POS_FRAMES, start)
        block = []
        for source in range(start, end):
            ok, frame = capture.read()
            if not ok:
                raise ValueError(f'Cannot decode source frame {source}')
            block.append((source, frame))
        yield from reversed(block)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--cache', type=Path, action='append', required=True)
    parser.add_argument('--config', required=True)
    parser.add_argument('--video', required=True)
    parser.add_argument('--density-model', required=True)
    parser.add_argument('--output', type=Path, required=True)
    parser.add_argument('--event-windows', action='store_true',
                        help='Infer density only within the bounded history before events; still decode all RGB frames')
    args = parser.parse_args()
    torch.set_num_threads(4)
    rows = [[json.loads(line) for line in path.read_text().splitlines() if line.strip()]
            for path in args.cache]
    count = len(rows[0])
    if not count or any(len(records) != count for records in rows):
        raise ValueError('Caches must cover the same nonempty frame sequence')
    for records in rows:
        if any(row['frame'] != index for index, row in enumerate(records)):
            raise ValueError('Full contiguous caches starting at frame zero are required')
    density_engine = DensityHeadEngine(args.density_model)
    controls = []
    density_frames = 0
    started = time.perf_counter()
    for mode in ('forward', 'reverse'):
        selected_steps = set(range(count))
        if args.event_windows:
            selected_steps = set()
            for records in rows:
                planned_config = load_config(args.config)
                planned_tracker = LightweightByteTracker(planned_config.tracking)
                planned_counter = SpatialStateMachine(planned_config.geometry)
                for step, row in enumerate(records if mode == 'forward' else reversed(records)):
                    detections = [Detection(tuple(d['bbox']), d['score']) for d in row['detections']
                                  if d['score'] >= planned_config.model.confidence_threshold]
                    planned_counter.update(planned_tracker.update(detections))
                    if planned_counter.last_events:
                        selected_steps.update(range(max(0, step - planned_config.density.validator_history_frames + 1), step + 1))
        states = []
        for index in range(len(rows) + 1):
            config = load_config(args.config)
            if not config.density.validator_enabled or config.density.validator_mode != 'temporal':
                raise ValueError('An enabled temporal density profile is required')
            states.append((config, LightweightByteTracker(config.tracking),
                           SpatialStateMachine(config.geometry), DynamicFusionEngine(config.density, config.geometry),
                           dict(mode=mode if index < len(rows) else mode + '_empty',
                                cache=str(args.cache[index]) if index < len(rows) else None,
                                entered=0, exited=0, events=[], rejected_events=[])))
        capture = cv2.VideoCapture(args.video)
        if not capture.isOpened():
            raise ValueError(f'Cannot open {args.video}')
        try:
            for step, (source, frame) in enumerate(decoded_frames(capture, count, reverse=mode == 'reverse')):
                if step in selected_steps:
                    density = density_engine.estimate_density(frame)
                    density_frames += 1
                else:
                    # Evidence older than the window cannot affect an event.
                    # Still advance the runtime validator to preserve expiry,
                    # identity discontinuities and geometry/shape checks.
                    density = np.zeros(frame.shape[:2], dtype=np.float32)
                for index, (config, tracker, counter, fusion, result) in enumerate(states):
                    row = rows[min(index, len(rows) - 1)][source]
                    if frame.shape[:2] != (row['height'], row['width']):
                        raise ValueError('Cache and RGB dimensions differ')
                    detections = ([] if index == len(rows) else
                                  [Detection(tuple(d['bbox']), d['score']) for d in row['detections']
                                   if d['score'] >= config.model.confidence_threshold])
                    tracks = tracker.update(detections)
                    delta = counter.update(tracks)
                    if counter.last_events and step not in selected_steps:
                        raise AssertionError('Event differs from the density-window plan')
                    output = fusion.update(delta, DensityFlowResult(0, 0, 0, False), events=counter.last_events,
                                           tracks=tracks, heatmap=density, frame_index=step)
                    result['entered'] += output.delta.entered
                    result['exited'] += output.delta.exited
                    for track_id, direction in counter.last_events:
                        track = next(t for t in tracks if t.track_id == track_id)
                        event = dict(source_frame=source, track_id=track_id, direction=direction,
                                     bbox=track.bbox, head_mass=output.event_head_masses[track_id],
                                     supported_observations=output.event_supported_observations[track_id])
                        key = 'events' if track_id in output.accepted_event_ids else 'rejected_events'
                        result[key].append(event)
                if (step + 1) % 250 == 0:
                    print(f'{mode}: {step + 1}/{count}', flush=True)
            if mode == 'forward' and capture.read()[0]:
                raise ValueError('Video continues beyond cache')
        finally:
            capture.release()
        controls.extend(state[-1] for state in states)
        for state in states:
            result = state[-1]
            print(f"{result['mode']} {result['cache']}: IN={result['entered']} OUT={result['exited']} "
                  f"rejected={len(result['rejected_events'])}", flush=True)
    args.output.write_text(json.dumps(dict(controls=controls, frames=count, density_frames=density_frames,
                                           event_windows_only=args.event_windows,
                                           video=args.video, density_model=args.density_model, config=args.config,
                                           seconds=time.perf_counter() - started, limitation=__doc__), indent=2))


if __name__ == '__main__':
    main()
