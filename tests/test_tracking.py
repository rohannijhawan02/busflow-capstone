from bus_counter.config import TrackingConfig
from bus_counter.schemas import Detection
from bus_counter.tracking import LightweightByteTracker


def test_nearby_heads_keep_separate_ids():
    tracker = LightweightByteTracker(TrackingConfig(min_hits=1))
    detections = [
        Detection((10, 10, 40, 40), 0.9),
        Detection((45, 10, 75, 40), 0.9),
    ]
    first = tracker.update(detections)
    second = tracker.update([
        Detection((12, 12, 42, 42), 0.9),
        Detection((47, 12, 77, 42), 0.9),
    ])
    assert len(first) == len(second) == 2
    assert {t.track_id for t in first} == {t.track_id for t in second}
