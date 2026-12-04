# Overhead Bus Passenger Counting System Tasks

This file is the persistent build checklist for the MT-YOLO + tracking + density-fusion passenger counter.

## 1. Project Scaffold

- [x] Create Python package layout for the edge runtime.
- [x] Add default runtime configuration.
- [x] Add CLI entrypoint for video/camera processing.
- [x] Add README with setup and execution instructions.

## 2. End-to-End Pipeline

- [x] Implement illumination pre-processing for glare/shadow normalization.
- [x] Implement MT-YOLO runtime adapter interface.
- [x] Implement ONNX Runtime adapter for dual-head detection + density output.
- [x] Implement safe null model for dry runs before weights are available.
- [x] Implement frame-by-frame pipeline loop.
- [x] Implement PlaybackTimer for realtime video sync (ported from CameraModule).
- [x] Implement frame-skip for late frames (ported from CameraModule).
- [x] Implement self-test mode (ported from CameraModule).

## 3. Discrete Detection And Tracking

- [x] Define detection, track, model output, and count payload schemas.
- [x] Implement a lightweight ByteTrack-style tracker with low-confidence association.
- [x] Implement spatial state machine for IN/OUT counting.
- [x] Implement hesitation rejection by only counting completed zone transitions.

## 4. Density Fallback

- [x] Implement density heatmap doorway mass measurement.
- [x] Implement Farneback optical flow over density heatmaps.
- [ ] Validate a density-based directional fallback against labeled bus-door video before enabling it.
- [x] Keep density output available as a diagnostic without altering discrete counts by default.
- [x] Fix density validator directional bug (interior_side=below was inverted).

## 5. Telemetry

- [x] Emit one-second JSON occupancy deltas.
- [x] Add optional MQTT publisher.
- [x] Fall back to stdout telemetry when MQTT dependencies or broker are absent.

## 6. Visualization / Display

- [x] Fix visualization.py signature mismatch (was crashing on --show).
- [x] Port track trail polyline drawing from CameraModule.
- [x] Port glassmorphism HUD panel from CameraModule.
- [x] Port crossing highlight flash from CameraModule.
- [x] Add density info (estimated people, flow pixels) to HUD.
- [x] Add boundary segment rendering for user-drawn door boundary.
- [x] Add mouse-drag preview line rendering.
- [x] Add save boundary to config file (S key, ported from CameraModule).

## 7. Dataset Allocation

- [x] Create dataset manifest and expected local folder layout.
- [x] Add dataset verification utility.
- [x] Extract bus_counter dataset from `bus person counter rear.v2i.yolov8.zip`.
- [x] Extract bus_passenger_mask_rcnn from `bus-passenger-mask-rcnn.v1i.yolov8.zip`.
- [x] Extract overhead_view from `Overhead view.v5-stpsantiago.yolov8.zip`.
- [x] Extract and convert SCUT_HEAD Part A from VOC-XML to YOLO format (965 images).
- [x] Download/extract provided FDST-style density regression dataset.
- [x] Download Re-ID/appearance datasets: ChokePoint subset, Chelkatun overhead view, KentKartPassengerDetection.
- [ ] Download remaining: busph_2, hihi159753 (require external access).
- [x] Separate head-only labels from full-person labels in the detector training path.
- [x] Build a head-only train/val/test subset from three local sources.
- [x] Generate density maps from provided VIA rectangle annotations on the fly.

## 8. Model Training

- [x] Train MT-YOLO detection head on head/shoulder datasets.
- [x] Create and train custom YOLO passenger detector from provided RGB datasets.
- [x] Create and train standalone density regression model on FDST dataset (converged to val MAE 3.158).
- [x] Export trained density model to ONNX.
- [x] Implement Ensemble Detection Engine combining YOLO models + density peak guidance + Weighted Box Fusion (WBF).
- [x] Export custom YOLO detector to ONNX.
- [ ] Merge trained density head into unified MT-YOLO shared backbone.
- [ ] Tune combined loss weights `lambda_yolo` and `lambda_density`.
- [ ] Validate crowded doorway accuracy against manually reviewed crossing events.

## 9. Edge Deployment

- [x] Export trained custom YOLO detector to ONNX.
- [x] Export trained density regression model to ONNX.
- [x] Implement realtime live display module with interactive boundary adjustment and HUD telemetry.
- [x] Package the v6 overhead detector and CPU runtime for Raspberry Pi OS Trixie ARM64, with offline Python setup and a smoke test.
- [ ] Calibrate the installed Pi camera, measure live end-to-end throughput, and validate labeled boarding and alighting on the mounted view.
- [ ] Compile TensorRT FP16 engine for Jetson Orin Nano.
- [ ] Calibrate INT8 TensorRT engine if representative data is available.
- [ ] Run 30 FPS profiling on target hardware.
- [x] Connect MQTT / stdout telemetry output for bus counting.
