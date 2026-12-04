# BusFlow Capstone

**Smart Bus Monitoring and Camera-Based Occupancy Intelligence System** · CPG 2026-50 · Thapar Institute of Engineering and Technology, Patiala.

BusFlow estimates onboard occupancy by counting completed passenger crossings at a bus doorway. It pairs an edge vision pipeline and Raspberry Pi deployment with a React frontend for passengers, drivers, and transit authorities. The project also specifies how vehicle positions, GTFS data, and count events would feed a central snapshot and stop-level ETA service.

[Capstone report (PDF)](report/BusFlow-Capstone-Report.pdf) · [LaTeX source](report/main.tex) · [A3 poster (PDF)](capstone-showcase/poster.pdf) · [PowerPoint, standalone 3D demo, and Pi package](https://github.com/rohannijhawan02/busflow-capstone/releases/tag/v1.0.0)

## System design

![BusFlow system architecture](report/figures/fig_02_system_architecture.png)

1. **Capture and detect.** OpenCV reads a video or USB camera. The Raspberry Pi runtime also supports CSI cameras through Picamera2. The v6 YOLOv8n pilot model detects heads in the calibrated overhead view. ONNX Runtime provides CPU inference on the Pi.
2. **Track and count.** A ByteTrack-style association step follows detections across frames. The counter emits `IN` or `OUT` once an observed track traverses a finite doorway strip and is confirmed on the opposite side. The count starts from a configured initial occupancy. The runtime can emit JSON to stdout or MQTT and write an event CSV or annotated video.
3. **Present.** The Passenger portal supports bus search and tracking, the Driver portal displays trip and occupancy controls, and the Authority portal presents a fleet view. The React client consumes REST snapshots and Socket.IO updates from a compatible API.
4. **Integrate.** The report specifies the MQTT-to-HTTP bridge, GNSS and Delhi OTD ingestion, route matching, and a Kalman ETA that separates running time from stop dwell. This checkout contains the design and a showcase simulation. Live portal workflows require a separately supplied backend, and mounted-camera and connected-service acceptance are pending.

The density branch estimates visible-head mass for diagnostics and supports optional crossing validation profiles. The pilot uses the discrete detector and tracker. See the [density evaluation](docs/temporal_density_validation.md) for the measured trade-offs.

## Project structure

| Path | Contents |
| --- | --- |
| [`bus_counter/`](bus_counter/) | Python CLI, capture, preprocessing, inference, tracking, counting, density, replay cache, and telemetry |
| [`configs/`](configs/) | TOML profiles for cameras, external replay, datasets, and the Pi runtime |
| [`tools/`](tools/) | Dataset preparation, model training and export, evaluation, and Pi packaging |
| [`tests/`](tests/) | Edge pipeline, evaluation, telemetry-adjacent runtime, and deployment tests |
| [`CameraModule/`](CameraModule/) | Earlier, standalone OpenCV/YOLO camera counter with its own config and tests |
| [`deploy/raspberry_pi/`](deploy/raspberry_pi/) | ARM64 dependency pins, install and launch scripts, camera setup, and validation plan |
| [`BusFlow-frontend/CAPSTONE-PROJECT-main/`](BusFlow-frontend/CAPSTONE-PROJECT-main/) | React/Vite TypeScript client, environment template, role-bound routes, and map components |
| [`capstone-showcase/`](capstone-showcase/) | Three.js presentation, poster page, assets, and [recording instructions](capstone-showcase/RECORDING_GUIDE.md) |
| [`ppt/`](ppt/), [`poster/`](poster/), [`video/`](video/) | Editable presentation, earlier poster, and video-rendering sources |
| [`report/`](report/) | Submission PDF, LaTeX chapters, TikZ diagrams, figures, and references |
| [`docs/`](docs/), [`data/`](data/) | Engineering handoff, validation records, and lightweight annotation and event references |

## Run locally

### 3D showcase and poster

With Node.js 24 and npm 11, install the locked dependencies and start Vite from the repository root.

```sh
cd capstone-showcase
npm ci
npm run dev
```

Open `http://127.0.0.1:5175/` for the presentation or `http://127.0.0.1:5175/poster.html` for the poster. Use the arrow keys to navigate and `L` to open the demo launchpad. This is the quickest way to explore the system without hardware or API credentials. `npm run build` outputs both pages to `dist/`.

### BusFlow web portals

```sh
cd BusFlow-frontend/CAPSTONE-PROJECT-main
npm ci
npm run dev
```

Vite serves the frontend on port `5173` by default. Copy `.env.example` to `.env` to override the REST and Socket.IO endpoint, which defaults to `http://127.0.0.1:4000`. Login and live data require the compatible API. Run `npm run build` for the deployable assets. See the [frontend guide](BusFlow-frontend/CAPSTONE-PROJECT-main/FRONTEND.md) for endpoints and the three role workflows.

### Edge counter on a desktop

Set up Python 3.11–3.13 and activate a virtual environment. Python 3.13 was used for the release checks.

```sh
python -m venv .venv
# Windows PowerShell: .\.venv\Scripts\Activate.ps1
# macOS/Linux: source .venv/bin/activate
python -m pip install -r requirements.txt
python -m bus_counter.cli run --help
```

Extract the Pi release ZIP to the repository root to obtain `bus-counter-raspberry-pi/models/head_detector_v6.onnx`. For a recording, copy `configs/raspberry_pi.toml` and calibrate the frame size, gate coordinates, and interior side to the camera view. The shipped profile describes the 1920 × 1080 overhead reference. Change the profile path below if you create a calibrated copy.

```sh
python -m bus_counter.cli run --source path/to/doorway.mp4 --model bus-counter-raspberry-pi/models/head_detector_v6.onnx --config configs/raspberry_pi.toml --events-csv output/events.csv
```

Use `--source 0` for a USB camera, `--show` for the desktop overlay, or `--mqtt-host localhost` for a local broker. For offline reviews, `--save-detections` records observations and `--replay-detections` lets you test a new gate on that same clip. See the [counter guide](docs/counter-guide.md) for calibration controls, density options, and local training commands.

### Raspberry Pi deployment

Download **`bus-counter-raspberry-pi.zip`** from the [release](https://github.com/rohannijhawan02/busflow-capstone/releases/tag/v1.0.0). The bundle contains the source, v6 ONNX weights, the reference profile, a pinned ARM64 wheelhouse, and an integrity manifest. Use Raspberry Pi 4/5 with 64-bit Raspberry Pi OS Lite Trixie and Python 3.13. See the [Pi deployment guide](deploy/raspberry_pi/README.md) for install, USB or CSI capture, and gate calibration. [Model selection and hardware acceptance](deploy/raspberry_pi/TRAINING_AND_VALIDATION.md) documents the deployment criteria.

### Report and presentation source

The linked PDF is the edited submission export. The LaTeX sources record the engineering report and can be built locally with TeX Live or MiKTeX and `latexmk`. Figures used by the report are checked in. The [figure generators](report/figure_tools/) also retain the experimental plotting and image composition logic. Rebuilding those figures requires the corresponding local recordings and experiment logs.

```sh
cd report
latexmk -pdf main.tex
```

The source-driven, 17-slide PowerPoint generator uses PptxGenJS. From the repository root, run `npm ci --prefix ppt` followed by `node ppt/build_deck.js`. The animated submission deck and standalone showcase HTML are available as release downloads. See the [submission deck source](ppt/authoring/) for its original authoring workflow.

## Validation results

| Check | Reported result | Scope |
| --- | --- | --- |
| v6 PyTorch and packaged ONNX | 6 IN, 0 OUT, with matching event frames | One 1,499-frame overhead reference recording |
| Detection replay controls | 6 IN forward, 0 events with empty detections, 6 OUT in reverse | Controlled replays of the reference clip |
| Public held-out images | 0.7665 mAP50, 0.3129 mAP50:95 | 216 images at 640 px. Source video groups overlap across some splits. |
| SCUT-HEAD Part B | 0.5729 mAP50 and 0.5417 recall | v6 on 500 test images at 416 px |
| Independent alighting transfer | 0 of 5 exits recovered by either evaluated profile | Labeled PAMELA-UANDES excerpt with different geometry |
| Packaged ONNX throughput | 10.71 processing FPS and 9.22 end-to-end FPS | Windows i7-12700H host replay |

[PyTorch event log](docs/evidence/v6_final_bus_events.csv) · [ONNX event log](docs/evidence/pi_release_host_events.csv) · [External-video results](docs/external_video_validation.md) · [Research and datasets](docs/datasets.md)

Run the edge regression suite from the repository root.

```sh
python -m pytest -q tests CameraModule/test_counter_logic.py
```

The dataset registry describes the acquisition and preparation workflow. Supply source footage and datasets separately under the documented paths. The release supplies the selected ONNX checkpoint. PyTorch research checkpoints and raw recordings are local inputs to the experiments.

## Contributors

Yash Agarwal · Manthan Jain · Rohan Nijhawan · Piyush Raj. Mentored by Dr. Sumit Kumar Aggarwal and Dr. Jyoti Maggu. Third-party notices are available in the [frontend attributions](BusFlow-frontend/CAPSTONE-PROJECT-main/ATTRIBUTIONS.md), the [showcase font notices](capstone-showcase/public/fonts/), and the [packaged model license](deploy/raspberry_pi/ULTRALYTICS-LICENSE.txt).
