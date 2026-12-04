import numpy as np
import pytest

from bus_counter.config import DensityConfig, GeometryConfig
from bus_counter.fusion import DynamicFusionEngine
from bus_counter.schemas import CountDelta, DensityFlowResult, Track


def engine():
    return DynamicFusionEngine(DensityConfig(validator_enabled=True, validator_mode='temporal',
                                             validator_history_frames=4), GeometryConfig())


def update(subject, step, *, mass=0, event=False, tracks=None):
    tracks = [Track(1, (0, 0, 10, 10), .9, age=step + 1)] if tracks is None else tracks
    density = np.zeros((40, 40), dtype=np.float32)
    density[5, 5] = mass
    return subject.update(CountDelta(int(event), 0), DensityFlowResult(0, 0, 0, False),
                          events=[(1, 'entered')] if event else [], tracks=tracks,
                          heatmap=density, frame_index=step)


def test_temporal_rescues_weak_crossing_using_repeated_same_track_observations():
    subject = engine()
    update(subject, 0, mass=.8)
    update(subject, 1, mass=.8)
    result = update(subject, 2, event=True)
    assert result.delta == CountDelta(1, 0)
    assert result.event_head_masses[1] == 0  # Current mass is not replaced by historical peak.
    assert result.event_supported_observations[1] == 2


def test_single_old_spike_and_expired_support_cannot_accept_crossings():
    subject = engine()
    update(subject, 0, mass=1)
    assert update(subject, 1, event=True).delta == CountDelta()
    update(subject, 2, mass=1)
    for step in range(3, 7):
        result = update(subject, step, event=True)
    assert result.delta == CountDelta()


@pytest.mark.parametrize('disruption', ['missing', 'predicted', 'reuse', 'jump', 'skip', 'reset', 'geometry'])
def test_temporal_history_does_not_survive_discontinuity(disruption):
    subject = engine()
    update(subject, 0, mass=1)
    update(subject, 1, mass=1)
    if disruption == 'reset':
        subject.reset()
    elif disruption == 'geometry':
        subject._validator.geometry.zone_angle = 15
    elif disruption == 'skip':
        assert update(subject, 5, event=True).delta == CountDelta()
        return
    else:
        track = Track(1, (0, 0, 10, 10), .9, age=3)
        if disruption == 'predicted':
            track.lost_frames = 1
        elif disruption == 'reuse':
            track.age = 0
        elif disruption == 'jump':
            track.bbox = (25, 25, 35, 35)
        result = update(subject, 2, event=True, tracks=[] if disruption == 'missing' else [track])
        assert result.delta == CountDelta()
    assert update(subject, 3, event=True).delta == CountDelta()


def test_temporal_keeps_opposite_directions_separate_without_borrowing_neighbor_support():
    subject = engine()
    for step in range(3):
        tracks = [Track(i, ((i - 1) * 10, 0, i * 10, 10), .9, age=step + 1) for i in (1, 2, 3)]
        density = np.zeros((40, 40), dtype=np.float32)
        if step < 2:
            density[5, 5] = density[5, 15] = 1
        events = [(1, 'entered'), (2, 'exited'), (3, 'entered')] if step == 2 else []
        result = subject.update(CountDelta(2, 1) if events else CountDelta(),
                                DensityFlowResult(0, 0, 100, False), events=events,
                                tracks=tracks, heatmap=density, frame_index=step)
    assert result.delta == CountDelta(1, 1)
    assert result.accepted_event_ids == (1, 2)
    assert result.event_supported_observations[3] == 0


def test_temporal_requires_density_and_valid_history_settings():
    with pytest.raises(ValueError):
        DensityConfig(validator_history_frames=1, validator_min_observations=2)
    with pytest.raises(ValueError, match='available density model'):
        engine().update(CountDelta(), DensityFlowResult(0, 0, 0, False), density_available=False)


@pytest.mark.parametrize('gap, reused, accepted', [(1, False, True), (2, False, False), (1, True, False)])
def test_optional_single_frame_occlusion_requires_continuous_age_and_observed_event(gap, reused, accepted):
    subject = DynamicFusionEngine(DensityConfig(validator_enabled=True, validator_mode='temporal',
                                                validator_max_gap_frames=1), GeometryConfig())
    update(subject, 0, mass=1)
    update(subject, 1, mass=1)
    for step in range(2, 2 + gap):
        predicted = Track(1, (0, 0, 10, 10), .9, age=step + 1, lost_frames=step - 1)
        assert update(subject, step, event=True, tracks=[predicted]).delta == CountDelta()
    step = 2 + gap
    observed = Track(1, (0, 0, 10, 10), .9, age=0 if reused else step + 1)
    assert update(subject, step, event=True, tracks=[observed]).delta == CountDelta(int(accepted), 0)
