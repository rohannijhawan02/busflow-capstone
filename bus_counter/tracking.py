import math
from dataclasses import dataclass

from bus_counter.config import TrackingConfig
from bus_counter.schemas import Detection, Track


@dataclass(frozen=True)
class _Match:
    track_id: int
    detection_index: int
    score: float


class LightweightByteTracker:
    """A robust motion-predictive ByteTrack tracker for overhead passenger counting.

    Features:
    - Constant-velocity motion prediction when detections are temporarily occluded.
    - Combined IoU + Euclidean centroid distance matching for fast-moving small heads.
    - Smooth lost-frame tolerance (up to 4 frames) so tracks don't vanish on single-frame drops.
    """

    def __init__(self, config: TrackingConfig, min_hits: int | None = None, max_history: int = 25):
        self.config = config
        self.min_hits = getattr(config, "min_hits", 2) if min_hits is None else min_hits
        self.max_history = max_history
        self._next_id = 1
        self._tracks: dict[int, Track] = {}
        self._hits: dict[int, int] = {}
        self._velocities: dict[int, tuple[float, float]] = {}

    def update(self, detections: list[Detection]) -> list[Track]:
        # 1. Age existing tracks and predict forward motion for lost tracks
        for track_id, track in self._tracks.items():
            track.age += 1
            track.lost_frames += 1
            if track.lost_frames > 0:
                vx, vy = self._velocities.get(track_id, (0.0, 0.0))
                # Predict forward position
                x1, y1, x2, y2 = track.bbox
                track.bbox = (x1 + vx, y1 + vy, x2 + vx, y2 + vy)

        min_sz = getattr(self.config, "min_box_size", 20)
        valid_dets = [
            d for d in detections
            if (d.bbox[2] - d.bbox[0]) >= min_sz and (d.bbox[3] - d.bbox[1]) >= min_sz
        ]

        high = [det for det in valid_dets if det.score >= self.config.track_high_threshold]
        low = [
            det
            for det in valid_dets
            if self.config.track_low_threshold <= det.score < self.config.track_high_threshold
        ]

        # 2. Match high-confidence detections
        unmatched_track_ids = set(self._tracks.keys())
        used_high = self._associate(high, unmatched_track_ids)

        # 3. Match low-confidence detections to keep occluded tracks alive
        unmatched_track_ids = {
            tid for tid in unmatched_track_ids if self._tracks[tid].lost_frames > 0
        }
        self._associate(low, unmatched_track_ids)

        # 4. Initialize new tracks for unmatched high-confidence detections
        for index, detection in enumerate(high):
            if index not in used_high and detection.score >= self.config.new_track_threshold:
                self._create_track(detection)

        # 5. Prune stale tracks
        stale = [
            track_id
            for track_id, track in self._tracks.items()
            if track.lost_frames > self.config.track_buffer_frames
        ]
        for track_id in stale:
            del self._tracks[track_id]
            self._hits.pop(track_id, None)
            self._velocities.pop(track_id, None)

        # 6. Deduplicate active tracks (suppress nested duplicate tracks on same person)
        active_tids = [
            tid
            for tid, track in self._tracks.items()
            if track.lost_frames <= 3 and self._hits.get(tid, 0) >= self.min_hits
        ]
        suppressed: set[int] = set()
        for i in range(len(active_tids)):
            tid1 = active_tids[i]
            if tid1 in suppressed:
                continue
            t1 = self._tracks[tid1]
            for j in range(i + 1, len(active_tids)):
                tid2 = active_tids[j]
                if tid2 in suppressed:
                    continue
                t2 = self._tracks[tid2]
                c_dist = math.hypot(t1.centroid[0] - t2.centroid[0], t1.centroid[1] - t2.centroid[1])
                containment = _calc_containment(t1.bbox, t2.bbox)
                small_width = min(t1.bbox[2] - t1.bbox[0], t2.bbox[2] - t2.bbox[0])
                overlap = iou(t1.bbox, t2.bbox)
                if overlap >= 0.80 or (containment >= 0.92 and c_dist < 0.25 * small_width):
                    if self._hits.get(tid1, 0) >= self._hits.get(tid2, 0):
                        suppressed.add(tid2)
                    else:
                        suppressed.add(tid1)

        for tid in suppressed:
            del self._tracks[tid]
            self._hits.pop(tid, None)
            self._velocities.pop(tid, None)

        # 7. Return active/recently seen confirmed tracks (lost_frames <= 3 for smooth visual display)
        return [
            track
            for track_id, track in self._tracks.items()
            if track.lost_frames <= 3 and self._hits.get(track_id, 0) >= self.min_hits
        ]

    def _associate(self, detections: list[Detection], candidate_track_ids: set[int]) -> set[int]:
        matches: list[_Match] = []
        for track_id in candidate_track_ids:
            track = self._tracks[track_id]
            tcx, tcy = track.centroid
            for det_index, detection in enumerate(detections):
                dcx, dcy = detection.centroid
                dist = math.hypot(tcx - dcx, tcy - dcy)
                overlap = iou(track.bbox, detection.bbox)

                size = max(track.bbox[2] - track.bbox[0], track.bbox[3] - track.bbox[1],
                           detection.bbox[2] - detection.bbox[0], detection.bbox[3] - detection.bbox[1])
                max_distance = min(110.0, max(20.0, size * 1.25))
                size_ratio = min((track.bbox[2] - track.bbox[0]) / max(detection.bbox[2] - detection.bbox[0], 1),
                                 (detection.bbox[2] - detection.bbox[0]) / max(track.bbox[2] - track.bbox[0], 1))
                if size_ratio < 0.45:
                    continue
                if overlap >= self.config.match_iou_threshold:
                    match_score = overlap + 0.5
                    matches.append(_Match(track_id, det_index, match_score))
                elif dist <= max_distance:
                    dist_score = max(0.0, 1.0 - (dist / max_distance))
                    matches.append(_Match(track_id, det_index, dist_score))

        used_tracks: set[int] = set()
        used_detections: set[int] = set()
        for match in sorted(matches, key=lambda item: item.score, reverse=True):
            if match.track_id in used_tracks or match.detection_index in used_detections:
                continue
            self._update_track(match.track_id, detections[match.detection_index])
            used_tracks.add(match.track_id)
            used_detections.add(match.detection_index)

        return used_detections

    def _create_track(self, detection: Detection) -> None:
        track = Track(
            track_id=self._next_id,
            bbox=detection.bbox,
            score=detection.score,
            history=[detection.centroid],
        )
        self._tracks[self._next_id] = track
        self._hits[self._next_id] = 1
        self._velocities[self._next_id] = (0.0, 0.0)
        self._next_id += 1

    def _update_track(self, track_id: int, detection: Detection) -> None:
        track = self._tracks[track_id]
        if track.history:
            prev_cx, prev_cy = track.history[-1]
            new_cx, new_cy = detection.centroid
            # Exponentially smoothed velocity
            new_vx = new_cx - prev_cx
            new_vy = new_cy - prev_cy
            old_vx, old_vy = self._velocities.get(track_id, (0.0, 0.0))
            self._velocities[track_id] = (
                0.6 * new_vx + 0.4 * old_vx,
                0.6 * new_vy + 0.4 * old_vy,
            )

        track.bbox = detection.bbox
        track.score = detection.score
        track.lost_frames = 0
        self._hits[track_id] = self._hits.get(track_id, 0) + 1
        track.history.append(detection.centroid)
        if len(track.history) > self.max_history:
            track.history = track.history[-self.max_history:]


def iou(a: tuple[float, float, float, float], b: tuple[float, float, float, float]) -> float:
    ax1, ay1, ax2, ay2 = a
    bx1, by1, bx2, by2 = b
    x1 = max(ax1, bx1)
    y1 = max(ay1, by1)
    x2 = min(ax2, bx2)
    y2 = min(ay2, by2)
    inter_w = max(0.0, x2 - x1)
    inter_h = max(0.0, y2 - y1)
    intersection = inter_w * inter_h
    if intersection <= 0.0:
        return 0.0
    area_a = max(0.0, ax2 - ax1) * max(0.0, ay2 - ay1)
    area_b = max(0.0, bx2 - bx1) * max(0.0, by2 - by1)
    union = area_a + area_b - intersection
    return intersection / union if union > 0.0 else 0.0


def _calc_containment(a: tuple[float, float, float, float], b: tuple[float, float, float, float]) -> float:
    ax1, ay1, ax2, ay2 = a
    bx1, by1, bx2, by2 = b
    inter_w = max(0.0, min(ax2, bx2) - max(ax1, bx1))
    inter_h = max(0.0, min(ay2, by2) - max(ay1, by1))
    inter = inter_w * inter_h
    if inter <= 0.0:
        return 0.0
    min_area = min((ax2 - ax1) * (ay2 - ay1), (bx2 - bx1) * (by2 - by1))
    return inter / min_area if min_area > 0 else 0.0
