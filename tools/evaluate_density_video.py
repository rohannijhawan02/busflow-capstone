"""Evaluate visible head count and spatial density on fully annotated video frames.

These labels describe visible heads, not net onboard occupancy. A video used
to train a detector can still be a density-model check, but is not an unseen
system benchmark. Report each model's training provenance separately.
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

import cv2
import numpy as np
import torch

sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from bus_counter.models import DensityHeadEngine
from bus_counter.density_training import make_density_map


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--model',required=True)
    parser.add_argument('--annotations',default='data/door_corrections.json')
    parser.add_argument('--output',required=True)
    args=parser.parse_args()
    torch.set_num_threads(4)
    annotations=json.loads(Path(args.annotations).read_text())
    model=DensityHeadEngine(args.model)
    from bus_counter.density_training import load_density_checkpoint,prepare_density_image,density_content_bounds
    _,checkpoint=load_density_checkpoint(args.model)
    sigma=float(checkpoint.get('sigma',6.0))
    cap=cv2.VideoCapture(annotations['video'])
    results=[];tiles=[]
    for item in annotations['full_frames']:
        cap.set(cv2.CAP_PROP_POS_FRAMES,item['frame'])
        ok,frame=cap.read()
        if not ok:
            raise RuntimeError(f"Cannot read frame {item['frame']}")
        density=model.estimate_density(frame)
        h,w=density.shape
        size=model.input_size
        centers=[((b[0]+b[2])*.5,(b[1]+b[3])*.5) for b in item['boxes']]
        _,points,content_box=prepare_density_image(
            cv2.cvtColor(frame,cv2.COLOR_BGR2RGB),centers,(size,size),model.resize_mode)
        target=make_density_map(size,size,points,sigma=sigma,valid_box=content_box)
        x1,y1,x2,y2=density_content_bounds((size,size),(target.shape[1],target.shape[0]),content_box)
        target=target[y1:y2,x1:x2]
        pred=cv2.resize(density,(target.shape[1],target.shape[0]),interpolation=cv2.INTER_AREA)
        pred*=float(density.sum())/max(float(pred.sum()),1e-12)
        uniform=np.full_like(target,float(density.sum())/target.size)
        results.append(dict(frame=item['frame'],actual=len(centers),predicted=float(density.sum()),
                            spatial_l1=float(np.abs(pred-target).sum()),
                            uniform_same_count_spatial_l1=float(np.abs(uniform-target).sum())))
        normalized=(density/max(float(density.max()),1e-9)*255).astype(np.uint8)
        view=cv2.addWeighted(frame,.55,cv2.applyColorMap(normalized,cv2.COLORMAP_JET),.45,0)
        for box in item['boxes']:
            x1,y1,x2,y2=map(int,box);cv2.rectangle(view,(x1,y1),(x2,y2),(255,255,255),3)
        view=cv2.resize(view,(480,270))
        cv2.putText(view,f"{item['frame']}: actual {len(centers)} / estimate {density.sum():.2f}",
                    (10,24),cv2.FONT_HERSHEY_SIMPLEX,.5,(255,255,255),1)
        tiles.append(view)
    cap.release()
    errors=np.array([r['predicted']-r['actual'] for r in results])
    summary=dict(model=args.model,video=annotations['video'],annotations=args.annotations,
                 checkpoint_epoch=checkpoint.get('epoch'),architecture=checkpoint.get('architecture','small_cnn'),
                 resize_mode=model.resize_mode,input_size=model.input_size,
                 annotation_scope=annotations.get('scope'),
                 annotation_used_for_training=annotations.get('used_for_training'),frames=len(results),
                 count_mae=float(np.abs(errors).mean()),count_rmse=float(np.sqrt((errors**2).mean())),
                 bias=float(errors.mean()),spatial_l1=float(np.mean([r['spatial_l1'] for r in results])),
                 uniform_same_count_spatial_l1=float(np.mean([r['uniform_same_count_spatial_l1'] for r in results])),
                 limitation='Manually annotated visible-head frames, not a directional crossing benchmark')
    output=Path(args.output)
    output.write_text(json.dumps(dict(summary=summary,frames=results),indent=2))
    while len(tiles)%2:
        tiles.append(np.zeros_like(tiles[0]))
    cv2.imwrite(str(output.with_suffix('.jpg')),np.vstack([np.hstack(tiles[i:i+2]) for i in range(0,len(tiles),2)]))
    print(json.dumps(summary,indent=2))


if __name__=='__main__':
    main()
