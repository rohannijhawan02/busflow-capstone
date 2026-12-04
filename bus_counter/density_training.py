from __future__ import annotations

import json
from dataclasses import dataclass
from pathlib import Path
from typing import Sequence

import numpy as np


IMAGE_SUFFIXES = {".jpg", ".jpeg", ".png", ".bmp"}


def density_image_content_box(source_size, image_size, resize_mode='stretch'):
    """Locate real image content in the density network's input canvas."""
    w,h=source_size
    target_w,target_h=image_size
    if min(w,h,target_w,target_h) <= 0:
        raise ValueError('Density image dimensions must be positive')
    if resize_mode == 'stretch':
        return None
    if resize_mode != 'letterbox':
        raise ValueError(f'Unsupported density resize mode: {resize_mode}')
    scale=min(target_w/w,target_h/h)
    resized_w,resized_h=max(1,round(w*scale)),max(1,round(h*scale))
    left,top=(target_w-resized_w)//2,(target_h-resized_h)//2
    return left,top,left+resized_w,top+resized_h


def prepare_density_image(image_rgb, centers, image_size, resize_mode='stretch'):
    """Shared training/inference transform, returning image, points, content box."""
    import cv2
    h,w=image_rgb.shape[:2]
    target_w,target_h=image_size
    content_box=density_image_content_box((w,h),image_size,resize_mode)
    if content_box is not None:
        left,top,right,bottom=content_box
        resized_w,resized_h=right-left,bottom-top
        image=np.full((target_h,target_w,3),114,dtype=np.uint8)
        image[top:top+resized_h,left:left+resized_w]=cv2.resize(image_rgb,(resized_w,resized_h))
        points=[(x*resized_w/w+left,y*resized_h/h+top) for x,y in centers]
        return image,points,content_box
    return (cv2.resize(image_rgb,(target_w,target_h)),
            [(x*target_w/w,y*target_h/h) for x,y in centers],None)


def density_content_bounds(image_size, map_size, content_box):
    """Complete output cells within the real image; excludes letterbox padding."""
    image_w,image_h=image_size
    map_w,map_h=map_size
    if content_box is None:
        return 0,0,map_w,map_h
    x1,y1,x2,y2=content_box
    return (int(np.ceil(x1*map_w/image_w)),int(np.ceil(y1*map_h/image_h)),
            int(np.floor(x2*map_w/image_w)),int(np.floor(y2*map_h/image_h)))


@dataclass(frozen=True)
class DensitySample:
    image_path: Path
    annotation_path: Path


def discover_density_samples(root: str | Path, split: str) -> list[DensitySample]:
    root_path = Path(root)
    split_dir = root_path / f"{split}_data"
    if not split_dir.exists():
        split_dir = root_path / split
    if not split_dir.exists():
        raise FileNotFoundError(f"Density split not found: {split_dir}")

    samples: list[DensitySample] = []
    for image_path in sorted(split_dir.rglob("*")):
        if image_path.suffix.lower() not in IMAGE_SUFFIXES:
            continue
        annotation_path = image_path.with_suffix(".json")
        if annotation_path.exists():
            samples.append(DensitySample(image_path=image_path, annotation_path=annotation_path))
    return samples


def load_via_rect_centers(annotation_path: str | Path) -> list[tuple[float, float]]:
    with Path(annotation_path).open("r", encoding="utf-8") as fh:
        data = json.load(fh)

    centers: list[tuple[float, float]] = []
    for item in data.values():
        for region in item.get("regions", []):
            shape = region.get("shape_attributes", {})
            if shape.get("name") != "rect":
                continue
            x = float(shape["x"])
            y = float(shape["y"])
            width = float(shape["width"])
            height = float(shape["height"])
            centers.append((x + width * 0.5, y + height * 0.5))
    return centers


def load_yolo_boxes(label_path: str | Path, image_w: int, image_h: int) -> list[tuple[float, float, float, float]]:
    """Load YOLO normalized boxes and return (cx, cy, w, h) in absolute pixel coordinates."""
    path = Path(label_path)
    if not path.exists():
        raise FileNotFoundError(f'Missing head annotations: {path}. An empty scene requires an explicit empty label file.')
    boxes: list[tuple[float, float, float, float]] = []
    for number,line in enumerate(path.read_text(encoding="utf-8").strip().splitlines(),1):
        parts = line.strip().split()
        if len(parts) != 5:
            raise ValueError(f'Malformed head annotation at {path}:{number}')
        try:
            label,cx,cy,bw,bh = map(float,parts)
            if label != 0 or not all(np.isfinite(v) for v in (cx,cy,bw,bh)) or not (
                0 <= cx < 1 and 0 <= cy < 1 and 0 < bw <= 1 and 0 < bh <= 1
            ):
                raise ValueError('Expected valid class-0 head coordinates')
            cx,bw = cx*image_w,bw*image_w
            cy,bh = cy*image_h,bh*image_h
            boxes.append((cx, cy, bw, bh))
        except ValueError as exc:
            raise ValueError(f'Invalid head annotation at {path}:{number}: {line}') from exc
    return boxes


def make_density_map(
    height: int,
    width: int,
    centers: Sequence[tuple[float, float]],
    sigma: float = 6.0,
    output_stride: int = 4,
    valid_box: tuple[int,int,int,int] | None = None,
) -> np.ndarray:
    if height <= 0 or width <= 0 or output_stride <= 0 or sigma <= 0:
        raise ValueError("Density dimensions, stride and sigma must be positive")
    out_h = max(1, height // output_stride)
    out_w = max(1, width // output_stride)
    density = np.zeros((out_h, out_w), dtype=np.float32)
    valid_left,valid_top,valid_right,valid_bottom=density_content_bounds((width,height),(out_w,out_h),valid_box)
    if valid_right<=valid_left or valid_bottom<=valid_top:
        raise ValueError('Density image content has no complete output cells')
    # Normalize each person's clipped kernel separately. Global normalization
    # used to transfer mass from heads near the edge to unrelated heads.
    std = max(sigma / output_stride, 0.8)
    radius = int(np.ceil(4 * std))
    for x, y in centers:
        if not (np.isfinite(x) and np.isfinite(y) and 0 <= x < width and 0 <= y < height):
            raise ValueError(f"Head center outside image: {(x, y)}")
        px = max(valid_left,min(valid_right - 1, int(x * out_w / width)))
        py = max(valid_top,min(valid_bottom - 1, int(y * out_h / height)))
        left, right = max(valid_left, px - radius), min(valid_right, px + radius + 1)
        top, bottom = max(valid_top, py - radius), min(valid_bottom, py + radius + 1)
        yy, xx = np.mgrid[top:bottom, left:right]
        kernel = np.exp(-((xx - px)**2 + (yy - py)**2) / (2 * std**2))
        kernel /= kernel.sum()
        density[top:bottom, left:right] += kernel.astype(np.float32)
    return density


class YoloDensityDataset:
    """Dataset loader creating Gaussian head density maps from YOLO-format passenger detection datasets."""

    def __init__(
        self,
        root: str | Path,
        split: str = "train",
        image_size: tuple[int, int] = (256, 256),
        sigma: float = 6.0,
        output_stride: int = 4,
        max_samples: int | None = None,
        resize_mode: str = 'stretch',
        return_points: bool = False,
    ):
        try:
            from PIL import Image
            import torch
            from torch.utils.data import Dataset
        except ImportError as exc:  # pragma: no cover
            raise RuntimeError("Pillow and torch are required for density training") from exc

        self.root = Path(root)
        self.split = split
        self.image_size = image_size
        self.sigma = sigma
        self.output_stride = output_stride
        self.resize_mode=resize_mode
        self.return_points = return_points

        # Discover image and label pairs
        img_dir = self.root / "images" / split
        lbl_dir = self.root / "labels" / split
        if not img_dir.exists():
            img_dir = self.root / split / "images"
            lbl_dir = self.root / split / "labels"

        if not img_dir.exists():
            raise FileNotFoundError(f"YOLO image directory not found: {img_dir}")

        samples: list[tuple[Path, Path]] = []
        for img_p in sorted(img_dir.iterdir()):
            if img_p.suffix.lower() not in IMAGE_SUFFIXES:
                continue
            lbl_p = lbl_dir / f"{img_p.stem}.txt"
            samples.append((img_p, lbl_p))

        if max_samples is not None:
            samples = samples[:max_samples]
        self.samples = samples

        class _TorchDataset(Dataset):
            def __init__(self, outer: "YoloDensityDataset"):
                self.outer = outer

            def __len__(self):
                return len(self.outer.samples)

            def __getitem__(self, index):
                img_path, lbl_path = self.outer.samples[index]
                image = Image.open(img_path).convert("RGB")
                orig_w, orig_h = image.size

                boxes = load_yolo_boxes(lbl_path, orig_w, orig_h)
                centers = [(b[0], b[1]) for b in boxes]

                target_w, target_h = self.outer.image_size
                resized,resized_centers,content_box=prepare_density_image(
                    np.asarray(image),centers,self.outer.image_size,self.outer.resize_mode)
                image_arr = resized.astype(np.float32) / 255.0
                image_tensor = torch.from_numpy(np.transpose(image_arr, (2, 0, 1)))

                density = make_density_map(
                    target_h,
                    target_w,
                    resized_centers,
                    sigma=self.outer.sigma,
                    output_stride=self.outer.output_stride,
                    valid_box=content_box,
                )
                density_tensor = torch.from_numpy(density[None, ...])
                result = (image_tensor, density_tensor,
                          torch.tensor(float(len(centers)), dtype=torch.float32))
                if self.outer.return_points:
                    return (*result, {'points': torch.tensor(resized_centers, dtype=torch.float32).reshape(-1, 2),
                                      'content_box': content_box})
                return result

        self.torch_dataset = _TorchDataset(self)


class ViaDensityDataset:
    def __init__(
        self,
        root: str | Path,
        split: str,
        image_size: tuple[int, int] = (384, 384),
        sigma: float = 8.0,
        output_stride: int = 4,
        max_samples: int | None = None,
        resize_mode: str = 'stretch',
    ):
        try:
            from PIL import Image
            import torch
            from torch.utils.data import Dataset
        except ImportError as exc:  # pragma: no cover
            raise RuntimeError("Pillow and torch are required for density training") from exc

        class _Dataset(Dataset):
            def __init__(self, outer: "ViaDensityDataset"):
                self.outer = outer

            def __len__(self):
                return len(self.outer.samples)

            def __getitem__(self, index):
                sample = self.outer.samples[index]
                image = Image.open(sample.image_path).convert("RGB")
                original_w, original_h = image.size
                centers = load_via_rect_centers(sample.annotation_path)

                target_w, target_h = self.outer.image_size
                resized,resized_centers,content_box=prepare_density_image(
                    np.asarray(image),centers,self.outer.image_size,self.outer.resize_mode)
                image_arr = resized.astype(np.float32) / 255.0
                image_tensor = torch.from_numpy(np.transpose(image_arr, (2, 0, 1)))

                density = make_density_map(
                    target_h,
                    target_w,
                    resized_centers,
                    sigma=self.outer.sigma,
                    output_stride=self.outer.output_stride,
                    valid_box=content_box,
                )
                density_tensor = torch.from_numpy(density[None, ...])
                return image_tensor, density_tensor, torch.tensor(float(len(centers)), dtype=torch.float32)

        self.samples = discover_density_samples(root, split)
        if max_samples is not None:
            self.samples = self.samples[:max_samples]
        self.image_size = image_size
        self.sigma = sigma
        self.output_stride = output_stride
        self.resize_mode=resize_mode
        self.torch_dataset = _Dataset(self)


def build_density_model(use_batchnorm: bool = True, output_activation: str = "relu",
                        architecture: str = "small_cnn", backbone_path: str | Path | None = None):
    import torch.nn as nn

    if output_activation not in ("relu", "softplus"):
        raise ValueError(f"Unsupported density activation: {output_activation}")
    activation = nn.Softplus() if output_activation == "softplus" else nn.ReLU(inplace=True)
    if architecture in ("pyramid_yolo", "pyramid_yolo_neck"):
        import copy
        import torch
        import torch.nn.functional as F
        from ultralytics import YOLO
        from ultralytics.nn.tasks import DetectionModel

        detector = (YOLO(str(backbone_path)).model if backbone_path else
                    DetectionModel('yolov8n.yaml', nc=1, verbose=False))
        use_neck = architecture == 'pyramid_yolo_neck'
        if detector.model[0].conv.out_channels != 16:
            raise ValueError('Density feature transfer currently supports YOLOv8n checkpoints')

        class PyramidDensity(nn.Module):
            """Regress density from pretrained features, without using boxes.

            Three encoder resolutions retain small heads and scene context.
            Frozen encoder BatchNorm statistics also stay frozen during training.
            The checkpoint contains the entire encoder, so inference requires
            no detector file and no detections or synthetic Gaussian peaks.
            """
            def __init__(self):
                super().__init__()
                self.encoder = nn.ModuleList(copy.deepcopy(list(detector.model[:22 if use_neck else 7])))
                self.head = nn.Sequential(
                    nn.Conv2d(448 if use_neck else 224,64,1), nn.GroupNorm(8,64), nn.ReLU(),
                    nn.Conv2d(64,32,3,padding=2,dilation=2), nn.GroupNorm(8,32), nn.ReLU(),
                    nn.Conv2d(32,1,1), activation)
                for parameter in self.encoder.parameters():
                    parameter.requires_grad_(False)
                self.encoder.eval()

            def train(self, mode=True):
                super().train(mode)
                self.encoder.eval()
                return self

            def forward(self, x):
                features=[]
                outputs=[]
                with torch.no_grad():
                    for index,layer in enumerate(self.encoder):
                        if use_neck and layer.f != -1:
                            x = (outputs[layer.f] if isinstance(layer.f,int) else
                                 [x if j == -1 else outputs[j] for j in layer.f])
                        x=layer(x)
                        outputs.append(x)
                        if index in ((15,18,21) if use_neck else (2,4,6)):
                            features.append(x)
                shape=tuple(s*2 for s in features[0].shape[-2:]) if use_neck else features[0].shape[-2:]
                merged=torch.cat([F.interpolate(f,size=shape,mode='bilinear',align_corners=False)
                                  for f in features],dim=1)
                return self.head(merged)

        return PyramidDensity()
    if architecture != 'small_cnn':
        raise ValueError(f'Unsupported density architecture: {architecture}')

    if use_batchnorm:
        return nn.Sequential(
            nn.Conv2d(3, 32, kernel_size=3, padding=1),
            nn.BatchNorm2d(32),
            nn.ReLU(inplace=True),
            nn.MaxPool2d(2),
            nn.Conv2d(32, 64, kernel_size=3, padding=1),
            nn.BatchNorm2d(64),
            nn.ReLU(inplace=True),
            nn.MaxPool2d(2),
            nn.Conv2d(64, 96, kernel_size=3, padding=1),
            nn.BatchNorm2d(96),
            nn.ReLU(inplace=True),
            nn.Conv2d(96, 64, kernel_size=3, padding=1),
            nn.BatchNorm2d(64),
            nn.ReLU(inplace=True),
            nn.Conv2d(64, 1, kernel_size=1),
            activation,
        )

    return nn.Sequential(
        nn.Conv2d(3, 32, kernel_size=3, padding=1),
        nn.ReLU(inplace=True),
        nn.MaxPool2d(2),
        nn.Conv2d(32, 64, kernel_size=3, padding=1),
        nn.ReLU(inplace=True),
        nn.MaxPool2d(2),
        nn.Conv2d(64, 96, kernel_size=3, padding=1),
        nn.ReLU(inplace=True),
        nn.Conv2d(96, 64, kernel_size=3, padding=1),
        nn.ReLU(inplace=True),
        nn.Conv2d(64, 1, kernel_size=1),
        activation,
    )


def extract_density_peaks(
    heatmap: np.ndarray,
    threshold: float = 0.15,
    min_distance: int = 15,
    box_size: tuple[int, int] | None = None,
) -> list[tuple[float, float, float, float, float]]:
    """Extract local density peaks as candidate detection bounding boxes.

    Returns: list of (x1, y1, x2, y2, score)
    """
    from scipy.ndimage import maximum_filter

    arr = np.asarray(heatmap, dtype=np.float32)
    if arr.ndim != 2 or arr.size == 0:
        return []

    h, w = arr.shape[:2]
    bw, bh = box_size if box_size is not None else (max(30, int(w * 0.08)), max(30, int(h * 0.08)))

    # Gaussian smooth to eliminate discrete interpolation / plateau noise
    import cv2
    ksize = max(5, int(min_distance) | 1)
    smoothed = cv2.GaussianBlur(arr, (ksize, ksize), 0)
    smooth_max = float(np.max(smoothed))
    if smooth_max <= 1e-7:
        return []

    # Adaptive cutoff: if threshold < 1.0, interpret as fraction of smooth_max (e.g. 0.20 * smooth_max)
    cutoff = threshold * smooth_max if threshold < 1.0 else threshold

    size = max(3, int(min_distance))
    local_max = (smoothed == maximum_filter(smoothed, size=size))
    peak_mask = local_max & (smoothed >= cutoff)

    peak_coords = np.argwhere(peak_mask)
    boxes: list[tuple[float, float, float, float, float]] = []

    for py, px in peak_coords:
        x1 = max(0.0, float(px - bw / 2))
        y1 = max(0.0, float(py - bh / 2))
        x2 = min(float(w), float(px + bw / 2))
        y2 = min(float(h), float(py + bh / 2))
        # Integrate density mass in the bounding box
        local_mass = float(np.sum(arr[int(y1):int(y2), int(x1):int(x2)]))
        # Valid passenger head in calibrated density map has meaningful mass
        if local_mass >= 0.10:
            norm_score = min(1.0, max(0.20, local_mass * 1.5))
            boxes.append((x1, y1, x2, y2, norm_score))

    return boxes


def load_density_checkpoint(checkpoint_path: str | Path, map_location: str = "cpu"):
    import torch

    checkpoint = torch.load(checkpoint_path, map_location=map_location)
    state_dict = checkpoint["model_state"] if isinstance(checkpoint, dict) and "model_state" in checkpoint else checkpoint
    # Detect if batchnorm was used
    has_bn = any("running_mean" in k for k in state_dict.keys())
    activation = checkpoint.get("output_activation", "relu") if isinstance(checkpoint, dict) else "relu"
    architecture = checkpoint.get('architecture','small_cnn') if isinstance(checkpoint,dict) else 'small_cnn'
    model = build_density_model(use_batchnorm=has_bn, output_activation=activation,architecture=architecture)
    model.load_state_dict(state_dict)
    model.eval()
    return model, checkpoint
