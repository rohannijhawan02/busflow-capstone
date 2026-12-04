from __future__ import annotations

import numpy as np
import pytest

from bus_counter.config import GeometryConfig
from bus_counter.schemas import CountDelta, FusionOutput, Track
from bus_counter.visualization import draw_counting_overlay


def test_draw_counting_overlay():
    frame = np.zeros((720, 1280, 3), dtype=np.uint8)
    geometry = GeometryConfig(
        frame_width=1280,
        frame_height=720,
        buffer_top_y=300,
        buffer_bottom_y=400,
        interior_side="above",
    )
    tracks = [
        Track(
            track_id=1,
            bbox=(200.0, 320.0, 260.0, 380.0),
            score=0.85,
            history=[(230.0, 310.0), (230.0, 350.0)],
        )
    ]
    output = FusionOutput(
        delta=CountDelta(entered=1, exited=0),
        mode="discrete_tracking_validated",
        doorway_mass=150.0,
        estimated_people=1.2,
        vertical_flow_pixels=-2.5,
    )

    annotated = draw_counting_overlay(
        frame=frame,
        geometry=geometry,
        tracks=tracks,
        output=output,
        occupancy=1,
        entered_total=1,
        exited_total=0,
        boundary_segment_start=(100, 350),
        boundary_segment_end=(1100, 350),
        preview_start=None,
        preview_end=None,
        highlight_tracks={1},
    )

    assert annotated.shape == (720, 1280, 3)
    assert annotated.dtype == np.uint8
    # Frame should contain drawn overlay pixels
    assert np.any(annotated > 0)
