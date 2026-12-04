from __future__ import annotations

import argparse
import time
from collections import deque
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

import cv2
import numpy as np
import yaml
from ultralytics import YOLO


PERSON_CLASS_ID = 0
CONFIG_PATH = Path(__file__).with_name("config.yaml")


@dataclass
class CounterConfig:
    source: str | int = 0
    model: str = "yolov8n.pt"
    confidence: float = 0.4
    tracker: str = "bytetrack.yaml"
    image_size: int = 960
    window_name: str = "Bus Door Person Counter"
    frame_width: int = 1280
    frame_height: int = 720
    realtime_playback: bool = True
    max_skip_frames: int = 10
    line_y: int | None = None
    boundary_start: tuple[int, int] | None = None
    boundary_end: tuple[int, int] | None = None
    line_move_step: int = 10
    deadzone_px: int = 12
    rearm_distance_px: int = 45
    boundary_margin_px: int = 80
    min_track_frames: int = 3
    entry_direction: str = "down"
    trail_length: int = 24
    highlight_seconds: float = 1.0
    show_help: bool = True


@dataclass
class TrackState:
    previous_center: tuple[int, int] | None = None
    current_center: tuple[int, int] | None = None
    previous_side: int = 0
    armed: bool = True
    trail: deque[tuple[int, int]] = field(default_factory=deque)
    highlight_until: float = 0.0
    last_seen_frame: int = 0
    seen_frames: int = 0


class DoorCounter:
    def __init__(self, config: CounterConfig) -> None:
        self.config = config
        self.entry_count = 0
        self.exit_count = 0
        self.boundary_start = config.boundary_start
        self.boundary_end = config.boundary_end
        self.line_y: int | None = config.line_y
        self.frame_index = 0
        self.tracks: dict[int, TrackState] = {}

    @property
    def total_inside(self) -> int:
        return max(0, self.entry_count - self.exit_count)

    def reset_counts(self) -> None:
        self.entry_count = 0
        self.exit_count = 0
        for state in self.tracks.values():
            state.armed = True
            state.highlight_until = 0.0

    def flip_direction(self) -> None:
        self.config.entry_direction = (
            "up" if self.config.entry_direction == "down" else "down"
        )

    def ensure_boundary(self, frame_shape: tuple[int, ...]) -> tuple[tuple[int, int], tuple[int, int]]:
        height, width = frame_shape[:2]
        if self.boundary_start is None or self.boundary_end is None:
            if self.line_y is None:
                self.line_y = height // 2
            self.line_y = int(np.clip(self.line_y, 0, height - 1))
            self.boundary_start = (0, self.line_y)
            self.boundary_end = (width - 1, self.line_y)

        self.boundary_start = clamp_point(self.boundary_start, width, height)
        self.boundary_end = clamp_point(self.boundary_end, width, height)
        return self.boundary_start, self.boundary_end

    def set_boundary(
        self,
        start: tuple[int, int],
        end: tuple[int, int],
        frame_shape: tuple[int, ...],
    ) -> None:
        height, width = frame_shape[:2]
        start = clamp_point(start, width, height)
        end = clamp_point(end, width, height)
        if distance_between(start, end) < 20:
            return

        self.boundary_start = start
        self.boundary_end = end
        self.line_y = None
        self._rearm_all_tracks()

    def move_line(self, delta: int, frame_height: int) -> None:
        if self.boundary_start is None or self.boundary_end is None:
            line_y = frame_height // 2 if self.line_y is None else self.line_y
            self.line_y = int(np.clip(line_y + delta, 0, frame_height - 1))
        else:
            start = (self.boundary_start[0], self.boundary_start[1] + delta)
            end = (self.boundary_end[0], self.boundary_end[1] + delta)
            self.boundary_start = (start[0], int(np.clip(start[1], 0, frame_height - 1)))
            self.boundary_end = (end[0], int(np.clip(end[1], 0, frame_height - 1)))
            self.line_y = None
        self._rearm_all_tracks()

    def _rearm_all_tracks(self) -> None:
        for state in self.tracks.values():
            state.previous_side = 0
            state.armed = True

    def update(
        self,
        detections: list[tuple[int, tuple[int, int, int, int], tuple[int, int]]],
        frame_shape: tuple[int, int, int],
    ) -> None:
        self.frame_index += 1
        boundary_start, boundary_end = self.ensure_boundary(frame_shape)
        seen_ids = set()

        for track_id, _box, center in detections:
            seen_ids.add(track_id)
            state = self.tracks.setdefault(track_id, TrackState())
            state.previous_center = state.current_center
            state.current_center = center
            state.last_seen_frame = self.frame_index
            state.seen_frames += 1
            state.trail.append(center)
            while len(state.trail) > self.config.trail_length:
                state.trail.popleft()

            current_side = side_of_boundary(
                center,
                start=boundary_start,
                end=boundary_end,
                deadzone=self.config.deadzone_px,
            )

            if (
                state.armed
                and state.seen_frames >= self.config.min_track_frames
                and state.previous_center is not None
                and state.previous_side != 0
                and current_side != 0
                and state.previous_side != current_side
                and crossing_is_on_boundary_segment(
                    state.previous_center,
                    center,
                    boundary_start,
                    boundary_end,
                    margin=self.config.boundary_margin_px,
                )
            ):
                self._count_crossing(state.previous_side, current_side, state)

            if (
                not state.armed
                and distance_to_boundary(center, boundary_start, boundary_end)
                >= self.config.rearm_distance_px
            ):
                state.armed = True

            if current_side != 0:
                state.previous_side = current_side

        self._remove_stale_tracks(seen_ids)

    def _count_crossing(self, from_side: int, to_side: int, state: TrackState) -> None:
        down_is_entry = self.config.entry_direction == "down"
        crossed_down = from_side < to_side
        is_entry = crossed_down if down_is_entry else not crossed_down

        if is_entry:
            self.entry_count += 1
        else:
            self.exit_count += 1

        state.armed = False
        state.highlight_until = time.monotonic() + self.config.highlight_seconds

    def _remove_stale_tracks(self, seen_ids: set[int]) -> None:
        stale_after_frames = 90
        stale = [
            track_id
            for track_id, state in self.tracks.items()
            if track_id not in seen_ids
            and self.frame_index - state.last_seen_frame > stale_after_frames
        ]
        for track_id in stale:
            del self.tracks[track_id]


class BoundaryDrawer:
    def __init__(self, counter: DoorCounter) -> None:
        self.counter = counter
        self.frame_shape: tuple[int, int, int] | None = None
        self.is_drawing = False
        self.start: tuple[int, int] | None = None
        self.preview_end: tuple[int, int] | None = None

    def set_frame_shape(self, frame_shape: tuple[int, int, int]) -> None:
        self.frame_shape = frame_shape

    def on_mouse(self, event: int, x: int, y: int, _flags: int, _param: Any) -> None:
        if self.frame_shape is None:
            return

        point = (x, y)
        if event == cv2.EVENT_LBUTTONDOWN:
            self.is_drawing = True
            self.start = point
            self.preview_end = point
        elif event == cv2.EVENT_MOUSEMOVE and self.is_drawing:
            self.preview_end = point
        elif event == cv2.EVENT_LBUTTONUP and self.is_drawing:
            self.is_drawing = False
            if self.start is not None:
                self.counter.set_boundary(self.start, point, self.frame_shape)
            self.start = None
            self.preview_end = None

    def draw_preview(self, frame: np.ndarray) -> None:
        if not self.is_drawing or self.start is None or self.preview_end is None:
            return
        cv2.line(frame, self.start, self.preview_end, (255, 180, 0), 2, cv2.LINE_AA)
        cv2.circle(frame, self.start, 5, (255, 180, 0), -1, cv2.LINE_AA)
        cv2.circle(frame, self.preview_end, 5, (255, 180, 0), -1, cv2.LINE_AA)


class PlaybackTimer:
    def __init__(self, capture: cv2.VideoCapture, source: str | int, enabled: bool) -> None:
        self.enabled = enabled and not isinstance(source, int)
        fps = capture.get(cv2.CAP_PROP_FPS)
        self.fps = fps if fps and fps > 1 else 30.0
        self.started_at = time.monotonic()
        self.first_frame_index = max(capture.get(cv2.CAP_PROP_POS_FRAMES), 1.0)

    def wait_ms(self, capture: cv2.VideoCapture) -> int:
        if not self.enabled:
            return 1

        current_frame = max(capture.get(cv2.CAP_PROP_POS_FRAMES), self.first_frame_index)
        video_elapsed = (current_frame - self.first_frame_index) / self.fps
        wall_elapsed = time.monotonic() - self.started_at
        delay = video_elapsed - wall_elapsed
        return max(1, int(delay * 1000))

    def skip_late_frames(self, capture: cv2.VideoCapture, max_skip_frames: int) -> int:
        if not self.enabled or max_skip_frames <= 0:
            return 0

        current_frame = capture.get(cv2.CAP_PROP_POS_FRAMES)
        video_elapsed = (current_frame - self.first_frame_index) / self.fps
        wall_elapsed = time.monotonic() - self.started_at
        late_by = wall_elapsed - video_elapsed
        if late_by <= 0:
            return 0

        frames_to_skip = min(max_skip_frames, int(late_by * self.fps))
        if frames_to_skip <= 0:
            return 0

        next_frame = current_frame + frames_to_skip
        total_frames = capture.get(cv2.CAP_PROP_FRAME_COUNT)
        if total_frames and total_frames > 0:
            next_frame = min(next_frame, total_frames - 1)

        capture.set(cv2.CAP_PROP_POS_FRAMES, next_frame)
        return frames_to_skip


def clamp_point(point: tuple[int, int], width: int, height: int) -> tuple[int, int]:
    return (
        int(np.clip(point[0], 0, width - 1)),
        int(np.clip(point[1], 0, height - 1)),
    )


def distance_between(a: tuple[int, int], b: tuple[int, int]) -> float:
    return float(np.hypot(a[0] - b[0], a[1] - b[1]))


def signed_distance_to_boundary(
    point: tuple[int, int],
    start: tuple[int, int],
    end: tuple[int, int],
) -> float:
    dx = end[0] - start[0]
    dy = end[1] - start[1]
    length = max(float(np.hypot(dx, dy)), 1.0)
    return ((point[1] - start[1]) * dx - (point[0] - start[0]) * dy) / length


def distance_to_boundary(
    point: tuple[int, int],
    start: tuple[int, int],
    end: tuple[int, int],
) -> float:
    return abs(signed_distance_to_boundary(point, start, end))


def projection_fraction_on_boundary(
    point: tuple[int, int],
    start: tuple[int, int],
    end: tuple[int, int],
) -> float:
    dx = end[0] - start[0]
    dy = end[1] - start[1]
    length_sq = max(float(dx * dx + dy * dy), 1.0)
    return ((point[0] - start[0]) * dx + (point[1] - start[1]) * dy) / length_sq


def crossing_is_on_boundary_segment(
    previous: tuple[int, int],
    current: tuple[int, int],
    start: tuple[int, int],
    end: tuple[int, int],
    margin: int,
) -> bool:
    previous_distance = signed_distance_to_boundary(previous, start, end)
    current_distance = signed_distance_to_boundary(current, start, end)
    denominator = previous_distance - current_distance
    if abs(denominator) < 1e-6:
        crossing_fraction = projection_fraction_on_boundary(current, start, end)
    else:
        path_fraction = previous_distance / denominator
        crossing_x = previous[0] + (current[0] - previous[0]) * path_fraction
        crossing_y = previous[1] + (current[1] - previous[1]) * path_fraction
        crossing_fraction = projection_fraction_on_boundary(
            (int(crossing_x), int(crossing_y)),
            start,
            end,
        )

    segment_length = max(distance_between(start, end), 1.0)
    margin_fraction = margin / segment_length
    return -margin_fraction <= crossing_fraction <= 1.0 + margin_fraction


def side_of_boundary(
    point: tuple[int, int],
    start: tuple[int, int],
    end: tuple[int, int],
    deadzone: int,
) -> int:
    signed_distance = signed_distance_to_boundary(point, start, end)
    if signed_distance < -deadzone:
        return -1
    if signed_distance > deadzone:
        return 1
    return 0


def load_config(path: Path) -> CounterConfig:
    if not path.exists():
        return CounterConfig()

    with path.open("r", encoding="utf-8") as file:
        data = yaml.safe_load(file) or {}

    allowed = CounterConfig.__dataclass_fields__.keys()
    values = {key: value for key, value in data.items() if key in allowed}
    config = CounterConfig(**values)
    if isinstance(config.boundary_start, list):
        config.boundary_start = tuple(config.boundary_start)
    if isinstance(config.boundary_end, list):
        config.boundary_end = tuple(config.boundary_end)

    if config.entry_direction not in {"up", "down"}:
        raise ValueError("entry_direction must be either 'up' or 'down'")

    return config


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Bus door person entry/exit counter")
    parser.add_argument("--source", help="Camera index, video file, or stream URL")
    parser.add_argument("--model", help="YOLO model path/name")
    parser.add_argument("--conf", type=float, help="Detection confidence threshold")
    parser.add_argument("--config", default=str(CONFIG_PATH), help="Config YAML path")
    parser.add_argument(
        "--self-test",
        action="store_true",
        help="Open the source, process one frame, and exit without showing the UI",
    )
    parser.add_argument(
        "--no-realtime",
        action="store_true",
        help="For video files, process every frame even if playback becomes slow",
    )
    return parser.parse_args()


def apply_cli_overrides(config: CounterConfig, args: argparse.Namespace) -> CounterConfig:
    if args.source is not None:
        config.source = parse_source(args.source)
    else:
        config.source = parse_source(config.source)

    if args.model is not None:
        config.model = args.model

    if args.conf is not None:
        config.confidence = args.conf

    if args.no_realtime:
        config.realtime_playback = False

    return config


def parse_source(source: str | int) -> str | int:
    if isinstance(source, int):
        return source
    source_text = str(source)
    return int(source_text) if source_text.isdigit() else source_text


def extract_detections(result: Any) -> list[tuple[int, tuple[int, int, int, int], tuple[int, int]]]:
    boxes = result.boxes
    if boxes is None or boxes.id is None:
        return []

    xyxy = boxes.xyxy.cpu().numpy().astype(int)
    track_ids = boxes.id.cpu().numpy().astype(int)
    class_ids = boxes.cls.cpu().numpy().astype(int)

    detections: list[tuple[int, tuple[int, int, int, int], tuple[int, int]]] = []
    for box, track_id, class_id in zip(xyxy, track_ids, class_ids):
        if class_id != PERSON_CLASS_ID:
            continue

        x1, y1, x2, y2 = box.tolist()
        center = ((x1 + x2) // 2, (y1 + y2) // 2)
        detections.append((int(track_id), (x1, y1, x2, y2), center))

    return detections


def draw_overlay(
    frame: np.ndarray,
    counter: DoorCounter,
    detections: list[tuple[int, tuple[int, int, int, int], tuple[int, int]]],
) -> None:
    boundary_start, boundary_end = counter.ensure_boundary(frame.shape)
    now = time.monotonic()

    draw_counting_boundary(frame, boundary_start, boundary_end, counter.config.entry_direction)

    for track_id, box, center in detections:
        state = counter.tracks.get(track_id)
        highlighted = state is not None and state.highlight_until > now
        color = (0, 180, 255) if highlighted else (70, 220, 70)
        thickness = 3 if highlighted else 2

        x1, y1, x2, y2 = box
        cv2.rectangle(frame, (x1, y1), (x2, y2), color, thickness, cv2.LINE_AA)
        cv2.circle(frame, center, 4, color, -1, cv2.LINE_AA)
        cv2.putText(
            frame,
            f"ID {track_id}",
            (x1, max(20, y1 - 8)),
            cv2.FONT_HERSHEY_SIMPLEX,
            0.55,
            color,
            2,
            cv2.LINE_AA,
        )

        if state is not None and len(state.trail) > 1:
            points = np.array(state.trail, dtype=np.int32)
            cv2.polylines(frame, [points], False, color, 2, cv2.LINE_AA)

    draw_hud(frame, counter)


def draw_counting_boundary(
    frame: np.ndarray,
    start: tuple[int, int],
    end: tuple[int, int],
    entry_direction: str,
) -> None:
    cv2.line(frame, start, end, (0, 255, 255), 2, cv2.LINE_AA)
    cv2.circle(frame, start, 5, (0, 255, 255), -1, cv2.LINE_AA)
    cv2.circle(frame, end, 5, (0, 255, 255), -1, cv2.LINE_AA)

    dx = end[0] - start[0]
    dy = end[1] - start[1]
    length = max(float(np.hypot(dx, dy)), 1.0)
    normal = np.array([-dy / length, dx / length])
    if entry_direction == "up":
        normal *= -1

    center = np.array([(start[0] + end[0]) / 2, (start[1] + end[1]) / 2])
    arrow_start = tuple((center - normal * 35).astype(int))
    arrow_end = tuple((center + normal * 35).astype(int))
    cv2.arrowedLine(
        frame,
        arrow_start,
        arrow_end,
        (0, 255, 255),
        3,
        cv2.LINE_AA,
        tipLength=0.35,
    )

    label = "ENTRY SIDE"
    label_pos = tuple((center + normal * 50).astype(int))
    cv2.putText(
        frame,
        label,
        label_pos,
        cv2.FONT_HERSHEY_SIMPLEX,
        0.6,
        (0, 255, 255),
        2,
        cv2.LINE_AA,
    )


def draw_hud(frame: np.ndarray, counter: DoorCounter) -> None:
    panel_w = 360
    panel_h = 152 if counter.config.show_help else 104
    overlay = frame.copy()
    cv2.rectangle(overlay, (12, 12), (panel_w, panel_h), (20, 20, 20), -1)
    cv2.addWeighted(overlay, 0.68, frame, 0.32, 0, frame)

    rows = [
        f"Entry: {counter.entry_count}",
        f"Exit: {counter.exit_count}",
        f"Inside: {counter.total_inside}",
        f"Direction: {counter.config.entry_direction.upper()}",
    ]
    for idx, text in enumerate(rows):
        cv2.putText(
            frame,
            text,
            (28, 42 + idx * 24),
            cv2.FONT_HERSHEY_SIMPLEX,
            0.68,
            (255, 255, 255),
            2,
            cv2.LINE_AA,
        )

    if counter.config.show_help:
        help_text = "drag mouse draw | s save | q quit | r reset | f flip"
        cv2.putText(
            frame,
            help_text,
            (28, 138),
            cv2.FONT_HERSHEY_SIMPLEX,
            0.48,
            (210, 210, 210),
            1,
            cv2.LINE_AA,
        )


def open_capture(config: CounterConfig) -> cv2.VideoCapture:
    capture = cv2.VideoCapture(config.source)
    if isinstance(config.source, int):
        capture.set(cv2.CAP_PROP_FRAME_WIDTH, config.frame_width)
        capture.set(cv2.CAP_PROP_FRAME_HEIGHT, config.frame_height)

    if not capture.isOpened():
        raise RuntimeError(f"Could not open camera/source: {config.source}")

    return capture


def save_boundary_config(config_path: Path, config: CounterConfig, counter: DoorCounter) -> None:
    data: dict[str, Any] = {}
    if config_path.exists():
        with config_path.open("r", encoding="utf-8") as file:
            data = yaml.safe_load(file) or {}

    data["boundary_start"] = list(counter.boundary_start) if counter.boundary_start else None
    data["boundary_end"] = list(counter.boundary_end) if counter.boundary_end else None
    data["line_y"] = None
    data["entry_direction"] = config.entry_direction

    with config_path.open("w", encoding="utf-8") as file:
        yaml.safe_dump(data, file, sort_keys=False)


def handle_key(key: int, counter: DoorCounter, frame_height: int) -> bool:
    if key in {-1, 255}:
        return True

    key_code = key & 0xFF
    if key_code == ord("q"):
        return False
    if key_code == ord("r"):
        counter.reset_counts()
    elif key_code == ord("f"):
        counter.flip_direction()
    elif key in {2490368, 82}:  # Up arrow on Windows / some OpenCV builds.
        counter.move_line(-counter.config.line_move_step, frame_height)
    elif key in {2621440, 84}:  # Down arrow.
        counter.move_line(counter.config.line_move_step, frame_height)

    return True


def run() -> None:
    args = parse_args()
    config_path = Path(args.config)
    config = apply_cli_overrides(load_config(config_path), args)

    print("Loading YOLO model:", config.model)
    model = YOLO(config.model)
    counter = DoorCounter(config)
    capture = open_capture(config)

    if args.self_test:
        run_self_test(model, counter, capture, config)
        return

    drawer = BoundaryDrawer(counter)
    playback = PlaybackTimer(capture, config.source, config.realtime_playback)

    cv2.namedWindow(config.window_name, cv2.WINDOW_NORMAL)
    cv2.setMouseCallback(config.window_name, drawer.on_mouse)

    try:
        while True:
            ok, frame = capture.read()
            if not ok or frame is None:
                print("No frame received. Exiting.")
                break

            results = model.track(
                frame,
                persist=True,
                tracker=config.tracker,
                conf=config.confidence,
                imgsz=config.image_size,
                classes=[PERSON_CLASS_ID],
                verbose=False,
            )

            detections = extract_detections(results[0]) if results else []
            counter.update(detections, frame.shape)
            draw_overlay(frame, counter, detections)
            drawer.set_frame_shape(frame.shape)
            drawer.draw_preview(frame)
            skipped = playback.skip_late_frames(capture, config.max_skip_frames)
            if skipped:
                cv2.putText(
                    frame,
                    f"Realtime: skipped {skipped} late frames",
                    (28, frame.shape[0] - 24),
                    cv2.FONT_HERSHEY_SIMPLEX,
                    0.62,
                    (0, 210, 255),
                    2,
                    cv2.LINE_AA,
                )

            cv2.imshow(config.window_name, frame)
            key = cv2.waitKeyEx(playback.wait_ms(capture))
            if key & 0xFF == ord("s"):
                save_boundary_config(config_path, config, counter)
                print(f"Saved boundary to {config_path}")
            if not handle_key(key, counter, frame.shape[0]):
                break
    finally:
        capture.release()
        cv2.destroyAllWindows()


def run_self_test(
    model: YOLO,
    counter: DoorCounter,
    capture: cv2.VideoCapture,
    config: CounterConfig,
) -> None:
    try:
        ok, frame = capture.read()
        if not ok or frame is None:
            raise RuntimeError("Camera/source opened but did not return a frame")

        results = model.track(
            frame,
            persist=True,
            tracker=config.tracker,
            conf=config.confidence,
            imgsz=config.image_size,
            classes=[PERSON_CLASS_ID],
            verbose=False,
        )
        detections = extract_detections(results[0]) if results else []
        counter.update(detections, frame.shape)
        draw_overlay(frame, counter, detections)
        print(
            "Self-test OK:",
            f"frame={frame.shape[1]}x{frame.shape[0]}",
            f"persons={len(detections)}",
            f"entry={counter.entry_count}",
            f"exit={counter.exit_count}",
            f"inside={counter.total_inside}",
        )
    finally:
        capture.release()


if __name__ == "__main__":
    run()
