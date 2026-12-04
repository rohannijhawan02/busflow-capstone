# Overhead Bus Passenger Counter

Edge-deployable passenger counting pipeline for an overhead bus doorway camera. It combines:

- Illumination normalization for glare and shadows.
- Head-only YOLO inference, with an optional density diagnostic model.
- ByteTrack-style discrete tracking.
- Observed-track counting after complete, confirmed doorway transitions.
- JSON telemetry over MQTT or stdout.

## Raspberry Pi deployment

The overhead-camera Pi port uses the v6 head detector and a headless CPU runtime. See [setup and calibration](../deploy/raspberry_pi/README.md) and the [training audit](../deploy/raspberry_pi/TRAINING_AND_VALIDATION.md). The generated ZIP is `dist/bus-counter-raspberry-pi.zip`.

To rebuild it from the workspace, export the v6 model and collect the pinned ARM64 wheels:

```powershell
python tools/export_yolo_onnx.py --model models/head_detector_candidate_v6.pt --imgsz 416
python -m pip download --no-deps --only-binary=:all: --platform manylinux_2_28_aarch64 --platform manylinux_2_27_aarch64 --platform manylinux_2_17_aarch64 --platform manylinux2014_aarch64 --python-version 3.13 --implementation cp --abi cp313 -r deploy/raspberry_pi/requirements.in --dest scratch/pi-arm64-wheels
python tools/package_raspberry_pi.py --wheelhouse scratch/pi-arm64-wheels
```

## Install

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

The runtime uses `models/head_detector.pt` when present. Density is opt-in
and never creates passenger detections. By default it only monitors counts;
explicit spatial/temporal validation profiles can reject unsupported tracked
crossings. These experimental profiles are not production defaults.

The latest reviewed head candidate and training progress are documented in
`docs/current_status.md`. The currently running training jobs do not overwrite
the production checkpoints.

## Run

Review the verified v6 candidate on the main sample with locked counting
settings (production defaults still use the older checkpoint):

```powershell
.\tools\review_bus.ps1
.\tools\review_bus.ps1 -Density -ExportVideo
.\tools\review_bus.ps1 -Replay
```

Density validation is experimental; see `docs/temporal_density_validation.md`
for recall limitations and reproducible controls. `-Replay` uses saved v6
detections; it is an offline recount, not fresh detector inference.

Camera:

```powershell
python -m bus_counter.cli run --source 0 --config configs/default.toml
```

Video file:

```powershell
python -m bus_counter.cli run --source path\to\door_video.mp4 --model path\to\mt_yolo.onnx
```

`configs/default.toml` is calibrated for the 1920x1080
`CameraModule/video5.mp4` sample. Use `configs/getty.toml` for the
768x432 Getty sample, and set the door zone for any new camera.

Head detector checkpoint:

```powershell
python -m bus_counter.cli run --source CameraModule\video5.mp4 --model models\head_detector.pt --config configs\default.toml
```

Optional fusion of two detectors trained for the same head class:

```powershell
python -m bus_counter.cli run --source CameraModule\video5.mp4 --model models\head_detector.pt --aux-model path\to\second_head_detector.pt --ensemble --show
```

Live window with door boundaries, tracked boxes, and entry/exit/occupancy overlay:

```powershell
python -m bus_counter.cli run --source 0 --model models\head_detector.pt --config configs\default.toml --show
```

Press `Q` or Escape to close the live window, or Space to pause/resume a video.
Add `--hold-at-end` to keep a video review window open after playback.
Exported video is finalized before the final-frame hold. The final timing
reports processing FPS separately from decode, rendering and playback waits.
In live mode:
- Drag mouse across doorway to draw/adjust the counting boundary.
- Press `F` or `D` to flip entry direction (`above` <-> `below`).
- Press `U` to set IN direction upward (`interior_side=above`).
- Press `J` to set IN direction downward (`interior_side=below`).
- Press `R` to reset passenger counts and occupancy.
- Press `S` to persist the active boundary configuration to the TOML file.
- Press `Up / Down Arrow` to shift the boundary lines by 10 pixels.

Offline review (processes every frame, writes a crossing log and annotated video):

```powershell
python -m bus_counter.cli run --source CameraModule\video5.mp4 --model models\head_detector.pt --config configs\default.toml --events-csv review\events.csv --output-video review\annotated.mp4
```

To tune the door zone without rerunning YOLO, add
`--save-detections review\detections.jsonl` to the first run. After
editing the zone in the TOML config, rerun the same video with
`--replay-detections review\detections.jsonl`. The cache checks frame
numbers and dimensions.

Do not use `--skip-late-frames` when measuring count accuracy. The count
requires observed positions before and after the door threshold.

### Frontal bus cameras

Use a full-person detector when the view does not show heads throughout the
door crossing. Set `[model] detection_target = "person"` and calibrate the
gate for body centers. The model's class metadata is checked to avoid
confusing head and full-person boxes. Do not fuse the two box types.

Two additional downloaded bus clips were manually reviewed and verified with
the local COCO person model and their camera configs:

```powershell
python -m bus_counter.cli run --source data/external_videos/busoccupancycounter_input.mp4 --model yolov8n.pt --config configs/external_side_body.toml --show --hold-at-end
python -m bus_counter.cli run --source data/external_videos/Kunal-ghogare_busfinal.mp4 --model yolov8n.pt --config configs/external_front_body.toml --show --hold-at-end
```

Each produced four entries and zero exits after calibration. See
`docs/external_video_validation.md` for event review artifacts and limits.

With MQTT:

```powershell
python -m bus_counter.cli run --source 0 --model models\head_detector.pt --mqtt-host localhost --mqtt-topic bus/door/counts
```

## Dataset Preparation

Datasets are expected under `data/raw/<dataset_key>/`. Run:

```powershell
python tools/verify_datasets.py
python tools/prepare_detection_dataset.py
python tools/train_yolo_detector.py --epochs 30 --imgsz 640 --device cpu
```

`prepare_detection_dataset.py` includes only head-labeled sources. The older
`data/processed/detection_yolo` merged full-body and head labels and should
not be used for the head detector. A short CPU training run is only a smoke
test; use a held-out, bus-door video set before deployment.

## Coordinate Convention

Image coordinates follow OpenCV convention: `y=0` is the top of the frame. With the recommended overhead camera framing:

- Zone B / interior is above the registration buffer.
- Zone A / exterior is below the registration buffer.
- `IN` means a completed transition from exterior to interior.
- `OUT` means a completed transition from interior to exterior.

## Project Layout

```text
bus_counter/
  cli.py            Runtime CLI
  config.py         TOML configuration loader
  counting.py       Spatial state machine
  density.py        Density mass and optical-flow fallback
  fusion.py         Dynamic stream selection
  models.py         MT-YOLO adapter interface and ONNX runtime
  pipeline.py       End-to-end video loop
  preprocess.py     Illumination normalization
  schemas.py        Shared dataclasses
  telemetry.py      MQTT/stdout publisher
  tracking.py       ByteTrack-style tracker
configs/
  default.toml
docs/
  datasets.md
tools/
  verify_datasets.py
tests/
```
