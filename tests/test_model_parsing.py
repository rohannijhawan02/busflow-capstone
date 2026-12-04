import numpy as np
from types import SimpleNamespace

from bus_counter.config import ModelConfig
from bus_counter.models import OnnxMTYoloEngine


def test_onnx_static_input_size_overrides_runtime_config(monkeypatch):
    class FakeSession:
        def get_inputs(self):
            return [SimpleNamespace(name="images", shape=[1, 3, 416, 416])]

        def get_outputs(self):
            return [SimpleNamespace(name="output0")]

    monkeypatch.setattr(OnnxMTYoloEngine, "_load_session", staticmethod(lambda _path, _threads: FakeSession()))
    engine = OnnxMTYoloEngine("unused.onnx", ModelConfig(input_width=640, input_height=640))
    assert (engine.config.input_width, engine.config.input_height) == (416, 416)


def test_onnx_raw_yolo_output_is_not_treated_as_xyxy():
    engine = OnnxMTYoloEngine.__new__(OnnxMTYoloEngine)
    engine.config = ModelConfig(input_width=640, input_height=640, confidence_threshold=0.2)
    engine._letterbox_scale = 1.0
    engine._letterbox_pad = (0, 0)
    # Typical export shape is (1, 5, N), with one class and xywh coordinates.
    raw = np.zeros((1, 5, 100), dtype=np.float32)
    raw[0, :, 0] = (100, 150, 40, 60, 0.9)
    detections = engine._parse_detections(raw, 640, 640)
    assert len(detections) == 1
    assert detections[0].bbox == (80.0, 120.0, 120.0, 180.0)


def test_onnx_letterbox_unprojects_rectangular_frame():
    engine = OnnxMTYoloEngine.__new__(OnnxMTYoloEngine)
    engine.config = ModelConfig(input_width=640, input_height=640)
    frame = np.zeros((360, 640, 3), dtype=np.uint8)
    engine._preprocess(frame)
    # 140 px of vertical padding: network y=240 maps to source y=100.
    boxes = np.array([[200, 220, 240, 260, 0.9, 0]], dtype=np.float32)
    detections = engine._parse_detections(boxes, 640, 360)
    assert detections[0].bbox == (200.0, 80.0, 240.0, 120.0)
