import numpy as np
import pytest

from bus_counter.cache import DetectionCacheReader, DetectionCacheWriter
from bus_counter.schemas import Detection


def test_detection_cache_replays_aligned_frame(tmp_path):
    frame = np.zeros((40, 60, 3), dtype=np.uint8)
    path = tmp_path / "detections.jsonl"
    writer = DetectionCacheWriter(path)
    writer.write(17, frame, [Detection((1, 2, 20, 30), 0.8)])
    writer.close()
    reader = DetectionCacheReader(path)
    reader.expected_frame = 17
    output = reader.infer(frame)
    assert output.detections[0].bbox == (1, 2, 20, 30)
    assert not output.density_available
    reader.close()
    reader = DetectionCacheReader(path)
    reader.expected_frame = 18
    with pytest.raises(ValueError, match="does not match"):
        reader.infer(frame)
    reader.close()


def test_replay_can_raise_confidence_without_reintroducing_weak_boxes(tmp_path):
    frame=np.zeros((40,60,3),dtype=np.uint8)
    path=tmp_path/'detections.jsonl'
    writer=DetectionCacheWriter(path)
    writer.write(0,frame,[Detection((1,2,20,30),.28),Detection((30,2,50,30),.8)])
    writer.close()
    reader=DetectionCacheReader(path,min_confidence=.3)
    try:
        output=reader.infer(frame)
        assert [d.score for d in output.detections]==[.8]
    finally:
        reader.close()


@pytest.mark.parametrize('cached_frame',[0,17])
def test_pipeline_replay_runs_explicit_density_and_preserves_alignment(tmp_path,monkeypatch,cached_frame):
    import cv2
    from bus_counter.config import PipelineConfig
    from bus_counter.pipeline import PassengerCountingPipeline
    from bus_counter.telemetry import StdoutPublisher
    calls=[]
    class FakeDensity:
        def __init__(self,path):
            assert path=='chosen_density.pt'
        def estimate_density(self,frame):
            calls.append(frame.shape)
            return np.full(frame.shape[:2],2/frame.shape[0]/frame.shape[1],dtype=np.float32)
    monkeypatch.setattr('bus_counter.pipeline.DensityHeadEngine',FakeDensity)
    frame=np.zeros((40,60,3),dtype=np.uint8)
    video=tmp_path/'empty.avi'
    writer=cv2.VideoWriter(str(video),cv2.VideoWriter_fourcc(*'MJPG'),25,(60,40))
    assert writer.isOpened()
    writer.write(frame)
    writer.release()
    cache=tmp_path/'cache.jsonl'
    writer=DetectionCacheWriter(cache)
    writer.write(cached_frame,frame,[])
    writer.close()
    pipeline=PassengerCountingPipeline(PipelineConfig(),StdoutPublisher(),
                                       replay_detections_path=cache,density_model_path='chosen_density.pt')
    if cached_frame:
        with pytest.raises(ValueError,match='does not match'):
            pipeline.run(str(video),realtime=False)
        assert calls==[]
    else:
        result=pipeline.run(str(video),realtime=False)
        assert result.entered==result.exited==0
        assert calls==[(40,60,3)]
        assert pipeline._last_density_heatmap.sum()==pytest.approx(2)
    assert pipeline.detection_cache._file.closed
