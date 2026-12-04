from __future__ import annotations

import math
from dataclasses import dataclass

from bus_counter.config import GeometryConfig
from bus_counter.schemas import CountDelta, Track


@dataclass
class _TrackCountState:
    origin: int = 0
    origin_point: tuple[float, float] | None = None
    spawn_point: tuple[float, float] | None = None
    spawn_hint: int = 0
    observations: int = 0
    saw_zone: bool = False
    candidate: int = 0
    candidate_frames: int = 0
    last_seen: int = 0


class SpatialStateMachine:
    """Count a track after it is observed on both sides of the door."""

    def __init__(self, geometry: GeometryConfig):
        self.geometry = geometry
        self._set_zone_from_geometry(geometry)
        self._states: dict[int, _TrackCountState] = {}
        self._frame_count = 0
        self.last_events: list[tuple[int, str]] = []
        self.last_event_kinds: dict[int, str] = {}

    def _set_zone_from_geometry(self, geometry: GeometryConfig) -> None:
        self._x_min, self._y_min, self._x_max, self._y_max = map(float, geometry.zone_box)
        self._zone_angle = float(geometry.zone_angle)

    @property
    def zone_box(self) -> tuple[float, float, float, float]:
        return self._x_min, self._y_min, self._x_max, self._y_max

    @property
    def zone_angle(self) -> float:
        return self._zone_angle

    @property
    def crossing_y(self) -> float:
        return (self._y_min + self._y_max) / 2

    def reset(self) -> None:
        self._states.clear()
        self.last_events = []
        self.last_event_kinds = {}

    def set_zone(self, x1: float, y1: float, x2: float, y2: float, angle: float | None = None) -> None:
        self._x_min, self._x_max = sorted((float(x1), float(x2)))
        self._y_min, self._y_max = sorted((float(y1), float(y2)))
        if angle is not None:
            self._zone_angle = float(angle)
            self.geometry.zone_angle = self._zone_angle
        self.geometry.zone_x1 = round(self._x_min)
        self.geometry.zone_y1 = round(self._y_min)
        self.geometry.zone_x2 = round(self._x_max)
        self.geometry.zone_y2 = round(self._y_max)
        self.geometry.buffer_top_y = round(self._y_min)
        self.geometry.buffer_bottom_y = round(self._y_max)
        self.reset()

    def set_zone_angle(self, angle: float) -> None:
        self._zone_angle = float(angle)
        self.geometry.zone_angle = self._zone_angle
        self.reset()

    def rotate_zone(self, delta_degrees: float) -> float:
        angle = (self._zone_angle + delta_degrees + 180) % 360 - 180
        self.set_zone_angle(angle)
        return angle

    def set_crossing_y(self, y: float) -> None:
        half_h = max(15.0, (self._y_max - self._y_min) / 2)
        self.set_zone(self._x_min, max(0.0, y - half_h), self._x_max,
                      min(float(self.geometry.frame_height), y + half_h))

    def set_line_segment(self, x1: float, y1: float, x2: float, y2: float) -> None:
        self.set_zone(min(x1, x2) - 20, (y1 + y2) / 2 - 30,
                      max(x1, x2) + 20, (y1 + y2) / 2 + 30)

    def _to_local_coords(self, cx: float, cy: float) -> tuple[float, float, float, float]:
        center_x = (self._x_min + self._x_max) / 2
        center_y = (self._y_min + self._y_max) / 2
        half_w = (self._x_max - self._x_min) / 2
        half_h = (self._y_max - self._y_min) / 2
        rad = math.radians(self._zone_angle)
        dx, dy = cx - center_x, cy - center_y
        return (dx * math.cos(rad) + dy * math.sin(rad),
                -dx * math.sin(rad) + dy * math.cos(rad), half_w, half_h)

    def is_inside_zone(self, cx: float, cy: float) -> bool:
        lx, ly, half_w, half_h = self._to_local_coords(cx, cy)
        return abs(lx) <= half_w and abs(ly) <= half_h

    def classify_side(self, cx: float, cy: float) -> int:
        lx, ly, half_w, half_h = self._to_local_coords(cx, cy)
        side = self.geometry.interior_side.lower()
        if side in ("right", "left"):
            if abs(ly) > half_h + 20:
                return 0
            signed = lx if side == "right" else -lx
            threshold = half_w + 5
        else:
            if abs(lx) > half_w + 20:
                return 0
            signed = ly if side == "below" else -ly
            threshold = half_h + 5
        return 1 if signed > threshold else -1 if signed < -threshold else 0

    def _path_crosses_gate(self, start: tuple[float, float], end: tuple[float, float]) -> bool:
        ax, ay, half_w, half_h = self._to_local_coords(*start)
        bx, by, _, _ = self._to_local_coords(*end)
        side = self.geometry.interior_side.lower()
        if side in ("above", "below"):
            if abs(by - ay) < 1e-6:
                return False
            lateral = ax + (bx - ax) * (-ay / (by - ay))
            return abs(lateral) <= half_w
        if abs(bx - ax) < 1e-6:
            return False
        lateral = ay + (by - ay) * (-ax / (bx - ax))
        return abs(lateral) <= half_h

    def _inward_position(self, point: tuple[float, float]) -> tuple[float, float]:
        lx, ly, half_w, half_h = self._to_local_coords(*point)
        side = self.geometry.interior_side.lower()
        if side == "above":
            return -ly, half_h
        if side == "below":
            return ly, half_h
        if side == "right":
            return lx, half_w
        return -lx, half_w

    def update(self, tracks: list[Track]) -> CountDelta:
        self._frame_count += 1
        self.last_events = []
        self.last_event_kinds = {}
        entered = exited = 0
        for track in tracks:
            if track.lost_frames != 0:
                continue
            point = track.centroid
            side = self.classify_side(*point)
            state = self._states.setdefault(track.track_id, _TrackCountState())
            state.last_seen = self._frame_count
            state.observations += 1
            if state.spawn_point is None:
                state.spawn_point = point
                if self.is_inside_zone(*point):
                    inward, half_span = self._inward_position(point)
                    if inward < -0.25 * half_span:
                        state.spawn_hint = -1
                    elif inward > 0.25 * half_span:
                        state.spawn_hint = 1
            if self.is_inside_zone(*point):
                state.saw_zone = True
            if state.origin == 0:
                if side:
                    inferred = (self.geometry.allow_inferred_origin
                                and state.spawn_hint != 0 and side == -state.spawn_hint)
                    if inferred:
                        if state.candidate != side:
                            state.candidate = side
                            state.candidate_frames = 0
                        state.candidate_frames += 1
                        start_inward, half_span = self._inward_position(state.spawn_point)
                        end_inward, _ = self._inward_position(point)
                        travelled = abs(end_inward - start_inward)
                        if state.candidate_frames >= 2 and state.observations >= 4 and travelled >= max(30, 0.75 * half_span):
                            direction = "entered" if state.spawn_hint == -1 else "exited"
                            entered += direction == "entered"
                            exited += direction == "exited"
                            self.last_events.append((track.track_id, direction))
                            self.last_event_kinds[track.track_id] = "inferred_origin"
                            state.origin = side
                            state.origin_point = point
                            state.saw_zone = False
                            state.candidate = 0
                            state.candidate_frames = 0
                    else:
                        state.origin = side
                        state.origin_point = point
                else:
                    state.candidate = 0
                    state.candidate_frames = 0
            elif side == state.origin:
                state.candidate = 0
                state.candidate_frames = 0
                state.saw_zone = False
                state.origin_point = point
            elif side == -state.origin:
                if state.candidate != side:
                    state.candidate = side
                    state.candidate_frames = 0
                state.candidate_frames += 1
                crossed = state.saw_zone or (
                    state.origin_point is not None
                    and self._path_crosses_gate(state.origin_point, point)
                )
                if crossed and state.candidate_frames >= 2:
                    direction = "entered" if state.origin == -1 else "exited"
                    entered += direction == "entered"
                    exited += direction == "exited"
                    self.last_events.append((track.track_id, direction))
                    self.last_event_kinds[track.track_id] = "confirmed"
                    state.origin = side
                    state.origin_point = point
                    state.saw_zone = False
                    state.candidate = 0
                    state.candidate_frames = 0
            else:
                state.candidate = 0
                state.candidate_frames = 0
        expire = max(60, self.geometry.frame_height // 5)
        self._states = {tid: state for tid, state in self._states.items()
                        if self._frame_count - state.last_seen <= expire}
        return CountDelta(entered=entered, exited=exited)
