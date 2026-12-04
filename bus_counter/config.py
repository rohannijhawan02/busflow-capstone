from __future__ import annotations

from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

try:
    import tomllib
except ModuleNotFoundError:  # pragma: no cover
    import tomli as tomllib  # type: ignore


@dataclass
class GeometryConfig:
    frame_width: int = 1280
    frame_height: int = 720
    buffer_top_y: int = 330
    buffer_bottom_y: int = 390
    interior_side: str = "above"
    zone_x1: int = 0
    zone_y1: int | None = None
    zone_x2: int | None = None
    zone_y2: int | None = None
    allow_inferred_origin: bool = False
    require_frame_size: bool = False

    def __post_init__(self) -> None:
        if self.zone_y1 is None:
            self.zone_y1 = self.buffer_top_y
        if self.zone_y2 is None:
            self.zone_y2 = self.buffer_bottom_y
        if self.zone_x2 is None:
            self.zone_x2 = self.frame_width
        if self.require_frame_size:
            x1, y1, x2, y2 = self.zone_box
            if not (0 <= x1 < x2 <= self.frame_width and 0 <= y1 < y2 <= self.frame_height):
                raise ValueError("Doorway zone must fit inside the calibrated frame")
            if self.interior_side not in ("above", "below", "left", "right"):
                raise ValueError("interior_side must be above, below, left, or right")

    zone_angle: float = 0.0

    @property
    def zone_box(self) -> tuple[int, int, int, int]:
        """Returns normalized (min_x, min_y, max_x, max_y)."""
        x1 = min(self.zone_x1, self.zone_x2)
        x2 = max(self.zone_x1, self.zone_x2)
        y1 = min(self.zone_y1, self.zone_y2)
        y2 = max(self.zone_y1, self.zone_y2)
        return (x1, y1, x2, y2)

    @property
    def rotated_polygon_corners(self) -> list[tuple[float, float]]:
        """Returns 4 corners (top-left, top-right, bottom-right, bottom-left) in image coordinates."""
        import math
        x1, y1, x2, y2 = self.zone_box
        cx = (x1 + x2) / 2.0
        cy = (y1 + y2) / 2.0
        w = max(10.0, float(x2 - x1))
        h = max(10.0, float(y2 - y1))
        half_w = w / 2.0
        half_h = h / 2.0

        rad = math.radians(self.zone_angle)
        cos_a = math.cos(rad)
        sin_a = math.sin(rad)

        local_corners = [
            (-half_w, -half_h),
            (half_w, -half_h),
            (half_w, half_h),
            (-half_w, half_h),
        ]

        return [
            (cx + lx * cos_a - ly * sin_a, cy + lx * sin_a + ly * cos_a)
            for lx, ly in local_corners
        ]




@dataclass(frozen=True)
class PreprocessConfig:
    enable_clahe: bool = False
    clahe_clip_limit: float = 2.0
    clahe_tile_grid: int = 8
    gamma: float = 1.0


@dataclass(frozen=True)
class ModelConfig:
    input_width: int = 640
    input_height: int = 640
    detection_output: str = "detections"
    density_output: str = "density"
    confidence_threshold: float = 0.18
    iou_threshold: float = 0.45
    detection_target: str = "head"
    inference_threads: int = 0

    def __post_init__(self):
        if self.detection_target not in ("head", "person"):
            raise ValueError("detection_target must be 'head' or 'person'")
        if self.inference_threads < 0:
            raise ValueError("inference_threads must be nonnegative")


@dataclass(frozen=True)
class TrackingConfig:
    track_high_threshold: float = 0.25
    track_low_threshold: float = 0.15
    new_track_threshold: float = 0.25
    match_iou_threshold: float = 0.20
    track_buffer_frames: int = 30
    min_hits: int = 2
    min_box_size: int = 25




@dataclass(frozen=True)
class DensityConfig:
    congestion_people_threshold: float = 3.0
    person_density_mass: float = 1.0
    min_flow_pixels: float = 1.0
    flow_pixels_per_person: float = 18.0
    validator_enabled: bool = False
    validator_min_people: float = 0.25
    validator_min_flow_pixels: float = 0.50
    validator_directional_flow_pixels: float = 1.0
    validator_mode: str = "directional"
    validator_min_head_mass: float = 0.25
    validator_history_frames: int = 12
    validator_min_observations: int = 2
    validator_max_gap_frames: int = 0

    def __post_init__(self):
        if self.validator_mode not in ("directional", "spatial", "temporal"):
            raise ValueError("Density validator_mode must be directional, spatial or temporal")
        if self.validator_min_head_mass <= 0 or self.person_density_mass <= 0:
            raise ValueError("Density head mass settings must be positive")
        if not 1 <= self.validator_min_observations <= self.validator_history_frames:
            raise ValueError("Density observations must be positive and fit within the history window")
        if not 0 <= self.validator_max_gap_frames < self.validator_history_frames:
            raise ValueError("Density observation gap must be nonnegative and shorter than history")


@dataclass(frozen=True)
class TelemetryConfig:
    emit_interval_seconds: float = 1.0
    mqtt_host: str = ""
    mqtt_port: int = 1883
    mqtt_topic: str = "bus/door/counts"


@dataclass(frozen=True)
class EnsembleConfig:
    enabled: bool = False
    primary_model_path: str = "models/passenger_detector.pt"
    auxiliary_model_path: str = ""
    density_model_path: str = "models/density_head.pt"
    iou_threshold: float = 0.45
    primary_weight: float = 0.55
    auxiliary_weight: float = 0.20
    density_weight: float = 0.25
    use_density_guidance: bool = False
    density_peak_threshold: float = 0.15
    density_peak_box_size: int = 60
    consensus_boost: float = 1.15


@dataclass(frozen=True)
class PipelineConfig:
    geometry: GeometryConfig = field(default_factory=GeometryConfig)
    preprocess: PreprocessConfig = field(default_factory=PreprocessConfig)
    model: ModelConfig = field(default_factory=ModelConfig)
    tracking: TrackingConfig = field(default_factory=TrackingConfig)
    density: DensityConfig = field(default_factory=DensityConfig)
    telemetry: TelemetryConfig = field(default_factory=TelemetryConfig)
    ensemble: EnsembleConfig = field(default_factory=EnsembleConfig)


def _section(data: dict[str, Any], name: str) -> dict[str, Any]:
    value = data.get(name, {})
    if not isinstance(value, dict):
        raise ValueError(f"Config section [{name}] must be a table")
    return value


def load_config(path: str | Path | None = None) -> PipelineConfig:
    if path is None:
        return PipelineConfig()

    config_path = Path(path)
    with config_path.open("rb") as fh:
        data = tomllib.load(fh)

    return PipelineConfig(
        geometry=GeometryConfig(**_section(data, "geometry")),
        preprocess=PreprocessConfig(**_section(data, "preprocess")),
        model=ModelConfig(**_section(data, "model")),
        tracking=TrackingConfig(**_section(data, "tracking")),
        density=DensityConfig(**_section(data, "density")),
        telemetry=TelemetryConfig(**_section(data, "telemetry")),
        ensemble=EnsembleConfig(**_section(data, "ensemble")),
    )
