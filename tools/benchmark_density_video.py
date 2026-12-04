"""Measure continuous density flux on an entire clip, independently of YOLO counts."""
from __future__ import annotations

import argparse
import csv
import json
import sys
import time
from pathlib import Path

import cv2
import torch

sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from bus_counter.config import load_config
from bus_counter.density import DensityFlowEstimator
from bus_counter.models import DensityHeadEngine


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--source',required=True)
    parser.add_argument('--model',required=True)
    parser.add_argument('--config',required=True)
    parser.add_argument('--output',required=True)
    parser.add_argument('--expected-entered',type=int)
    parser.add_argument('--expected-exited',type=int)
    args=parser.parse_args()
    torch.set_num_threads(4)
    config=load_config(args.config)
    model=DensityHeadEngine(args.model)
    estimator=DensityFlowEstimator(config.geometry,config.density)
    cap=cv2.VideoCapture(args.source)
    if not cap.isOpened():
        raise RuntimeError(f'Cannot open {args.source}')
    fps=cap.get(cv2.CAP_PROP_FPS) or 25
    output=Path(args.output)
    frames=0;started=time.monotonic();flow=None
    with output.with_suffix('.csv').open('w',newline='') as handle:
        writer=csv.writer(handle)
        writer.writerow(['frame','seconds','visible_heads','heads_in_zone','inward_pixels',
                         'influx','outflux','entered_estimate','exited_estimate'])
        while True:
            ok,frame=cap.read()
            if not ok:
                break
            heatmap=model.estimate_density(frame)
            flow=estimator.update(heatmap,frame)
            writer.writerow([frames,frames/fps,flow.visible_people,flow.estimated_people,
                             flow.inward_flow_pixels,flow.density_inflow,flow.density_outflow,
                             flow.density_entered_estimate,flow.density_exited_estimate])
            frames+=1
            if frames%250==0:
                print(f'{frames} frames: density IN={flow.density_entered_estimate:.2f}, OUT={flow.density_exited_estimate:.2f}',flush=True)
    cap.release()
    if flow is None:
        raise ValueError('Video has no decoded frames')
    result=dict(source=args.source,model=args.model,config=args.config,frames=frames,
                density_entered_estimate=flow.density_entered_estimate,
                density_exited_estimate=flow.density_exited_estimate,
                expected_entered=args.expected_entered,expected_exited=args.expected_exited,
                seconds=time.monotonic()-started,
                limitation='Continuous RGB-flow/density integral, not confirmed individual crossing events. Reference totals are evaluation-only and never supplied to the estimator.')
    if args.expected_entered is not None:
        result['entered_absolute_error']=abs(flow.density_entered_estimate-args.expected_entered)
    if args.expected_exited is not None:
        result['exited_absolute_error']=abs(flow.density_exited_estimate-args.expected_exited)
    output.write_text(json.dumps(result,indent=2))
    print(json.dumps(result,indent=2))


if __name__=='__main__':
    main()
