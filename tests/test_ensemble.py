from __future__ import annotations

import numpy as np
import pytest

from bus_counter.config import EnsembleConfig, ModelConfig
from bus_counter.models import (
    CombinedYoloDensityEngine,
    EnsembleDetectionEngine,
    MTYoloEngine,
    non_max_suppression_boxes,
    weighted_boxes_fusion,
)
from bus_counter.schemas import Detection, ModelOutput


class DummyDetector(MTYoloEngine):
    def __init__(self, detections: list[Detection]):
        self.detections = detections

    def infer(self, frame_bgr: np.ndarray) -> ModelOutput:
        h, w = frame_bgr.shape[:2]
        return ModelOutput(
            detections=self.detections,
            density_heatmap=np.zeros((h, w), dtype=np.float32),
            density_available=False,
        )


class DummyDensityEngine:
    def __init__(self, heatmap: np.ndarray):
        self.heatmap = heatmap

    def estimate_density(self, frame_bgr: np.ndarray) -> np.ndarray:
        return self.heatmap


def test_non_max_suppression():
    boxes = [
        (10.0, 10.0, 50.0, 50.0),
        (12.0, 12.0, 52.0, 52.0),  # High overlap with box 0
        (100.0, 100.0, 150.0, 150.0),  # Disjoint
    ]
    scores = [0.9, 0.7, 0.85]
    class_ids = [0, 0, 0]

    kept = non_max_suppression_boxes(boxes, scores, class_ids, iou_threshold=0.45)
    assert len(kept) == 2
    assert kept[0].score == 0.9
    assert kept[1].score == 0.85


def test_weighted_boxes_fusion_consensus():
    det1 = [Detection(bbox=(10.0, 10.0, 50.0, 50.0), score=0.8, class_id=0)]
    det2 = [Detection(bbox=(12.0, 12.0, 52.0, 52.0), score=0.7, class_id=0)]

    fused = weighted_boxes_fusion(
        detection_lists=[det1, det2],
        weights=[0.6, 0.4],
        iou_threshold=0.45,
        consensus_boost=1.15,
    )

    assert len(fused) == 1
    # Average bbox should be between (10,10,50,50) and (12,12,52,52)
    assert 10.0 < fused[0].bbox[0] < 12.0
    # Consensus boost should elevate confidence
    assert fused[0].score > 0.8


def test_ensemble_detection_engine_with_density_peaks():
    primary = DummyDetector([Detection(bbox=(20.0, 20.0, 60.0, 60.0), score=0.75, class_id=0)])
    aux = DummyDetector([Detection(bbox=(22.0, 22.0, 62.0, 62.0), score=0.65, class_id=0)])

    # Density heatmap with a peak at (40, 40)
    heatmap = np.zeros((100, 100), dtype=np.float32)
    heatmap[40, 40] = 5.0

    density_engine = DummyDensityEngine(heatmap)
    cfg = EnsembleConfig(
        enabled=True,
        primary_weight=0.65,
        auxiliary_weight=0.35,
        use_density_guidance=True,
        consensus_boost=1.15,
    )

    ensemble = EnsembleDetectionEngine(
        primary_detector=primary,
        auxiliary_detector=aux,
        density_engine=density_engine,
        config=cfg,
    )

    frame = np.zeros((100, 100, 3), dtype=np.uint8)
    output = ensemble.infer(frame)

    assert output.density_available is True
    assert output.density_heatmap.shape == (100, 100)
    assert len(output.detections) >= 1
    # Detection confidence boosted
    assert output.detections[0].score >= 0.75


def test_combined_yolo_density_engine():
    yolo = DummyDetector([Detection(bbox=(10.0, 10.0, 30.0, 30.0), score=0.85, class_id=0)])
    heatmap = np.ones((100, 100), dtype=np.float32) * 2.0
    dense = DummyDensityEngine(heatmap)

    engine = CombinedYoloDensityEngine(yolo, dense)
    frame = np.zeros((100, 100, 3), dtype=np.uint8)
    out = engine.infer(frame)

    assert len(out.detections) == 1
    assert out.density_available is True
    assert np.allclose(out.density_heatmap, heatmap)


def test_density_peaks_do_not_become_fake_tracks():
    # Empty primary and aux detectors
    primary = DummyDetector([])
    aux = DummyDetector([])

    # Density heatmap with a distinct peak
    heatmap = np.zeros((100, 100), dtype=np.float32)
    heatmap[50, 50] = 2.0

    dense = DummyDensityEngine(heatmap)
    cfg = EnsembleConfig(
        enabled=True,
        primary_weight=0.55,
        auxiliary_weight=0.20,
        density_weight=0.50,
        use_density_guidance=True,
        density_peak_threshold=0.1,
        density_peak_box_size=30,
    )

    ensemble = EnsembleDetectionEngine(
        primary_detector=primary,
        auxiliary_detector=aux,
        density_engine=dense,
        config=cfg,
    )

    frame = np.zeros((100, 100, 3), dtype=np.uint8)
    output = ensemble.infer(frame)

    assert output.detections == []
