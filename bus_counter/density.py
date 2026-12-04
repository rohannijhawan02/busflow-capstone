from __future__ import annotations

import math
from collections import deque

import numpy as np

from bus_counter.config import DensityConfig, GeometryConfig
from bus_counter.schemas import CountDelta, DensityFlowResult



class DensityFlowEstimator:
    def __init__(self, geometry: GeometryConfig, config: DensityConfig):
        self.geometry = geometry
        self.config = config
        self._previous_heatmap: np.ndarray | None = None
        self._previous_gray: np.ndarray | None = None
        self._entered_estimate = 0.0
        self._exited_estimate = 0.0
        self._geometry_key = None

    def reset(self):
        self._previous_heatmap = None
        self._previous_gray = None
        self._entered_estimate = 0.0
        self._exited_estimate = 0.0

    def update(self, heatmap: np.ndarray, frame_bgr: np.ndarray | None = None) -> DensityFlowResult:
        """Estimate visible counts and fractional gate flux from density and RGB.

        Flux is an independent continuous estimate, not an integer crossing
        event and not added to tracked counts. Its accuracy depends on both
        density localization and optical flow, and must be benchmarked per camera.
        """
        cv2 = _cv2()
        geometry_key = (*self.geometry.zone_box,self.geometry.zone_angle,self.geometry.interior_side)
        if geometry_key != self._geometry_key:
            self.reset()
            self._geometry_key = geometry_key
        density = np.asarray(heatmap, dtype=np.float32)
        if density.ndim != 2 or not np.all(np.isfinite(density)):
            raise ValueError('Density must be a finite two-dimensional map')
        density = np.clip(density, 0, None)
        mask = np.zeros(density.shape, dtype=np.uint8)
        corners = np.round(self.geometry.rotated_polygon_corners).astype(np.int32)
        cv2.fillConvexPoly(mask, corners, 1)
        weights = density * mask
        mass = float(weights.sum())
        estimated_people = mass / max(self.config.person_density_mass, 1e-6)
        vertical_flow = 0.0
        flow_grid = None
        inward_flow = inflow = outflow = 0.0
        if frame_bgr is not None:
            if frame_bgr.shape[:2] != density.shape:
                raise ValueError('RGB frame and density map must have matching dimensions')
            h, w = density.shape
            scale = min(1.0, 640 / max(h, w))
            size = (max(16, round(w * scale)), max(16, round(h * scale)))
            gray = cv2.resize(cv2.cvtColor(frame_bgr, cv2.COLOR_BGR2GRAY), size)
            if (self._previous_gray is not None and self._previous_gray.shape == gray.shape
                    and self._previous_heatmap is not None and self._previous_heatmap.shape == density.shape):
                small = cv2.calcOpticalFlowFarneback(
                    self._previous_gray, gray, None, .5, 3, 21, 3, 7, 1.5, 0)
                flow = cv2.resize(small, (w, h))
                flow[..., 0] *= w / size[0]
                flow[..., 1] *= h / size[1]
                normal, tangent, half_length = self._gate_axes()
                if mass > 1e-7:
                    vertical_flow = float((flow[..., 1] * weights).sum() / mass)
                    inward_flow = float(((flow[..., 0] * normal[0] + flow[..., 1] * normal[1]) * weights).sum() / mass)
                # Average densities across the time interval before integrating
                # rho * velocity across the finite centerline of the door.
                inflow, outflow = self._gate_flux(
                    (density + self._previous_heatmap) * .5, flow, normal, tangent, half_length)
                flow_grid = flow * mask[..., None]
            self._previous_gray = gray
        else:
            self._previous_gray = None
        self._previous_heatmap = density.copy()
        self._entered_estimate += inflow
        self._exited_estimate += outflow
        return DensityFlowResult(
            doorway_mass=mass,
            estimated_people=estimated_people,
            vertical_flow_pixels=vertical_flow,
            congested=estimated_people >= self.config.congestion_people_threshold,
            flow_grid=flow_grid,
            visible_people=float(density.sum()) / max(self.config.person_density_mass, 1e-6),
            inward_flow_pixels=inward_flow,
            density_inflow=inflow,
            density_outflow=outflow,
            flow_available=flow_grid is not None,
            density_entered_estimate=self._entered_estimate,
            density_exited_estimate=self._exited_estimate,
        )

    def _gate_axes(self):
        angle = math.radians(self.geometry.zone_angle)
        x_axis = np.array([math.cos(angle), math.sin(angle)])
        y_axis = np.array([-math.sin(angle), math.cos(angle)])
        x1,y1,x2,y2 = self.geometry.zone_box
        side = self.geometry.interior_side.lower()
        if side in ('left','right'):
            return (x_axis if side == 'right' else -x_axis), y_axis, (y2-y1)/2
        return (y_axis if side == 'below' else -y_axis), x_axis, (x2-x1)/2

    def _gate_flux(self, density, flow, normal, tangent, half_length):
        if half_length <= 0:
            return 0.0, 0.0
        cv2 = _cv2()
        x1,y1,x2,y2 = self.geometry.zone_box
        length = 2 * half_length
        count = max(2, int(math.ceil(length)))
        # Sample at midpoints of one-pixel line segments.
        offsets = (np.arange(count) + .5) * length / count - half_length
        map_x = ((x1+x2)/2 + offsets*tangent[0]).astype(np.float32)[None,:]
        map_y = ((y1+y2)/2 + offsets*tangent[1]).astype(np.float32)[None,:]
        rho = cv2.remap(density,map_x,map_y,cv2.INTER_LINEAR,borderMode=cv2.BORDER_CONSTANT)
        vx = cv2.remap(flow[...,0],map_x,map_y,cv2.INTER_LINEAR,borderMode=cv2.BORDER_CONSTANT)
        vy = cv2.remap(flow[...,1],map_x,map_y,cv2.INTER_LINEAR,borderMode=cv2.BORDER_CONSTANT)
        inward = vx*normal[0] + vy*normal[1]
        units = length / count / max(self.config.person_density_mass,1e-6)
        return float((rho*np.maximum(inward,0)).sum()*units), float((rho*np.maximum(-inward,0)).sum()*units)


class DensityTrackValidator:
    def __init__(self, config: DensityConfig, geometry: GeometryConfig | None = None):
        self.config = config
        self.geometry = geometry
        self.reset()

    def reset(self):
        self._history = {}
        self._previous_tracks = {}
        self._frame_index = -1
        self._geometry_key = None
        self.supported_observations = {}

    def _observe(self, tracks, density, frame_index):
        """Keep bounded evidence only across consecutive observed track identities.

        Gaps beyond the configured limit, inconsistent age, large box jumps,
        source discontinuities and geometry edits discard evidence. This cannot detect
        a smooth identity switch between overlapping people; it remains opt-in.
        """
        key = (density.shape, *((*self.geometry.zone_box, self.geometry.zone_angle,
                                self.geometry.interior_side) if self.geometry else ()))
        step = self._frame_index + 1 if frame_index is None else frame_index
        if key != self._geometry_key or step <= self._frame_index or step > self._frame_index + 1:
            self.reset()
        self._geometry_key = key
        self._frame_index = step
        current = {t.track_id: t for t in tracks if t.lost_frames == 0}
        for track_id in list(self._history):
            previous = self._previous_tracks.get(track_id)
            gap = step - previous[2] - int(track_id in current) if previous else step + 1
            if gap > self.config.validator_max_gap_frames:
                del self._history[track_id]
                self._previous_tracks.pop(track_id, None)
        h, w = density.shape
        masses = {}
        for track_id, track in current.items():
            previous = self._previous_tracks.get(track_id)
            if previous is not None:
                age, box, previous_step = previous
                cx, cy = track.centroid
                px, py = (box[0] + box[2]) / 2, (box[1] + box[3]) / 2
                scale = max(1, min(box[2] - box[0], box[3] - box[1],
                                   track.bbox[2] - track.bbox[0], track.bbox[3] - track.bbox[1]))
                elapsed = step - previous_step
                if track.age - age != elapsed or math.hypot(cx - px, cy - py) > scale * elapsed:
                    self._history.pop(track_id, None)
            x1, y1, x2, y2 = track.bbox
            left, right = max(0, min(w, math.floor(x1))), max(0, min(w, math.ceil(x2)))
            top, bottom = max(0, min(h, math.floor(y1))), max(0, min(h, math.ceil(y2)))
            mass = float(np.maximum(density[top:bottom, left:right], 0).sum()) / self.config.person_density_mass
            masses[track_id] = mass
            history = self._history.setdefault(track_id, deque())
            history.append((step, mass))
            while history and history[0][0] <= step - self.config.validator_history_frames:
                history.popleft()
        self._previous_tracks.update({tid: (t.age, tuple(t.bbox), step) for tid, t in current.items()})
        self.supported_observations = {
            tid: sum(m >= self.config.validator_min_head_mass for _, m in history)
            for tid, history in self._history.items()
        }
        return masses

    def validate_spatial(self, discrete_delta, events, tracks, heatmap, *, frame_index=None):
        """Use density inside each observed crossing box to validate its event.

        Density does not create tracks or crossings. Checking the individual box
        avoids vetoing a real head after it leaves the door ROI. Nearby people
        remain separate events; no total-count budget is applied.
        """
        if events is None or tracks is None or heatmap is None:
            raise ValueError('Spatial density validation requires crossing events, tracks and a density map')
        if (sum(direction=='entered' for _,direction in events) != discrete_delta.entered or
                sum(direction=='exited' for _,direction in events) != discrete_delta.exited):
            raise ValueError('Crossing events do not match the discrete count delta')
        density=np.asarray(heatmap,dtype=np.float32)
        if density.ndim != 2 or not np.all(np.isfinite(density)):
            raise ValueError('Spatial validation requires a finite 2D density map')
        temporal = self.config.validator_mode == 'temporal'
        observed_masses = self._observe(tracks, density, frame_index) if temporal else {}
        by_id={t.track_id:t for t in tracks}
        accepted=[];masses={};entered=exited=0
        h,w=density.shape
        for track_id,direction in events:
            track=by_id.get(track_id)
            if track is None or track.lost_frames:
                masses[track_id]=0.0
                continue
            x1,y1,x2,y2=track.bbox
            left,right=max(0,min(w,math.floor(x1))),max(0,min(w,math.ceil(x2)))
            top,bottom=max(0,min(h,math.floor(y1))),max(0,min(h,math.ceil(y2)))
            mass=(observed_masses[track_id] if temporal else
                  float(np.maximum(density[top:bottom,left:right],0).sum())/self.config.person_density_mass)
            masses[track_id]=mass
            if (mass >= self.config.validator_min_head_mass or
                    (temporal and self.supported_observations.get(track_id, 0) >= self.config.validator_min_observations)):
                accepted.append(track_id)
                entered+=direction=='entered'
                exited+=direction=='exited'
        return CountDelta(entered=entered,exited=exited),tuple(accepted),masses

    def validate(self, discrete_delta: CountDelta, flow: DensityFlowResult) -> CountDelta:
        if not self.config.validator_enabled:
            return discrete_delta
        if self.geometry is not None and (
            self.geometry.interior_side.lower() in ("left", "right")
            or abs(self.geometry.zone_angle) > 1e-4
        ):
            return discrete_delta
        if discrete_delta.net_delta == 0:
            return discrete_delta

        flow_magnitude = abs(flow.vertical_flow_pixels)
        # Only veto discrete delta if there is strong, confident directional density flow in the opposite direction
        if flow_magnitude >= self.config.validator_directional_flow_pixels and flow_magnitude > 2.0:
            interior_above = self.geometry is None or self.geometry.interior_side.lower() != "below"
            if interior_above:
                expected_sign = 1 if flow.vertical_flow_pixels < 0 else -1
            else:
                expected_sign = 1 if flow.vertical_flow_pixels > 0 else -1
            if discrete_delta.net_delta * expected_sign < 0:
                return CountDelta()

        return discrete_delta


def _cv2():
    try:
        import cv2
    except ImportError as exc:  # pragma: no cover
        raise RuntimeError("opencv-python is required for density optical flow") from exc
    return cv2
