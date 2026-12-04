from __future__ import annotations

from dataclasses import dataclass, field
from enum import Enum
from typing import Optional

import numpy as np


class Zone(str, Enum):
    EXTERIOR = "exterior"
    BUFFER = "buffer"
    INTERIOR = "interior"
    UNKNOWN = "unknown"


@dataclass(frozen=True)
class Detection:
    bbox: tuple[float, float, float, float]
    score: float
    class_id: int = 0
    embedding: Optional[np.ndarray] = None

    @property
    def centroid(self) -> tuple[float, float]:
        x1, y1, x2, y2 = self.bbox
        return ((x1 + x2) * 0.5, (y1 + y2) * 0.5)


@dataclass
class Track:
    track_id: int
    bbox: tuple[float, float, float, float]
    score: float
    age: int = 0
    lost_frames: int = 0
    history: list[tuple[float, float]] = field(default_factory=list)

    @property
    def centroid(self) -> tuple[float, float]:
        x1, y1, x2, y2 = self.bbox
        return ((x1 + x2) * 0.5, (y1 + y2) * 0.5)


@dataclass(frozen=True)
class ModelOutput:
    detections: list[Detection]
    density_heatmap: np.ndarray
    density_available: bool = True


@dataclass(frozen=True)
class CountDelta:
    entered: int = 0
    exited: int = 0

    @property
    def net_delta(self) -> int:
        return self.entered - self.exited

    def __add__(self, other: "CountDelta") -> "CountDelta":
        return CountDelta(
            entered=self.entered + other.entered,
            exited=self.exited + other.exited,
        )


@dataclass(frozen=True)
class DensityFlowResult:
    doorway_mass: float
    estimated_people: float
    vertical_flow_pixels: float
    congested: bool
    flow_grid: Optional[np.ndarray] = None
    visible_people: float = 0.0
    inward_flow_pixels: float = 0.0
    density_inflow: float = 0.0
    density_outflow: float = 0.0
    flow_available: bool = False
    density_entered_estimate: float = 0.0
    density_exited_estimate: float = 0.0


@dataclass(frozen=True)
class FusionOutput:
    delta: CountDelta
    mode: str
    doorway_mass: float
    estimated_people: float
    vertical_flow_pixels: float
    flow_grid: Optional[np.ndarray] = None
    visible_people: float = 0.0
    inward_flow_pixels: float = 0.0
    density_inflow: float = 0.0
    density_outflow: float = 0.0
    flow_available: bool = False
    density_entered_estimate: float = 0.0
    density_exited_estimate: float = 0.0
    accepted_event_ids: Optional[tuple[int, ...]] = None
    event_head_masses: dict[int, float] = field(default_factory=dict)
    event_supported_observations: dict[int, int] = field(default_factory=dict)

    def as_payload(self, occupancy: int) -> dict[str, object]:
        return {
            "entered": self.delta.entered,
            "exited": self.delta.exited,
            "net_delta": self.delta.net_delta,
            "occupancy": occupancy,
            "mode": self.mode,
            "doorway_mass": round(self.doorway_mass, 3),
            "estimated_people": round(self.estimated_people, 3),
            "vertical_flow_pixels": round(self.vertical_flow_pixels, 3),
            "density_visible_people": round(self.visible_people, 3),
            "density_inward_flow_pixels": round(self.inward_flow_pixels, 3),
            "density_inflow": round(self.density_inflow, 4),
            "density_outflow": round(self.density_outflow, 4),
            "density_flow_available": self.flow_available,
            "density_entered_estimate": round(self.density_entered_estimate,3),
            "density_exited_estimate": round(self.density_exited_estimate,3),
        }
