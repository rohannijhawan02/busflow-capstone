from __future__ import annotations

import csv
import time
from dataclasses import dataclass
from pathlib import Path

from bus_counter.cache import DetectionCacheReader, DetectionCacheWriter
from bus_counter.capture import CameraSettings, is_live_source, open_capture
from bus_counter.config import PipelineConfig
from bus_counter.counting import SpatialStateMachine
from bus_counter.density import DensityFlowEstimator
from bus_counter.fusion import DynamicFusionEngine
from bus_counter.models import create_engine, CombinedYoloDensityEngine, DensityHeadEngine
from bus_counter.preprocess import IlluminationPreprocessor
from bus_counter.schemas import DensityFlowResult
from bus_counter.telemetry import TelemetryPublisher
from bus_counter.tracking import LightweightByteTracker
from bus_counter.visualization import draw_counting_overlay


@dataclass(frozen=True)
class RuntimeStats:
    frames: int
    occupancy: int
    entered: int
    exited: int
    frames_with_detections: int = 0
    peak_tracks: int = 0
    processing_seconds: float = 0.0


class PlaybackTimer:
    """Keep video playback at its native FPS (ported from CameraModule)."""

    def __init__(self, capture, source: str | int, enabled: bool):
        self.enabled = enabled and not is_live_source(source)
        cv2 = _cv2()
        fps = capture.get(cv2.CAP_PROP_FPS)
        self.fps = fps if fps and fps > 1 else 30.0
        self.started_at = time.monotonic()
        self.first_frame_index = max(capture.get(cv2.CAP_PROP_POS_FRAMES), 1.0)

    def wait_ms(self, capture) -> int:
        if not self.enabled:
            return 1
        cv2 = _cv2()
        current_frame = max(capture.get(cv2.CAP_PROP_POS_FRAMES), self.first_frame_index)
        video_elapsed = (current_frame - self.first_frame_index) / self.fps
        wall_elapsed = time.monotonic() - self.started_at
        delay = video_elapsed - wall_elapsed
        return max(1, int(delay * 1000))

    def skip_late_frames(self, capture, max_skip: int = 10) -> int:
        """Drop frames if wall-clock is behind video clock (ported from CameraModule)."""
        if not self.enabled or max_skip <= 0:
            return 0
        cv2 = _cv2()
        current_frame = capture.get(cv2.CAP_PROP_POS_FRAMES)
        video_elapsed = (current_frame - self.first_frame_index) / self.fps
        wall_elapsed = time.monotonic() - self.started_at
        late_by = wall_elapsed - video_elapsed
        if late_by <= 0:
            return 0
        frames_to_skip = min(max_skip, int(late_by * self.fps))
        if frames_to_skip <= 0:
            return 0
        next_frame = current_frame + frames_to_skip
        total_frames = capture.get(cv2.CAP_PROP_FRAME_COUNT)
        if total_frames and total_frames > 0:
            next_frame = min(next_frame, total_frames - 1)
        capture.set(cv2.CAP_PROP_POS_FRAMES, next_frame)
        return frames_to_skip


class PassengerCountingPipeline:
    def __init__(
        self,
        config: PipelineConfig,
        publisher: TelemetryPublisher,
        model_path: str | Path | None = None,
        density_model_path: str | Path | None = None,
        use_ensemble: bool = False,
        initial_occupancy: int = 0,
        replay_detections_path: str | Path | None = None,
    ):
        self.config = config
        self.publisher = publisher
        self.preprocessor = IlluminationPreprocessor(config.preprocess)
        self.detection_cache = (DetectionCacheReader(replay_detections_path, config.model.confidence_threshold)
                                if replay_detections_path else None)
        self.model = self.detection_cache if self.detection_cache is not None else create_engine(
            model_path=model_path,
            config=config.model,
            ensemble_config=config.ensemble,
            density_model_path=density_model_path,
            use_ensemble=use_ensemble,
        )
        if self.detection_cache is not None and density_model_path:
            try:
                self.model = CombinedYoloDensityEngine(self.detection_cache, DensityHeadEngine(density_model_path))
            except Exception:
                self.detection_cache.close()
                raise
        self.tracker = LightweightByteTracker(config.tracking)
        self.counter = SpatialStateMachine(config.geometry)
        self.density = DensityFlowEstimator(config.geometry, config.density)
        self.fusion = DynamicFusionEngine(config.density, config.geometry)
        self.initial_occupancy = max(0, initial_occupancy)
        self.occupancy = self.initial_occupancy
        self.entered_total = 0
        self.exited_total = 0
        self.last_tracks = []
        self.frames_with_detections = 0
        self.peak_tracks = 0
        self.boundary_segment_start: tuple[int, int] | None = None
        self.boundary_segment_end: tuple[int, int] | None = None
        # Track IDs that recently triggered a count event (for highlight flash)
        self._highlight_tracks: dict[int, float] = {}
        self._highlight_duration = 1.0  # seconds
        self._last_event_label = ""
        self._last_event_expires = 0.0

    def run(
        self,
        source: str | int,
        max_frames: int | None = None,
        show: bool = False,
        window_name: str = "Bus Passenger Counter",
        realtime: bool = True,
        max_skip_frames: int = 0,
        config_save_path: str | Path | None = None,
        side_by_side: bool = False,
        events_csv: str | Path | None = None,
        output_video: str | Path | None = None,
        start_frame: int = 0,
        save_detections_path: str | Path | None = None,
        hold_at_end: bool = False,
        lock_counting: bool = False,
        camera_settings: CameraSettings = CameraSettings(),
    ) -> RuntimeStats:
        cv2 = _cv2()
        live = is_live_source(source)
        if live and (start_frame > 0 or self.detection_cache is not None):
            raise ValueError("Frame seeking and detection replay require a video file")
        geometry = self.config.geometry
        expected_size = (geometry.frame_width, geometry.frame_height)
        capture = open_capture(cv2, source, camera_settings)
        if start_frame > 0:
            capture.set(cv2.CAP_PROP_POS_FRAMES, start_frame)

        frame_count = 0
        processing_seconds = 0.0
        last_emit = time.monotonic()
        pending_payload = None
        event_file = None
        event_writer = None
        rejected_event_file = rejected_event_writer = None
        video_writer = None
        detection_writer = DetectionCacheWriter(save_detections_path) if save_detections_path else None
        if events_csv is not None:
            event_path = Path(events_csv)
            event_path.parent.mkdir(parents=True, exist_ok=True)
            event_file = event_path.open("w", newline="", encoding="utf-8")
            event_writer = csv.writer(event_file)
            event_writer.writerow(["frame", "seconds", "track_id", "direction", "basis", "entered_total", "exited_total", "occupancy", "head_mass", "supported_observations"])
            if self.config.density.validator_enabled and self.config.density.validator_mode in ('spatial', 'temporal'):
                rejected_event_file=event_path.with_suffix('.rejected.csv').open('w',newline='',encoding='utf-8')
                rejected_event_writer=csv.writer(rejected_event_file)
                rejected_event_writer.writerow(['frame','seconds','track_id','direction','head_mass','reason','supported_observations'])
        draw_state = {
            "is_drawing": False,
            "start": None,
            "preview_end": None,
        }

        playback = PlaybackTimer(capture, source, realtime)

        if show:
            cv2.namedWindow(window_name, cv2.WINDOW_NORMAL)

            def _mouse_callback(event, x, y, _flags, _userdata):
                if lock_counting:
                    return
                frame_h = max(2, self.config.geometry.frame_height)
                frame_w = max(2, self.config.geometry.frame_width)
                clamped = (
                    max(0, min(int(x), frame_w - 1)),
                    max(0, min(int(y), frame_h - 1)),
                )
                if event == cv2.EVENT_LBUTTONDOWN:
                    draw_state["is_drawing"] = True
                    draw_state["start"] = clamped
                    draw_state["preview_end"] = clamped
                elif event == cv2.EVENT_MOUSEMOVE and draw_state["is_drawing"]:
                    draw_state["preview_end"] = clamped
                elif event == cv2.EVENT_LBUTTONUP and draw_state["is_drawing"]:
                    draw_state["is_drawing"] = False
                    start = draw_state["start"]
                    end = clamped
                    draw_state["preview_end"] = None
                    draw_state["start"] = None
                    if start is not None:
                        self._apply_drawn_boundary(start, end)

            cv2.setMouseCallback(window_name, _mouse_callback)

        try:
            while True:
                ok, frame = capture.read()
                if not ok or frame is None:
                    if live:
                        raise RuntimeError(f"Camera {source} stopped returning frames after {frame_count} frames")
                    if frame_count == 0:
                        raise RuntimeError(f"No frames could be decoded from {source}")
                    if show and hold_at_end:
                        # Finalize the review artifact even while the final frame stays open.
                        if video_writer is not None:
                            video_writer.release()
                            video_writer = None
                        for handle in (event_file, rejected_event_file):
                            if handle is not None:
                                handle.flush()
                        if detection_writer is not None:
                            detection_writer.close()
                            detection_writer = None
                        print(f'Playback complete: {frame_count} frames; IN={self.entered_total}; '
                              f'OUT={self.exited_total}; processing_seconds={processing_seconds:.3f}', flush=True)
                        cv2.rectangle(annotated, (0, annotated.shape[0] - 50),
                                      (annotated.shape[1], annotated.shape[0]), (25, 25, 25), -1)
                        cv2.putText(annotated, "Playback finished | Q or Escape: close",
                                    (28, annotated.shape[0] - 18), cv2.FONT_HERSHEY_SIMPLEX,
                                    0.8, (255, 255, 255), 2, cv2.LINE_AA)
                        cv2.imshow(window_name, annotated)
                        while cv2.getWindowProperty(window_name, cv2.WND_PROP_VISIBLE) >= 1:
                            if cv2.waitKeyEx(100) & 0xFF in (ord("q"), 27):
                                break
                    break

                frame_size = (frame.shape[1], frame.shape[0])
                if geometry.require_frame_size and frame_size != expected_size:
                    raise ValueError(f"Source size {frame_size} differs from gate calibration {expected_size}")
                source_frame = frame_count if live else int(capture.get(cv2.CAP_PROP_POS_FRAMES)) - 1
                seconds = time.monotonic() - playback.started_at if live else source_frame / playback.fps
                frame_count += 1
                if self.detection_cache is not None:
                    self.detection_cache.expected_frame = source_frame
                processing_started = time.perf_counter()
                fusion_output = self.process_frame(frame, frame_index=source_frame)
                processing_seconds += time.perf_counter() - processing_started
                if detection_writer is not None:
                    detection_writer.write(source_frame, frame, self.last_detections)
                if event_writer is not None:
                    for track_id, direction in self.last_accepted_events:
                        event_writer.writerow([source_frame, round(seconds, 3),
                                               track_id, direction, self.counter.last_event_kinds.get(track_id, "confirmed"),
                                               self.entered_total,
                                               self.exited_total, self.occupancy,
                                               fusion_output.event_head_masses.get(track_id, ''),
                                               fusion_output.event_supported_observations.get(track_id, '')])
                    if self.last_accepted_events:
                        event_file.flush()
                if rejected_event_writer is not None:
                    accepted={track_id for track_id,_ in self.last_accepted_events}
                    for track_id,direction in self.counter.last_events:
                        if track_id not in accepted:
                            rejected_event_writer.writerow([source_frame,round(seconds,3),
                                                            track_id,direction,fusion_output.event_head_masses.get(track_id),
                                                            'insufficient_' + self.config.density.validator_mode + '_head_density',
                                                            fusion_output.event_supported_observations.get(track_id, 0)])
                            rejected_event_file.flush()
                payload = fusion_output.as_payload(self.occupancy)
                if pending_payload is not None:
                    for key in ("entered", "exited", "net_delta"):
                        payload[key] += pending_payload[key]
                pending_payload = payload
                pending_payload["entered_total"] = self.entered_total
                pending_payload["exited_total"] = self.exited_total
                pending_payload["active_tracks"] = sum(t.lost_frames == 0 for t in self.last_tracks)

                now = time.monotonic()
                if now - last_emit >= self.config.telemetry.emit_interval_seconds:
                    self.publisher.publish(pending_payload)
                    last_emit = now
                    pending_payload = None

                if show or output_video is not None:
                    draw_hint = ("Drag: boundary | F: flip | H: density | Space: pause | R: reset | S: save | Q/Esc: quit"
                                 if show else "Recorded review | all frames processed")
                    if show and lock_counting:
                        draw_hint = "Counting locked | Space: pause | H: density | Q/Esc: quit"
                    # Collect currently-highlighted track IDs
                    active_highlights = {
                        tid for tid, expire in self._highlight_tracks.items()
                        if now < expire
                    }
                    annotated = self.annotate_frame(
                        frame.copy(),
                        fusion_output,
                        draw_hint=draw_hint,
                        preview_start=draw_state["start"],
                        preview_end=draw_state["preview_end"],
                        highlight_tracks=active_highlights,
                        side_by_side=side_by_side,
                    )

                    if output_video is not None:
                        if video_writer is None:
                            video_path = Path(output_video)
                            video_path.parent.mkdir(parents=True, exist_ok=True)
                            video_writer = cv2.VideoWriter(str(video_path), cv2.VideoWriter_fourcc(*"mp4v"),
                                                           playback.fps, (annotated.shape[1], annotated.shape[0]))
                            if not video_writer.isOpened():
                                raise RuntimeError(f"Could not create output video: {video_path}")
                        video_writer.write(annotated)

                if show:
                    # Real-time skipping is opt-in because lost frames can lose crossing evidence.
                    skipped = playback.skip_late_frames(capture, max_skip_frames)
                    if skipped:
                        cv2.putText(
                            annotated,
                            f"Realtime: skipped {skipped} late frames",
                            (28, annotated.shape[0] - 24),
                            cv2.FONT_HERSHEY_SIMPLEX,
                            0.62,
                            (0, 210, 255),
                            2,
                            cv2.LINE_AA,
                        )

                    cv2.imshow(window_name, annotated)
                    key = cv2.waitKeyEx(playback.wait_ms(capture))
                    if key & 0xFF == ord(' '):
                        paused_at = time.monotonic()
                        paused_view = annotated.copy()
                        cv2.putText(paused_view, 'PAUSED | Space: resume | Q/Esc: close',
                                    (16, annotated.shape[0] - 20), cv2.FONT_HERSHEY_SIMPLEX,
                                    .6, (0, 255, 255), 2, cv2.LINE_AA)
                        cv2.imshow(window_name, paused_view)
                        while cv2.getWindowProperty(window_name, cv2.WND_PROP_VISIBLE) >= 1:
                            key = cv2.waitKeyEx(100)
                            if key & 0xFF in (ord(' '), ord('q'), 27):
                                break
                        playback.started_at += time.monotonic() - paused_at
                    if cv2.getWindowProperty(window_name, cv2.WND_PROP_VISIBLE) < 1:
                        break
                    key_code = key & 0xFF
                    if key_code in (ord("q"), 27):
                        break
                    if key_code == ord("h") or key_code == 9:
                        side_by_side = not side_by_side
                    if lock_counting:
                        key_code = -1
                        key = -1
                    if key_code == ord("r"):
                        self.occupancy = self.initial_occupancy
                        self.entered_total = 0
                        self.exited_total = 0
                        self.counter.reset()
                        self.density.reset()
                        self.fusion.reset()
                        self._highlight_tracks.clear()
                        self._last_event_label = ''
                    if key_code == ord("f") or key_code == ord("d"):
                        current = self.config.geometry.interior_side.lower()
                        self.config.geometry.interior_side = "below" if current != "below" else "above"
                    if key_code == ord("u"):
                        self.config.geometry.interior_side = "above"
                    if key_code == ord("j"):
                        self.config.geometry.interior_side = "below"
                    if key_code == ord("s") and config_save_path:
                        self._save_boundary(config_save_path)
                    if key_code == ord("["):
                        self._rotate_boundary(-5.0)
                    if key_code == ord("]"):
                        self._rotate_boundary(5.0)
                    if key_code == ord("{"):
                        self._rotate_boundary(-15.0)
                    if key_code == ord("}"):
                        self._rotate_boundary(15.0)
                    if key_code == ord("t"):
                        self._rotate_boundary(15.0)
                    if key_code == ord("0"):
                        self._rotate_boundary(0.0, absolute=True)
                    if key in {2490368, 82}:
                        self._shift_boundary(-10)
                    if key in {2621440, 84}:
                        self._shift_boundary(10)


                if max_frames is not None and frame_count >= max_frames:
                    break
        finally:
            capture.release()
            if video_writer is not None:
                video_writer.release()
            if event_file is not None:
                event_file.close()
            if rejected_event_file is not None:
                rejected_event_file.close()
            if detection_writer is not None:
                detection_writer.close()
            if self.detection_cache is not None:
                self.detection_cache.close()
            if show:
                if cv2.getWindowProperty(window_name, cv2.WND_PROP_VISIBLE) >= 1:
                    cv2.destroyWindow(window_name)
            if pending_payload is not None:
                self.publisher.publish(pending_payload)
            self.publisher.close()

        return RuntimeStats(
            frames=frame_count,
            occupancy=self.occupancy,
            entered=self.entered_total,
            exited=self.exited_total,
            frames_with_detections=self.frames_with_detections,
            peak_tracks=self.peak_tracks,
            processing_seconds=processing_seconds,
        )

    def self_test(self, source: str | int, camera_settings: CameraSettings = CameraSettings(),
                  snapshot: str | Path | None = None) -> RuntimeStats:
        """Open source, process one frame, print results, exit (ported from CameraModule)."""
        cv2 = _cv2()
        capture = open_capture(cv2, source, camera_settings)
        try:
            ok, frame = capture.read()
            if not ok or frame is None:
                raise RuntimeError("Source opened but did not return a frame")
            self.process_frame(frame)
            if snapshot is not None:
                snapshot_path = Path(snapshot)
                snapshot_path.parent.mkdir(parents=True, exist_ok=True)
                if not cv2.imwrite(str(snapshot_path), frame):
                    raise RuntimeError(f"Could not save snapshot: {snapshot_path}")
            print(
                "Self-test OK:",
                f"frame={frame.shape[1]}x{frame.shape[0]}",
                f"tracks={len(self.last_tracks)}",
                f"entry={self.entered_total}",
                f"exit={self.exited_total}",
                f"occupancy={self.occupancy}",
            )
        finally:
            capture.release()
            if self.detection_cache is not None:
                self.detection_cache.close()
            self.publisher.close()
        return RuntimeStats(
            frames=1,
            occupancy=self.occupancy,
            entered=self.entered_total,
            exited=self.exited_total,
            frames_with_detections=self.frames_with_detections,
            peak_tracks=self.peak_tracks,
        )

    def process_frame(self, frame, *, frame_index=None):
        frame_h, frame_w = frame.shape[:2]
        self.config.geometry.frame_width = frame_w
        self.config.geometry.frame_height = frame_h
        normalized = self.preprocessor.apply(frame)
        model_output = self.model.infer(normalized)
        self.last_detections = model_output.detections
        self.frames_with_detections += bool(model_output.detections)
        tracks = self.tracker.update(model_output.detections)
        self.last_tracks = tracks
        self.peak_tracks = max(self.peak_tracks, sum(t.lost_frames == 0 for t in tracks))
        discrete_delta = self.counter.update(tracks)
        self._last_density_heatmap = getattr(model_output, "density_heatmap", None)
        density_flow = (self.density.update(model_output.density_heatmap, frame)
                        if model_output.density_available
                        else DensityFlowResult(0.0, 0.0, 0.0, False))
        fusion_output = self.fusion.update(discrete_delta, density_flow, model_output.density_available,
                                          events=self.counter.last_events,tracks=tracks,
                                          heatmap=model_output.density_heatmap if model_output.density_available else None,
                                          frame_index=frame_index)
        accepted_ids=fusion_output.accepted_event_ids
        self.last_accepted_events=[event for event in self.counter.last_events
                                   if accepted_ids is None or event[0] in accepted_ids]
        self.entered_total += fusion_output.delta.entered
        self.exited_total += fusion_output.delta.exited
        self.occupancy = max(0, self.occupancy + fusion_output.delta.net_delta)

        # Record highlight flash for tracks that contributed to this count
        if fusion_output.delta.entered > 0 or fusion_output.delta.exited > 0:
            now = time.monotonic()
            parts = []
            if fusion_output.delta.entered:
                parts.append(f"+{fusion_output.delta.entered} BOARDING")
            if fusion_output.delta.exited:
                parts.append(f"+{fusion_output.delta.exited} ALIGHTING")
            self._last_event_label = "  |  ".join(parts)
            self._last_event_expires = now + 1.5
            for track_id, _ in self.last_accepted_events:
                self._highlight_tracks[track_id] = now + self._highlight_duration

        return fusion_output

    def annotate_frame(
        self,
        frame,
        fusion_output,
        draw_hint: str = "",
        preview_start: tuple[int, int] | None = None,
        preview_end: tuple[int, int] | None = None,
        highlight_tracks: set[int] | None = None,
        density_heatmap=None,
        side_by_side: bool = False,
    ):
        heatmap = density_heatmap if density_heatmap is not None else getattr(self, "_last_density_heatmap", None)
        return draw_counting_overlay(
            frame,
            self.config.geometry,
            self.last_tracks,
            fusion_output,
            self.occupancy,
            self.entered_total,
            self.exited_total,
            draw_hint,
            self.boundary_segment_start,
            self.boundary_segment_end,
            preview_start,
            preview_end,
            highlight_tracks,
            density_heatmap=heatmap,
            side_by_side=side_by_side,
            event_label=self._last_event_label if time.monotonic() < self._last_event_expires else "",
            initial_occupancy=self.initial_occupancy,
        )

    def _apply_drawn_boundary(self, start: tuple[int, int], end: tuple[int, int]) -> None:
        x1, y1 = start
        x2, y2 = end
        min_x, max_x = min(x1, x2), max(x1, x2)
        min_y, max_y = min(y1, y2), max(y1, y2)
        if min_x == max_x:
            max_x = min(self.config.geometry.frame_width - 1, min_x + 10)
        if min_y == max_y:
            max_y = min(self.config.geometry.frame_height - 1, min_y + 10)

        self.boundary_segment_start = (min_x, min_y)
        self.boundary_segment_end = (max_x, max_y)

        # Set the rectangular zone on the counter
        self.counter.set_zone(float(min_x), float(min_y), float(max_x), float(max_y))

        # Keep config in sync for visualization and density slicing
        self.config.geometry.zone_x1 = min_x
        self.config.geometry.zone_y1 = min_y
        self.config.geometry.zone_x2 = max_x
        self.config.geometry.zone_y2 = max_y
        self.config.geometry.buffer_top_y = min_y
        self.config.geometry.buffer_bottom_y = max_y

    def _shift_boundary(self, delta_y: int) -> None:
        frame_h = max(2, self.config.geometry.frame_height)
        current_y = self.counter.crossing_y
        new_y = max(0, min(frame_h - 1, int(current_y) + delta_y))
        self.counter.set_crossing_y(float(new_y))

        zx1, zy1, zx2, zy2 = self.config.geometry.zone_box
        new_zy1 = max(0, min(frame_h - 1, zy1 + delta_y))
        new_zy2 = max(0, min(frame_h - 1, zy2 + delta_y))
        self.config.geometry.zone_y1 = new_zy1
        self.config.geometry.zone_y2 = new_zy2
        self.config.geometry.buffer_top_y = new_zy1
        self.config.geometry.buffer_bottom_y = new_zy2
        self.boundary_segment_start = (zx1, new_zy1)
        self.boundary_segment_end = (zx2, new_zy2)
        self.counter.set_zone(float(zx1), float(new_zy1), float(zx2), float(new_zy2))

    def _rotate_boundary(self, delta_degrees: float, absolute: bool = False) -> None:
        if absolute:
            self.counter.set_zone_angle(delta_degrees)
            self.config.geometry.zone_angle = delta_degrees
        else:
            new_angle = self.counter.rotate_zone(delta_degrees)
            self.config.geometry.zone_angle = new_angle
        print(f"Zone rotation: {self.config.geometry.zone_angle:+.1f}°")

    def _save_boundary(self, config_path: str | Path) -> None:
        """Persist current zone geometry to the TOML config file."""
        path = Path(config_path)
        if not path.exists():
            print(f"Config file not found: {path}")
            return

        try:
            try:
                import tomllib
            except ModuleNotFoundError:  # pragma: no cover
                import tomli as tomllib  # type: ignore

            with path.open("rb") as fh:
                data = tomllib.load(fh)
        except Exception:
            data = {}

        geo = data.setdefault("geometry", {})
        geo["zone_x1"] = self.config.geometry.zone_x1
        geo["zone_y1"] = self.config.geometry.zone_y1
        geo["zone_x2"] = self.config.geometry.zone_x2
        geo["zone_y2"] = self.config.geometry.zone_y2
        geo["zone_angle"] = round(self.config.geometry.zone_angle, 1)
        geo["buffer_top_y"] = self.config.geometry.buffer_top_y
        geo["buffer_bottom_y"] = self.config.geometry.buffer_bottom_y
        geo["interior_side"] = self.config.geometry.interior_side


        # Write back using basic TOML formatting (avoid external dependency)
        lines = []
        for section_name, section_data in data.items():
            if isinstance(section_data, dict):
                lines.append(f"[{section_name}]")
                for key, value in section_data.items():
                    if isinstance(value, str):
                        lines.append(f'{key} = "{value}"')
                    elif isinstance(value, bool):
                        lines.append(f"{key} = {'true' if value else 'false'}")
                    else:
                        lines.append(f"{key} = {value}")
                lines.append("")

        path.write_text("\n".join(lines), encoding="utf-8")
        print(f"Saved zone boundary config to {path}")



def _cv2():
    try:
        import cv2
    except ImportError as exc:  # pragma: no cover
        raise RuntimeError("opencv-python is required for video capture") from exc
    return cv2
