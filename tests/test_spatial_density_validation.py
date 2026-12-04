import csv
from dataclasses import replace

import cv2
import numpy as np
import pytest

from bus_counter.cache import DetectionCacheWriter
from bus_counter.config import DensityConfig, GeometryConfig, PipelineConfig
from bus_counter.fusion import DynamicFusionEngine
from bus_counter.pipeline import PassengerCountingPipeline
from bus_counter.schemas import CountDelta, DensityFlowResult, Detection, Track
from bus_counter.telemetry import StdoutPublisher


def test_spatial_density_keeps_close_people_and_both_directions_but_rejects_part_and_prediction():
    config=DensityConfig(validator_enabled=True,validator_mode='spatial')
    engine=DynamicFusionEngine(config,GeometryConfig(interior_side='left',zone_angle=30))
    density=np.zeros((80,80),dtype=np.float32)
    density[6,6]=density[6,16]=density[6,42]=.8
    tracks=[Track(1,(2,2,12,12),.9),Track(2,(12,2,22,12),.9),
            Track(3,(24,2,34,12),.9),Track(4,(36,2,46,12),.9),
            Track(5,(2,2,12,12),.9,lost_frames=1)]
    output=engine.update(CountDelta(4,1),DensityFlowResult(0,0,999,False),
                         events=[(1,'entered'),(2,'entered'),(3,'entered'),(4,'exited'),(5,'entered')],
                         tracks=tracks,heatmap=density)
    assert output.delta==CountDelta(2,1)
    assert output.accepted_event_ids==(1,2,4)
    assert output.event_head_masses[3]==output.event_head_masses[5]==0


def test_spatial_density_requires_actual_model_and_consistent_events():
    engine=DynamicFusionEngine(DensityConfig(validator_enabled=True,validator_mode='spatial'),GeometryConfig())
    flow=DensityFlowResult(0,0,0,False)
    with pytest.raises(ValueError,match='available density model'):
        engine.update(CountDelta(),flow,density_available=False)
    with pytest.raises(ValueError,match='do not match'):
        engine.update(CountDelta(1,0),flow,events=[],tracks=[],heatmap=np.zeros((20,20)))


@pytest.mark.parametrize('mode', ['spatial', 'temporal'])
def test_spatial_pipeline_csv_contains_accepted_events_and_separate_rejections(tmp_path,monkeypatch,mode):
    centers=[90,85,80,75,65,55,45,35,25,15,10,10]
    class Density:
        def __init__(self,path): self.index=0
        def estimate_density(self,frame):
            density=np.zeros(frame.shape[:2],dtype=np.float32)
            if mode == 'spatial' or self.index < 7:
                density[centers[self.index],30]=1
            self.index+=1
            return density
    monkeypatch.setattr('bus_counter.pipeline.DensityHeadEngine',Density)
    video=tmp_path/'crossings.avi'
    writer=cv2.VideoWriter(str(video),cv2.VideoWriter_fourcc(*'MJPG'),25,(120,120))
    assert writer.isOpened()
    cache=tmp_path/'cache.jsonl'
    detections=DetectionCacheWriter(cache)
    frame=np.zeros((120,120,3),dtype=np.uint8)
    for number,cy in enumerate(centers):
        writer.write(frame)
        detections.write(number,frame,[Detection((15,cy-15,45,cy+15),.9),
                                       Detection((65,cy-15,95,cy+15),.9)])
    writer.release();detections.close()
    config=PipelineConfig(geometry=GeometryConfig(frame_width=120,frame_height=120,
                                                  zone_x1=10,zone_x2=110,zone_y1=20,zone_y2=50,
                                                  interior_side='above'),
                          density=DensityConfig(validator_enabled=True,validator_mode=mode))
    events=tmp_path/'events.csv'
    pipeline=PassengerCountingPipeline(config,StdoutPublisher(),replay_detections_path=cache,
                                       density_model_path='test_density.pt')
    stats=pipeline.run(str(video),realtime=False,events_csv=events)
    assert stats.entered==1 and stats.exited==0
    with events.open() as handle:accepted=list(csv.DictReader(handle))
    with events.with_suffix('.rejected.csv').open() as handle:rejected=list(csv.DictReader(handle))
    assert len(accepted)==len(rejected)==1
    assert accepted[0]['entered_total']=='1'
    assert float(rejected[0]['head_mass'])==0
    if mode == 'temporal':
        assert float(accepted[0]['head_mass']) == 0
        assert int(accepted[0]['supported_observations']) >= 2
