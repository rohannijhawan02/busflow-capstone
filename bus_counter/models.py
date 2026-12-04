from __future__ import annotations

from dataclasses import replace
from pathlib import Path
from typing import Any

import numpy as np

from bus_counter.config import EnsembleConfig, ModelConfig
from bus_counter.density_training import load_density_checkpoint, prepare_density_image, density_content_bounds
from bus_counter.schemas import Detection, ModelOutput


class MTYoloEngine:
    def infer(self, frame_bgr: np.ndarray) -> ModelOutput:
        raise NotImplementedError


class NullMTYoloEngine(MTYoloEngine):
    """Dry-run engine used before trained weights are available."""

    def infer(self, frame_bgr: np.ndarray) -> ModelOutput:
        height, width = frame_bgr.shape[:2]
        return ModelOutput(
            detections=[],
            density_heatmap=np.zeros((height, width), dtype=np.float32),
            density_available=False,
        )


class OnnxMTYoloEngine(MTYoloEngine):
    """ONNX Runtime engine supporting dual-head MT-YOLO and standard YOLOv8 models."""

    def __init__(self, model_path: str | Path, config: ModelConfig):
        self.config = config
        self.model_path = Path(model_path)
        self.session = self._load_session(self.model_path, config.inference_threads)
        input_shape = self.session.get_inputs()[0].shape
        if len(input_shape) == 4 and isinstance(input_shape[2], int) and isinstance(input_shape[3], int):
            self.config = replace(config, input_height=input_shape[2], input_width=input_shape[3])
        self.input_name = self.session.get_inputs()[0].name
        self.output_names = [output.name for output in self.session.get_outputs()]
        self._letterbox_scale = 1.0
        self._letterbox_pad = (0, 0)

    def infer(self, frame_bgr: np.ndarray) -> ModelOutput:
        original_h, original_w = frame_bgr.shape[:2]
        network_input = self._preprocess(frame_bgr)
        raw_outputs = self.session.run(self.output_names, {self.input_name: network_input})
        output_map = dict(zip(self.output_names, raw_outputs))

        # Check if single output standard YOLO ONNX or dual-head model
        has_density_head = len(raw_outputs) > 1 or self.config.density_output in output_map

        if has_density_head:
            detection_tensor = self._select_output(output_map, raw_outputs, self.config.detection_output, 0)
            density_tensor = self._select_output(output_map, raw_outputs, self.config.density_output, 1)
            detections = self._parse_detections(detection_tensor, original_w, original_h)
            heatmap = self._parse_density(density_tensor, original_w, original_h)
            density_available = True
        else:
            detection_tensor = raw_outputs[0]
            detections = self._parse_detections(detection_tensor, original_w, original_h)
            heatmap = np.zeros((original_h, original_w), dtype=np.float32)
            density_available = False

        return ModelOutput(
            detections=detections,
            density_heatmap=heatmap,
            density_available=density_available,
        )

    def _preprocess(self, frame_bgr: np.ndarray) -> np.ndarray:
        cv2 = _cv2()
        h, w = frame_bgr.shape[:2]
        scale = min(self.config.input_width / w, self.config.input_height / h)
        resized_w, resized_h = round(w * scale), round(h * scale)
        resized = cv2.resize(frame_bgr, (resized_w, resized_h))
        left = (self.config.input_width - resized_w) // 2
        top = (self.config.input_height - resized_h) // 2
        canvas = np.full((self.config.input_height, self.config.input_width, 3), 114, dtype=np.uint8)
        canvas[top:top + resized_h, left:left + resized_w] = resized
        self._letterbox_scale = scale
        self._letterbox_pad = (left, top)
        rgb = cv2.cvtColor(canvas, cv2.COLOR_BGR2RGB)
        normalized = rgb.astype(np.float32) / 255.0
        return np.ascontiguousarray(normalized.transpose(2, 0, 1)[None, ...])

    def _parse_detections(self, tensor: np.ndarray, original_w: int, original_h: int) -> list[Detection]:
        arr = np.asarray(tensor, dtype=np.float32)
        arr = np.squeeze(arr)
        if arr.size == 0:
            return []
        if arr.ndim == 1 and arr.shape[0] == 6:
            arr = arr.reshape(1, 6)

        # Case 1: Postprocessed shape (N, 6) -> [x1, y1, x2, y2, score, class_id]
        if arr.ndim == 2 and arr.shape[-1] == 6 and arr.shape[0] != 6:
            return self._parse_postprocessed_boxes(arr, original_w, original_h)

        # Case 2: Standard YOLOv8 output shape (4 + nc, N) or (N, 4 + nc)
        if arr.ndim == 2:
            if arr.shape[0] < arr.shape[1] and arr.shape[0] <= 85:
                arr = arr.T  # Shape (N, 4 + nc)

            return self._parse_yolov8_raw_boxes(arr, original_w, original_h)

        return []

    def _parse_postprocessed_boxes(self, arr: np.ndarray, original_w: int, original_h: int) -> list[Detection]:
        scale = self._letterbox_scale
        pad_x, pad_y = self._letterbox_pad
        detections: list[Detection] = []
        for row in arr:
            score = float(row[4])
            if score < self.config.confidence_threshold:
                continue
            if int(row[5]) != 0:
                continue
            x1, y1, x2, y2 = row[:4]
            detections.append(
                Detection(
                    bbox=(
                        max(0.0, min(original_w, (float(x1) - pad_x) / scale)),
                        max(0.0, min(original_h, (float(y1) - pad_y) / scale)),
                        max(0.0, min(original_w, (float(x2) - pad_x) / scale)),
                        max(0.0, min(original_h, (float(y2) - pad_y) / scale)),
                    ),
                    score=score,
                    class_id=int(row[5]) if len(row) > 5 else 0,
                )
            )
        return detections

    def _parse_yolov8_raw_boxes(self, arr: np.ndarray, original_w: int, original_h: int) -> list[Detection]:
        # Columns: cx, cy, w, h, class_0_score, [class_1_score, ...]
        boxes: list[tuple[float, float, float, float]] = []
        scores: list[float] = []
        class_ids: list[int] = []

        scale = self._letterbox_scale
        pad_x, pad_y = self._letterbox_pad

        if arr.shape[1] < 5:
            return []
        # Filter anchors in NumPy before converting candidate boxes to Python.
        candidates = arr[np.isfinite(arr[:, 4]) & (arr[:, 4] >= self.config.confidence_threshold)]
        if arr.shape[1] > 5:
            candidates = candidates[np.argmax(candidates[:, 4:], axis=1) == 0]
        for cx, cy, w, h, score in candidates[:, :5]:
            if not np.isfinite([cx, cy, w, h]).all():
                continue

            x1 = max(0.0, min(original_w, (float(cx) - float(w) / 2.0 - pad_x) / scale))
            y1 = max(0.0, min(original_h, (float(cy) - float(h) / 2.0 - pad_y) / scale))
            x2 = max(0.0, min(original_w, (float(cx) + float(w) / 2.0 - pad_x) / scale))
            y2 = max(0.0, min(original_h, (float(cy) + float(h) / 2.0 - pad_y) / scale))
            if x2 <= x1 or y2 <= y1:
                continue

            boxes.append((x1, y1, x2, y2))
            scores.append(float(score))
            class_ids.append(0)

        return non_max_suppression_boxes(boxes, scores, class_ids, self.config.iou_threshold)

    def _parse_density(self, tensor: np.ndarray, original_w: int, original_h: int) -> np.ndarray:
        cv2 = _cv2()
        arr = np.asarray(tensor, dtype=np.float32)
        arr = np.squeeze(arr)
        if arr.ndim == 3:
            arr = arr[0]
        if arr.ndim != 2:
            return np.zeros((original_h, original_w), dtype=np.float32)
        left, top = self._letterbox_pad
        scaled_w = round(original_w * self._letterbox_scale)
        scaled_h = round(original_h * self._letterbox_scale)
        sx = arr.shape[1] / self.config.input_width
        sy = arr.shape[0] / self.config.input_height
        cropped = arr[round(top * sy):round((top + scaled_h) * sy),
                      round(left * sx):round((left + scaled_w) * sx)]
        if cropped.size == 0:
            return np.zeros((original_h, original_w), dtype=np.float32)
        result = cv2.resize(cropped, (original_w, original_h), interpolation=cv2.INTER_LINEAR)
        return result * (cropped.shape[0] * cropped.shape[1]) / (original_h * original_w)

    @staticmethod
    def _select_output(
        output_map: dict[str, np.ndarray],
        raw_outputs: list[np.ndarray],
        preferred_name: str,
        fallback_index: int,
    ) -> np.ndarray:
        if preferred_name in output_map:
            return output_map[preferred_name]
        if fallback_index < len(raw_outputs):
            return raw_outputs[fallback_index]
        raise ValueError(f"Model output {preferred_name!r} was not found")

    @staticmethod
    def _load_session(model_path: Path, threads: int = 0) -> Any:
        try:
            import onnxruntime as ort
        except ImportError as exc:  # pragma: no cover
            raise RuntimeError("onnxruntime is required for ONNX inference") from exc
        if not model_path.exists():
            raise FileNotFoundError(f"ONNX model not found: {model_path}")
        providers = [p for p in ("CUDAExecutionProvider", "CPUExecutionProvider")
                     if p in ort.get_available_providers()]
        options = ort.SessionOptions()
        if threads:
            options.intra_op_num_threads = threads
            options.add_session_config_entry("session.intra_op.allow_spinning", "0")
        return ort.InferenceSession(str(model_path), sess_options=options, providers=providers)


class UltralyticsYoloEngine(MTYoloEngine):
    """Ultralytics YOLO PyTorch (.pt) inference engine."""

    def __init__(self, model_path: str | Path, config: ModelConfig):
        try:
            from ultralytics import YOLO
        except ImportError as exc:  # pragma: no cover
            raise RuntimeError("ultralytics is required for YOLO .pt inference") from exc
        self.config = config
        self.model = YOLO(str(model_path))
        label = str(self.model.names.get(0, '')).lower()
        if label == 'person' and self.config.detection_target != 'person':
            raise ValueError("This checkpoint detects full people. Set [model] detection_target = 'person' and calibrate the gate for body centroids.")
        if 'head' in label and self.config.detection_target != 'head':
            raise ValueError("This checkpoint detects heads. Set [model] detection_target = 'head'.")

    def infer(self, frame_bgr: np.ndarray) -> ModelOutput:
        height, width = frame_bgr.shape[:2]
        results = self.model.predict(
            source=frame_bgr,
            imgsz=self.config.input_width,
            conf=self.config.confidence_threshold,
            iou=self.config.iou_threshold,
            classes=[0],
            verbose=False,
        )
        detections: list[Detection] = []
        if results:
            boxes = results[0].boxes
            if boxes is not None:
                xyxy = boxes.xyxy.cpu().numpy()
                conf = boxes.conf.cpu().numpy()
                cls = boxes.cls.cpu().numpy()
                for bbox, score, class_id in zip(xyxy, conf, cls):
                    x1, y1, x2, y2 = [float(v) for v in bbox]
                    bw = x2 - x1
                    bh = y2 - y1

                    # Let the tracker apply the camera-specific minimum size.
                    if bw < 12.0 or bh < 12.0:
                        continue
                    aspect = bw / max(bh, 1e-6)
                    min_aspect, max_aspect = (.1, 2.0) if self.config.detection_target == 'person' else (.25, 4.0)
                    if aspect < min_aspect or aspect > max_aspect:
                        continue



                    detections.append(
                        Detection(
                            bbox=(x1, y1, x2, y2),
                            score=float(score),
                            class_id=int(class_id),
                        )
                    )
        return ModelOutput(
            detections=detections,
            density_heatmap=np.zeros((height, width), dtype=np.float32),
            density_available=False,
        )


class DensityHeadEngine:
    """Standalone density regression engine supporting .pt and .onnx models."""

    def __init__(self, model_path: str | Path, input_size: int = 256):
        self.model_path = Path(model_path)
        self.input_size = input_size
        self.resize_mode = 'stretch'
        self._is_onnx = self.model_path.suffix.lower() == ".onnx"

        if self._is_onnx:
            try:
                import onnxruntime as ort
            except ImportError as exc:  # pragma: no cover
                raise RuntimeError("onnxruntime is required for ONNX density inference") from exc
            providers = [p for p in ("CUDAExecutionProvider", "CPUExecutionProvider")
                         if p in ort.get_available_providers()]
            self.session = ort.InferenceSession(str(self.model_path), providers=providers)
            self.input_name = self.session.get_inputs()[0].name
            self.output_name = self.session.get_outputs()[0].name
            self.resize_mode = self.session.get_modelmeta().custom_metadata_map.get('resize_mode','stretch')
            shape = self.session.get_inputs()[0].shape
            if isinstance(shape[2], int) and isinstance(shape[3], int):
                if shape[2] != shape[3]:
                    raise ValueError('Standalone density ONNX expects square image input')
                self.input_size = shape[2]
        else:
            self.model, checkpoint = load_density_checkpoint(self.model_path)
            self.input_size = int(checkpoint.get("image_size", input_size)) if isinstance(checkpoint, dict) else input_size
            self.resize_mode = checkpoint.get('resize_mode','stretch') if isinstance(checkpoint,dict) else 'stretch'

    def estimate_density(self, frame_bgr: np.ndarray) -> np.ndarray:
        cv2 = _cv2()
        original_h, original_w = frame_bgr.shape[:2]
        rgb,_,content_box = prepare_density_image(
            cv2.cvtColor(frame_bgr,cv2.COLOR_BGR2RGB),[],
            (self.input_size,self.input_size),self.resize_mode)
        normalized = (rgb.astype(np.float32) / 255.0).transpose((2, 0, 1))[None, ...]

        if self._is_onnx:
            raw = self.session.run([self.output_name], {self.input_name: normalized})[0]
            heatmap = np.squeeze(raw)
        else:
            import torch

            with torch.no_grad():
                tensor = torch.from_numpy(normalized)
                pred = self.model(tensor).cpu().numpy()
                heatmap = np.squeeze(pred)

        if heatmap.ndim != 2 or not np.all(np.isfinite(heatmap)):
            raise ValueError('Density model returned an invalid map')
        heatmap = np.maximum(heatmap,0)
        x1,y1,x2,y2 = density_content_bounds(
            (self.input_size,self.input_size),(heatmap.shape[1],heatmap.shape[0]),content_box)
        heatmap = heatmap[y1:y2,x1:x2]
        if not heatmap.size:
            raise ValueError('Density input content is smaller than one output cell')

        # Scale density when resizing to preserve spatial integral (true passenger count N)
        map_h, map_w = heatmap.shape[:2]
        resized_map = cv2.resize(heatmap, (original_w, original_h), interpolation=cv2.INTER_LINEAR)
        scale_factor = float(heatmap.sum()) / max(float(resized_map.sum()),1e-12)
        return (resized_map * scale_factor).astype(np.float32)


class CombinedYoloDensityEngine(MTYoloEngine):
    """Combines a discrete YOLO detector with a standalone density head engine."""

    def __init__(self, yolo_engine: MTYoloEngine, density_engine: DensityHeadEngine):
        self.yolo_engine = yolo_engine
        self.density_engine = density_engine

    def infer(self, frame_bgr: np.ndarray) -> ModelOutput:
        yolo_out = self.yolo_engine.infer(frame_bgr)
        heatmap = self.density_engine.estimate_density(frame_bgr)
        return ModelOutput(
            detections=yolo_out.detections,
            density_heatmap=heatmap,
            density_available=True,
        )


class EnsembleDetectionEngine(MTYoloEngine):
    """Fuse compatible head detectors; density is diagnostic only."""

    def __init__(
        self,
        primary_detector: MTYoloEngine,
        auxiliary_detector: MTYoloEngine | None = None,
        density_engine: DensityHeadEngine | None = None,
        config: EnsembleConfig | None = None,
    ):
        self.primary_detector = primary_detector
        self.auxiliary_detector = auxiliary_detector
        self.density_engine = density_engine
        self.config = config or EnsembleConfig()

    def infer(self, frame_bgr: np.ndarray) -> ModelOutput:
        original_h, original_w = frame_bgr.shape[:2]

        # 1. Run primary detector
        primary_out = self.primary_detector.infer(frame_bgr)
        detection_lists: list[list[Detection]] = [primary_out.detections]
        weights: list[float] = [self.config.primary_weight]

        # 2. Run auxiliary detector if present
        if self.auxiliary_detector is not None:
            aux_out = self.auxiliary_detector.infer(frame_bgr)
            detection_lists.append(aux_out.detections)
            weights.append(self.config.auxiliary_weight)

        # 3. Run density engine if present
        if self.density_engine is not None:
            heatmap = self.density_engine.estimate_density(frame_bgr)
            density_available = True
        elif primary_out.density_available:
            heatmap = primary_out.density_heatmap
            density_available = True
        else:
            heatmap = np.zeros((original_h, original_w), dtype=np.float32)
            density_available = False

        # Density maps have no identity or crossing direction and cannot create
        # discrete passenger detections without a separate localization benchmark.
        fused_detections = weighted_boxes_fusion(
            detection_lists=detection_lists,
            weights=weights,
            iou_threshold=self.config.iou_threshold,
            consensus_boost=self.config.consensus_boost,
        )

        return ModelOutput(
            detections=fused_detections,
            density_heatmap=heatmap,
            density_available=density_available,
        )


def _calc_containment(a: tuple[float, float, float, float], b: tuple[float, float, float, float]) -> float:
    """Calculate Intersection-over-Minimum (containment ratio) to detect nested head-inside-body boxes."""
    ax1, ay1, ax2, ay2 = a
    bx1, by1, bx2, by2 = b
    inter_w = max(0.0, min(ax2, bx2) - max(ax1, bx1))
    inter_h = max(0.0, min(ay2, by2) - max(ay1, by1))
    inter = inter_w * inter_h
    if inter <= 0.0:
        return 0.0
    min_area = min((ax2 - ax1) * (ay2 - ay1), (bx2 - bx1) * (by2 - by1))
    return inter / min_area if min_area > 0 else 0.0


def weighted_boxes_fusion(
    detection_lists: list[list[Detection]],
    weights: list[float],
    iou_threshold: float = 0.45,
    consensus_boost: float = 1.15,
) -> list[Detection]:
    """Fuse overlapping boxes from detectors trained for the same head class."""
    all_detections: list[tuple[Detection, float]] = []
    for detections, weight in zip(detection_lists, weights):
        for det in detections:
            all_detections.append((det, weight))

    if not all_detections:
        return []

    # Sort all detections by score descending
    all_detections.sort(key=lambda item: item[0].score, reverse=True)

    clusters: list[list[tuple[Detection, float]]] = []
    for det, weight in all_detections:
        matched_cluster = None
        best_overlap = 0.0
        for cluster in clusters:
            rep = cluster[0][0]
            overlap = _calc_iou(det.bbox, rep.bbox)
            if overlap >= iou_threshold and overlap > best_overlap:
                best_overlap = overlap
                matched_cluster = cluster

        if matched_cluster is not None:
            matched_cluster.append((det, weight))
        else:
            clusters.append([(det, weight)])

    fused_results: list[Detection] = []
    for cluster in clusters:
        total_w = sum(d.score * w for d, w in cluster)
        if total_w <= 1e-6:
            continue

        # If cluster contains nested boxes of vastly different sizes (e.g. head + body),
        # weight towards the tighter head box for accurate doorway localization
        avg_x1 = sum(d.bbox[0] * d.score * w for d, w in cluster) / total_w
        avg_y1 = sum(d.bbox[1] * d.score * w for d, w in cluster) / total_w
        avg_x2 = sum(d.bbox[2] * d.score * w for d, w in cluster) / total_w
        avg_y2 = sum(d.bbox[3] * d.score * w for d, w in cluster) / total_w

        max_score = max(d.score for d, _ in cluster)
        # Consensus boost when detection is validated by multiple sources
        score = min(1.0, max_score * (consensus_boost if len(cluster) > 1 else 1.0))

        if score < 0.20:
            continue
        if (avg_x2 - avg_x1) < 18.0 or (avg_y2 - avg_y1) < 18.0:
            continue

        fused_results.append(
            Detection(
                bbox=(avg_x1, avg_y1, avg_x2, avg_y2),
                score=float(score),
                class_id=cluster[0][0].class_id,
            )
        )

    return fused_results


def non_max_suppression_boxes(
    boxes: list[tuple[float, float, float, float]],
    scores: list[float],
    class_ids: list[int],
    iou_threshold: float = 0.45,
) -> list[Detection]:
    """Non-maximum suppression on bounding boxes."""
    if not boxes:
        return []

    indices = list(range(len(boxes)))
    indices.sort(key=lambda i: scores[i], reverse=True)

    keep: list[int] = []
    while indices:
        current = indices.pop(0)
        keep.append(current)
        indices = [
            i for i in indices
            if _calc_iou(boxes[current], boxes[i]) < iou_threshold
        ]

    return [
        Detection(bbox=boxes[i], score=scores[i], class_id=class_ids[i])
        for i in keep
    ]


def _calc_iou(a: tuple[float, float, float, float], b: tuple[float, float, float, float]) -> float:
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


def create_engine(
    model_path: str | Path | None,
    config: ModelConfig,
    ensemble_config: EnsembleConfig | None = None,
    density_model_path: str | Path | None = None,
    use_ensemble: bool = False,
) -> MTYoloEngine:
    """Factory creating the appropriate detection and density inference engine."""
    if use_ensemble or (ensemble_config is not None and ensemble_config.enabled):
        ens_cfg = ensemble_config or EnsembleConfig(enabled=True)
        primary_path = model_path or ens_cfg.primary_model_path
        primary_engine = _create_single_engine(primary_path, config)

        aux_engine = None
        if ens_cfg.auxiliary_model_path and Path(ens_cfg.auxiliary_model_path).exists():
            aux_engine = _create_single_engine(ens_cfg.auxiliary_model_path, config)

        density_engine = None
        density_path = density_model_path or ens_cfg.density_model_path
        if density_path and Path(density_path).exists():
            density_engine = DensityHeadEngine(density_path)

        return EnsembleDetectionEngine(
            primary_detector=primary_engine,
            auxiliary_detector=aux_engine,
            density_engine=density_engine,
            config=ens_cfg,
        )

    if not model_path:
        candidates = [
            "models/passenger_detector.pt",
            "models/passenger_detector.onnx",
            "yolov8n.pt",
            "CameraModule/yolov8n.pt",
        ]
        for candidate in candidates:
            if Path(candidate).exists():
                model_path = candidate
                break

    if not model_path:
        return NullMTYoloEngine()


    single_engine = _create_single_engine(model_path, config)

    # If density model is provided or density head checkpoint exists, combine them
    dense_path = density_model_path
    if dense_path and Path(dense_path).exists() and not isinstance(single_engine, NullMTYoloEngine):
        density_engine = DensityHeadEngine(dense_path)
        return CombinedYoloDensityEngine(single_engine, density_engine)

    return single_engine


def _create_single_engine(model_path: str | Path | None, config: ModelConfig) -> MTYoloEngine:
    if not model_path:
        return NullMTYoloEngine()
    path = Path(model_path)
    if not path.exists():
        raise FileNotFoundError(f"Detector model not found: {path}")
    if path.suffix.lower() == ".pt":
        return UltralyticsYoloEngine(path, config)
    return OnnxMTYoloEngine(path, config)


def _cv2():
    try:
        import cv2
    except ImportError as exc:  # pragma: no cover
        raise RuntimeError("opencv-python is required for ONNX preprocessing") from exc
    return cv2
