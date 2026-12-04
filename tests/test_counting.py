from bus_counter.config import GeometryConfig
from bus_counter.counting import SpatialStateMachine
from bus_counter.schemas import Track


def track(tid: int, x: float, y: float, lost: int = 0) -> Track:
    return Track(track_id=tid, bbox=(x - 10, y - 10, x + 10, y + 10),
                 score=0.9, lost_frames=lost)


def counter(side="above") -> SpatialStateMachine:
    return SpatialStateMachine(GeometryConfig(
        zone_x1=0, zone_y1=40, zone_x2=200, zone_y2=60,
        interior_side=side,
    ))


def test_complete_crossing_only():
    machine = counter()
    for y in (90, 75, 55, 45, 75, 90):
        assert machine.update([track(1, 50, y)]).net_delta == 0
    for y in (55, 45, 20):
        assert machine.update([track(1, 50, y)]).net_delta == 0
    assert machine.update([track(1, 50, 15)]).entered == 1
    assert machine.last_events == [(1, "entered")]


def test_two_nearby_people_each_count():
    machine = counter()
    totals = []
    for y in (90, 70, 50, 30, 20, 15):
        totals.append(machine.update([track(1, 50, y), track(2, 85, y)]))
    assert sum(d.entered for d in totals) == 2


def test_no_unknown_origin_or_predicted_crossing():
    machine = counter()
    for y in (50, 30, 20, 10):
        assert machine.update([track(1, 50, y)]).net_delta == 0
    machine = counter()
    machine.update([track(1, 50, 90)])
    machine.update([track(1, 50, 50)])
    assert machine.update([track(1, 50, 20, lost=1)]).net_delta == 0
    assert machine.update([track(1, 50, 15, lost=1)]).net_delta == 0


def test_long_track_born_near_exterior_edge_can_be_recovered_explicitly():
    geometry = GeometryConfig(zone_x1=0, zone_y1=40, zone_x2=200, zone_y2=60,
                              interior_side="above", allow_inferred_origin=True)
    machine = SpatialStateMachine(geometry)
    deltas = [machine.update([track(1, 50, y)]) for y in (57, 52, 45, 30, 20, 15)]
    assert sum(d.entered for d in deltas) == 1
    assert machine.last_event_kinds == {}


def test_short_or_mid_zone_birth_stays_uncounted():
    geometry = GeometryConfig(zone_x1=0, zone_y1=40, zone_x2=200, zone_y2=60,
                              interior_side="above", allow_inferred_origin=True)
    for initial in (50, 44):
        machine = SpatialStateMachine(geometry)
        deltas = [machine.update([track(1, 50, y)]) for y in (initial, 40, 30, 20, 15)]
        assert sum(d.entered for d in deltas) == 0


def test_reverse_direction_and_repeated_trip():
    machine = counter()
    deltas = [machine.update([track(1, 50, y)]) for y in
              (90, 70, 50, 20, 15, 50, 80, 90)]
    assert sum(d.entered for d in deltas) == 1
    assert sum(d.exited for d in deltas) == 1


def test_lateral_motion_does_not_count():
    machine = counter()
    for y in (90, 50, 20, 15):
        assert machine.update([track(1, 500, y)]).net_delta == 0


def test_horizontal_gate():
    machine = SpatialStateMachine(GeometryConfig(
        zone_x1=100, zone_y1=50, zone_x2=200, zone_y2=250,
        interior_side="right",
    ))
    deltas = [machine.update([track(1, x, 150)]) for x in (30, 80, 150, 230, 250)]
    assert sum(d.entered for d in deltas) == 1


def test_rotated_gate():
    machine = SpatialStateMachine(GeometryConfig(
        zone_x1=150, zone_y1=180, zone_x2=250, zone_y2=220,
        zone_angle=90, interior_side="above",
    ))
    deltas = [machine.update([track(1, x, 200)]) for x in (70, 100, 200, 300, 320)]
    assert sum(d.entered for d in deltas) == 1


def test_geometry_change_resets_pending_crossing():
    machine = counter()
    machine.update([track(1, 50, 90)])
    machine.update([track(1, 50, 50)])
    machine.set_zone(0, 40, 200, 60)
    assert machine.update([track(1, 50, 20)]).net_delta == 0
