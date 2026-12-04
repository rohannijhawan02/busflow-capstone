import cv2
import numpy as np

from bus_counter.cache import DetectionCacheWriter
from bus_counter.config import GeometryConfig, PipelineConfig
from bus_counter.pipeline import PassengerCountingPipeline
from bus_counter.schemas import Detection
from bus_counter.telemetry import StdoutPublisher


def test_locked_review_ignores_geometry_and_reset_keys_and_finalizes_before_hold(tmp_path, monkeypatch):
    centers = [90, 85, 80, 75, 65, 55, 45, 35, 25, 15, 10, 10]
    video = tmp_path / 'source.avi'
    output = tmp_path / 'review.mp4'
    writer = cv2.VideoWriter(str(video), cv2.VideoWriter_fourcc(*'MJPG'), 25, (120, 120))
    cache = DetectionCacheWriter(tmp_path / 'cache.jsonl')
    frame = np.zeros((120, 120, 3), dtype=np.uint8)
    for number, cy in enumerate(centers):
        writer.write(frame)
        cache.write(number, frame, [Detection((15, cy - 15, 45, cy + 15), .9)])
    writer.release()
    cache.close()
    callback = []
    monkeypatch.setattr(cv2, 'namedWindow', lambda *args: None)
    monkeypatch.setattr(cv2, 'setMouseCallback', lambda name, fn: callback.append(fn))
    monkeypatch.setattr(cv2, 'imshow', lambda *args: None)
    monkeypatch.setattr(cv2, 'getWindowProperty', lambda *args: 1)
    monkeypatch.setattr(cv2, 'destroyWindow', lambda *args: None)
    keys = iter([ord('f'), 2490368, ord(' '), ord(' ')] + [-1] * 8 + [ord('r')])

    def wait_key(delay):
        callback[0](cv2.EVENT_LBUTTONDOWN, 0, 0, None, None)
        callback[0](cv2.EVENT_LBUTTONUP, 10, 10, None, None)
        try:
            return next(keys)
        except StopIteration:
            # The MP4 must already be readable while the final frame is held.
            recorded = cv2.VideoCapture(str(output))
            try:
                assert recorded.isOpened()
                assert recorded.get(cv2.CAP_PROP_FRAME_COUNT) == len(centers)
            finally:
                recorded.release()
            return 27

    monkeypatch.setattr(cv2, 'waitKeyEx', wait_key)
    config = PipelineConfig(geometry=GeometryConfig(frame_width=120, frame_height=120,
                                                    zone_x1=10, zone_x2=110,
                                                    zone_y1=20, zone_y2=50, interior_side='above'))
    pipeline = PassengerCountingPipeline(config, StdoutPublisher(), replay_detections_path=tmp_path / 'cache.jsonl')
    stats = pipeline.run(str(video), show=True, realtime=False, lock_counting=True,
                         hold_at_end=True, output_video=output)
    assert stats.frames == len(centers)
    assert stats.entered == 1 and stats.exited == 0
    assert config.geometry.zone_box == (10, 20, 110, 50)
    assert config.geometry.interior_side == 'above'
    assert stats.processing_seconds > 0
