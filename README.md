# BusFlow Capstone

**Smart Bus Monitoring and Camera-Based Occupancy Intelligence System** · CPG 2026-50 · Thapar Institute of Engineering and Technology, Patiala.

BusFlow estimates onboard occupancy from an overhead camera at a bus doorway. Its edge runtime detects heads, tracks each person through a calibrated doorway, and records completed boardings and alightings. The capstone includes a Raspberry Pi deployment bundle, React portals for passengers, drivers, and transit authorities, and an interactive 3D showcase of the proposed transit system.

[Capstone report (PDF)](report/BusFlow-Capstone-Report.pdf) · [A3 poster (PDF)](capstone-showcase/poster.pdf) · [PowerPoint, standalone 3D demo, and Raspberry Pi downloads](https://github.com/rohannijhawan02/busflow-capstone/releases/tag/v1.0.0)

## Contents

- [Problem and scope](#problem-and-scope)
- [Methodology and architecture](#methodology-and-architecture)
- [Repository structure](#repository-structure)
- [Getting started](#getting-started)
- [Running and calibrating the counter](#running-and-calibrating-the-counter)
- [Automated test cases](#automated-test-cases)
- [Video validation and regression workflow](#video-validation-and-regression-workflow)
- [Raspberry Pi deployment and acceptance](#raspberry-pi-deployment-and-acceptance)
- [Datasets, training, and model selection](#datasets-training-and-model-selection)
- [Report and presentation sources](#report-and-presentation-sources)
- [Contributors](#contributors)

## Problem and scope

A passenger can pause in a doorway, step back outside, or cross alongside someone else. A frame-level count changes as people move through the camera view. An infinite line can register people walking past the door, and a rule that merges nearby events can miss two real boardings. BusFlow uses direction, track identity, and a finite doorway region to decide when someone has completed a crossing.

| Component | What you can run or inspect |
| --- | --- |
| Edge counter | Run detection and counting on a recording or a camera. Export a crossing log, review video, detection cache, and occupancy telemetry. |
| Raspberry Pi | Install the packaged v6 ONNX detector and offline ARM64 dependencies, run a camera-free smoke test, and calibrate a USB or CSI camera. |
| Web portals | Build and launch the React client. Login, route search, trip management, and live occupancy require a compatible NestJS API. |
| Transit integration | The report specifies the MQTT-to-HTTP bridge, GNSS and Delhi OTD ingestion, GTFS route matching, and Kalman ETA updates that model running time and stop dwell. The standalone 3D showcase illustrates these flows with simulated data. |

## Methodology and architecture

![BusFlow system architecture showing the camera, edge counter, transit services, and portals](report/figures/fig_02_system_architecture.png)

1. **Capture and detect.** OpenCV decodes recordings and reads USB cameras. Picamera2 provides CSI capture on the Pi. The runtime supports illumination normalization for glare and shadows. The pilot uses a YOLOv8n model fine-tuned for overhead head boxes, exported to a fixed 416 × 416 ONNX input for CPU inference. The adapter maps detections back to source-image coordinates for tracking and gate checks.
2. **Associate observations.** A ByteTrack-style tracker associates boxes across frames using confidence and overlap. Independent track IDs let two nearby passengers contribute separate events. It distinguishes observed boxes from positions carried forward during a missed detection.
3. **Confirm a crossing.** The default rule requires an observed origin on one side, a path through the finite door strip, and two observed confirmations on the opposite side. Exterior → interior produces `IN`. Interior → exterior produces `OUT`. A turn back toward the origin produces zero events. Changing the gate clears crossings that were in progress under the old geometry.
4. **Update occupancy and publish.** Each frame applies accepted entries minus accepted exits to the running occupancy, with a floor of zero. Supply `--initial-occupancy` when the bus already has passengers. The pipeline emits interval counts and cumulative totals as JSON to stdout or MQTT, and can write one CSV row per crossing.
5. **Display transit data.** The passenger portal shows occupancy when browsing buses or tracking one. The driver portal shows the selected bus and trip controls. The authority portal shows fleet occupancy. The client reads API snapshots and listens for Socket.IO updates. The [frontend guide](BusFlow-frontend/CAPSTONE-PROJECT-main/FRONTEND.md) documents the integration.

The optional density branch estimates visible-head mass and motion in the doorway. Spatial validation can check current mass in a tracked head box. Temporal validation can use recent observations of the same track. The Pi pilot uses the discrete detector and tracker. [Density experiments and results](docs/temporal_density_validation.md)

## Repository structure

| Path | Contents |
| --- | --- |
| [`bus_counter/`](bus_counter/) | CLI, capture, preprocessing, detector adapters, tracking, crossing state machine, density, cache, telemetry, and overlays |
| [`configs/`](configs/) | TOML profiles for the overhead reference camera, external clips, dataset registry, and Pi runtime |
| [`tools/`](tools/) | Dataset preparation and audits, detector and density training, ONNX export, event scoring, and Pi packaging |
| [`tests/`](tests/) | Automated counting, tracking, replay, model parsing, evaluation, and density regressions |
| [`CameraModule/`](CameraModule/) | Earlier standalone OpenCV/YOLO implementation with its own configuration and regression tests |
| [`deploy/raspberry_pi/`](deploy/raspberry_pi/) | ARM64 requirements, offline setup and launcher, calibration guide, and smoke test |
| [`BusFlow-frontend/CAPSTONE-PROJECT-main/`](BusFlow-frontend/CAPSTONE-PROJECT-main/) | React and TypeScript portal client, route protection, maps, and API configuration |
| [`capstone-showcase/`](capstone-showcase/) | Three.js presentation, poster, local assets, and [recording instructions](capstone-showcase/RECORDING_GUIDE.md) |
| [`report/`](report/), [`ppt/`](ppt/), [`poster/`](poster/), [`video/`](video/) | Report, LaTeX and figures, presentation authoring, poster, and video-rendering sources |
| [`docs/`](docs/), [`data/`](data/) | Engineering notes, recorded results, event CSVs, dataset references, and lightweight annotations |

## Getting started

```sh
git clone https://github.com/rohannijhawan02/busflow-capstone.git
cd busflow-capstone
```

| Goal | Requirements |
| --- | --- |
| Explore the capstone | Download the standalone HTML from the [release](https://github.com/rohannijhawan02/busflow-capstone/releases/tag/v1.0.0) and open it in a browser. |
| Run the web apps from source | Node.js 24 and npm 11 were used for the release builds. |
| Run edge tests or the desktop counter | Python 3.11–3.13 and the root [requirements](requirements.txt). Python 3.13 was used for release verification. Inference also needs a model file. |
| Run the Pi package | Raspberry Pi 4 or 5, 64-bit Raspberry Pi OS Lite Trixie, and Python 3.13. |

### Interactive showcase and poster

From the repository root, install and run the showcase. Open `http://127.0.0.1:5175/` for the presentation or `http://127.0.0.1:5175/poster.html` for the poster. Use the arrow keys to navigate and `L` to open the demo launchpad.

```sh
npm ci --prefix capstone-showcase
npm run dev --prefix capstone-showcase
```

### Passenger, driver, and authority portals

```sh
npm ci --prefix BusFlow-frontend/CAPSTONE-PROJECT-main
npm run dev --prefix BusFlow-frontend/CAPSTONE-PROJECT-main
```

Vite serves the portal at `http://localhost:5173` by default. For a separate backend, copy the frontend's [`.env.example`](BusFlow-frontend/CAPSTONE-PROJECT-main/.env.example) to `.env` in the same directory. Set `VITE_API_BASE_URL` and, if Socket.IO uses a different host, `VITE_WS_URL`. Both default to the local API at `http://127.0.0.1:4000` when the WebSocket URL is unset. Restart Vite after editing the file.

### Python environment

Create a virtual environment from the repository root.

```sh
python -m venv .venv
```

Activate it in Windows PowerShell.

```powershell
.\.venv\Scripts\Activate.ps1
```

On macOS or Linux, activate it in your shell.

```sh
source .venv/bin/activate
```

Install the dependencies and check the CLI.

```sh
python -m pip install -r requirements.txt
python -m bus_counter.cli run --help
```

## Running and calibrating the counter

Download [`bus-counter-raspberry-pi.zip`](https://github.com/rohannijhawan02/busflow-capstone/releases/download/v1.0.0/bus-counter-raspberry-pi.zip) and extract it to the repository root. The desktop command uses the bundled ONNX model at `bus-counter-raspberry-pi/models/head_detector_v6.onnx` with the desktop Python environment. The ARM64 wheelhouse is for the Pi.

### Set the doorway geometry

Copy [`configs/raspberry_pi.toml`](configs/raspberry_pi.toml) to `configs/camera.toml` for your camera or recording. Use the actual frame dimensions and measure the gate in source-image pixels. In the reference 1920 × 1080 view, the gate spans x = 300–1810 and y = 309–490, with the interior above it. Adjust `zone_x1`, `zone_y1`, `zone_x2`, `zone_y2`, `zone_angle`, and `interior_side` for the new view. Keep `require_frame_size = true` to catch a mismatch after a resolution change.

![Overhead reference frame with the calibrated door strip marked](report/figures/fig_13_doorway_geometry_overlay.png)

### Replay a recording

```sh
python -m bus_counter.cli run --source path/to/doorway.mp4 --model bus-counter-raspberry-pi/models/head_detector_v6.onnx --config configs/camera.toml --no-realtime --events-csv output/events.csv --output-video output/review.mp4
```

- Set `--source 0` for a USB camera. Use `--show` for the desktop overlay and `--lock-counting` to preserve the gate and counts during a validation run.
- Add `--save-detections output/detections.jsonl` on the inference pass. After adjusting the gate, run the same recording with `--replay-detections output/detections.jsonl` in place of the save flag. Raising the confidence threshold can filter saved boxes. Recovering boxes below the original threshold requires fresh inference.
- Send telemetry to a local MQTT broker with `--mqtt-host localhost --mqtt-topic bus/door/counts`. A broker connection failure during startup falls back to stdout.

| Output | What to check |
| --- | --- |
| Crossing CSV | Source `frame`, `seconds`, `track_id`, `direction` (`entered` or `exited`), event `basis`, cumulative totals, and resulting `occupancy`. |
| Review MP4 | The tracked boxes, gate placement, crossing markers, and occupancy overlay against the source footage. |
| Telemetry JSON | Interval `entered`, `exited`, and `net_delta`, plus `entered_total`, `exited_total`, `occupancy`, and active track count. |
| Terminal summary | Processed frames, directional totals, end-to-end FPS, and processing FPS, which excludes decode, render, export, and playback waits. |

[Full counter guide and review controls](docs/counter-guide.md)

## Automated test cases

Run the full Python suite from the repository root. The tests use synthetic tracks, generated clips, temporary annotations, and test doubles where needed. A camera, MQTT broker, model download, or transit backend is unnecessary for this suite.

```sh
python -m pytest -q tests CameraModule/test_counter_logic.py
```

**Verified result on Python 3.13** · 83 passed.

| Case | Input or action | Expected result | Test source |
| --- | --- | --- | --- |
| Complete boarding | Track goes from exterior through the gate and is observed twice in the interior. | One `IN` on the second interior observation. | [Crossing state machine](tests/test_counting.py) |
| Turn back or pass beside the gate | Track retreats from the strip or crosses beyond its ends. | Zero crossing events. | [Gate geometry](tests/test_counting.py) |
| Two people close together | Two distinct tracks cross together. | The tracker keeps two IDs and the counter records two entries. | [Tracking](tests/test_tracking.py) · [Counting](tests/test_counting.py) |
| Unobserved crossing | A track starts in the strip, or only predicted positions reach the destination. | Zero events under the default observed-origin rule. | [Observed origin](tests/test_counting.py) |
| Alight after boarding | The same track completes a crossing in each direction. | One `IN` and one `OUT`. | [Repeated crossing](tests/test_counting.py) |
| Rotated or edited gate | Cross a configured rotated strip, or change geometry mid-crossing. | Correct direction on the rotated gate and cleared pending state after the edit. | [Geometry and reset](tests/test_counting.py) |
| ONNX coordinates | Decode raw YOLO output for a letterboxed rectangular frame. | Correct output layout, input dimensions, and source-pixel boxes. | [Model parsing](tests/test_model_parsing.py) |
| Replay and reverse decode | Replay indexed detections or decode video backward across a partial block. | Correct frame alignment and RGB parity. Raising the replay threshold drops weak boxes. | [Detection cache](tests/test_cache.py) · [Reverse decode](tests/test_reverse_video_decode.py) |
| Locked review | Attempt to move the gate or reset counts during locked playback. | Geometry and counts are preserved. Export is readable during the final-frame hold. | [Review controls](tests/test_review_controls.py) |
| Density support | Give a weak crossing repeated same-track evidence, then test missing, stale, or unrelated evidence. | Valid support can retain a tracked event. Discontinuities clear history under the strict profile. | [Spatial validation](tests/test_spatial_density_validation.py) · [Temporal validation](tests/test_temporal_density_validation.py) |
| Malformed labels | Supply an unknown class, malformed coordinates, or absent label file. | The dataset loader rejects invalid input and requires an explicit empty label for an empty scene. | [Dataset preparation](tests/test_dataset_preparation.py) |
| Event matching | Supply predictions near manual event frames, including a wrong direction. | Each prediction matches at most once by direction and frame tolerance. Misses and extras are counted. | [Event evaluation](tests/test_event_evaluation.py) |
| Earlier line counter | Cross inside and outside the original finite boundary, then flip entry direction. | Valid crossings count once until rearmed. Direction follows the configured orientation. | [Legacy counter](CameraModule/test_counter_logic.py) |

The suite also checks [detector fusion](tests/test_ensemble.py), [density flow](tests/test_density_flow.py), [fusion policy](tests/test_fusion.py), [density training](tests/test_density_training.py), [losses](tests/test_density_losses.py), [density evaluation](tests/test_density_evaluation.py), and [overlay rendering](tests/test_visualization.py). For a focused run, use `python -m pytest -q tests/test_counting.py tests/test_tracking.py`. Both web clients also have production build checks.

```sh
npm run build --prefix capstone-showcase
npm run build --prefix BusFlow-frontend/CAPSTONE-PROJECT-main
```

## Video validation and regression workflow

| Check | Expected or reference result | Recorded result and scope |
| --- | --- | --- |
| Empty-video package smoke test | 12 frames processed, zero crossings, final occupancy zero. | Passed on the Windows release host with synthetic video and the bundled ONNX model. |
| v6 PyTorch and packaged ONNX parity | Six reviewed boardings and zero alightings in the overhead reference clip. | Both recorded 6 IN, 0 OUT at frames 344, 362, 421, 539, 646, and 709 across 1,499 frames. The recording contributed correction-training examples. |
| Forward, empty, and reverse detector-cache controls | The same gate responds to observed tracks and their direction. | 6 IN forward, zero events with empty detections, and 6 OUT with the same detections in reverse order. |
| Public held-out images | Measure box detection at 640 px on 216 test images. | 0.7665 mAP50 and 0.3129 mAP50:95. Some source video groups overlap across splits. |
| SCUT-HEAD Part B | Test head detection at 416 px on 500 official test images. | 0.5729 mAP50 and 0.5417 recall for v6. |
| Independent PAMELA-UANDES alighting excerpt | Five manually identified exits in frames 0–139. | Both evaluated profiles recovered 0 of 5 exits in this different camera geometry. |
| Packaged ONNX throughput | Time the reference replay on the release host. | 10.71 processing FPS and 9.22 end-to-end FPS on a Windows i7-12700H host. Pi performance requires a device measurement. |

[PyTorch CSV](docs/evidence/v6_final_bus_events.csv) · [ONNX CSV](docs/evidence/pi_release_host_events.csv) · [Independent alighting annotations](data/external_videos/pamela_prefix_reference.json) · [External-video experiments](docs/external_video_validation.md)

### Reproduce a regression check

1. **Run the package smoke test.** With the desktop Python environment active, change into the extracted `bus-counter-raspberry-pi` folder and run `python smoke_check.py`. It generates the empty clip and reports `Smoke test OK` after checking the crossing CSV and summary.
2. **Run fresh inference.** Return to the repository root. Use the [replay command](#replay-a-recording) with your labeled video and its matching gate. Use `CameraModule/video5.mp4` and `configs/raspberry_pi.toml` if you have the original reference recording. Recordings and research checkpoints are supplied separately. Capture the CSV and add `--save-detections output/detections.jsonl` if you plan to audit the tracker.
3. **Score events against manual review.** Create `output/truth.json` using the source frame number and direction for each independently reviewed crossing. For example, `{"events":[{"frame":123,"direction":"entered"}]}` describes one entry. Run the evaluator with a frame tolerance chosen for the annotation protocol. It reports matched, missed, and extra events, precision, recall, and per-direction totals.
4. **Check direction and dependence on detections.** Run the cache audit with the same profile used for inference. It runs the tracker and counting state machine on saved boxes forward, with no boxes, and in reverse. Use the forward result to check a known regression and manually review discrepancies in the overlay. The reversed recording is a synthetic direction check. For transfer accuracy, score independent footage from the intended camera view.

```sh
python tools/evaluate_events.py --truth output/truth.json --events-csv output/events.csv --tolerance-frames 15
python tools/audit_detection_cache.py --cache output/detections.jsonl --config configs/camera.toml --output output/cache-audit.json
```

## Raspberry Pi deployment and acceptance

The [release bundle](https://github.com/rohannijhawan02/busflow-capstone/releases/tag/v1.0.0) includes the edge source, v6 ONNX weights, pinned ARM64 wheels, reference calibration, and a SHA-256 manifest. After installing the Raspberry Pi OS prerequisites in the [Pi deployment guide](deploy/raspberry_pi/README.md), extract the ZIP on the Pi. From the extracted folder, `bash setup.sh` checks integrity, installs the packaged Python wheels, and runs the camera-free smoke test. For CSI, install Picamera2 and use `bash setup.sh --csi`.

```sh
bash run.sh --source 0 --camera-size 1280 720 --camera-fps 15 --self-test --snapshot output/doorway.jpg
```

Use the snapshot dimensions to [calibrate the door strip](#set-the-doorway-geometry) in the bundle's `configs/camera.toml`. Replace `--source 0` with `--source csi:0` for the first CSI camera. Run the calibrated profile and save an event log.

```sh
bash run.sh --source 0 --camera-size 1280 720 --camera-fps 15 --config configs/camera.toml --events-csv output/first-run.csv
```

| Mounted-camera check | Procedure | Expected result |
| --- | --- | --- |
| Empty doorway | Leave the gate clear for a short run. | Zero events. |
| One boarding and one alighting | Start empty and have one person enter, then exit completely. | 1 IN, 1 OUT, and occupancy returns to zero. |
| Turn back | Enter the strip and return to the originating side. | Zero events. |
| Close spacing and lighting | Label several crossings in both directions under the lighting expected in service. | Compare event direction, order, and timing with manual labels. Record misses and extras. |
| Live throughput | Run 300 frames with `--max-frames 300` and check `end_to_end_fps`. | Compare measured throughput with the negotiated camera rate. |
| Connected portals | With a compatible backend and bridge connected, submit a known change and inspect the selected bus in the role views. | The REST snapshot and Socket.IO updates reflect the same bus occupancy. |

These mounted-camera and connected-service acceptance checks are pending. [Deployment and model acceptance details](deploy/raspberry_pi/TRAINING_AND_VALIDATION.md)

## Datasets, training, and model selection

The head detector uses head-only annotations. The dataset registry documents source acquisition, folder layout, and availability. Keep raw datasets under `data/raw/<dataset_key>/`. Review the [dataset registry](docs/datasets.md) and [training presets](configs/train_presets.md) before preparing a new run.

```sh
python tools/verify_datasets.py
python tools/prepare_detection_dataset.py
python tools/train_yolo_detector.py --data data/processed/head_detection_yolo/data.yaml --epochs 30 --imgsz 640 --device cpu
```

This is the baseline training workflow. The v6 pilot checkpoint used a later fine-tuning dataset and a 416 px export. The v7 research checkpoint improved SCUT-HEAD Part B box detection, but logged seven entries for the six reviewed boardings in the reference clip. V6 matched the reviewed reference count and is the model shipped for the first overhead pilot. [Checkpoint provenance and measured trade-offs](deploy/raspberry_pi/TRAINING_AND_VALIDATION.md)

## Report and presentation sources

The [submitted report](report/BusFlow-Capstone-Report.pdf) is the edited PDF export. With TeX Live or MiKTeX and `latexmk`, build the [LaTeX source](report/main.tex) from the `report/` folder.

```sh
cd report
latexmk -pdf main.tex
```

The existing figures are included. The [figure generator](report/figure_tools/) uses additional local recordings and experiment logs when regenerating charts or images. To generate the 17-slide PptxGenJS deck, run `npm ci --prefix ppt` and `node ppt/build_deck.js` from the repository root. The [original slide authoring sources](ppt/authoring/) and the [release downloads](https://github.com/rohannijhawan02/busflow-capstone/releases/tag/v1.0.0) include the workflow and animated submission deck.

## Contributors

Yash Agarwal · Manthan Jain · Rohan Nijhawan · Piyush Raj. Mentored by Dr. Sumit Kumar Aggarwal and Dr. Jyoti Maggu.

[Frontend attributions](BusFlow-frontend/CAPSTONE-PROJECT-main/ATTRIBUTIONS.md) · [Showcase font notices](capstone-showcase/public/fonts/) · [Packaged model license](deploy/raspberry_pi/ULTRALYTICS-LICENSE.txt)
