# Repository & Final Report Audit (`CPG 2026-50`)

> **Audit Scope:** Strictly derived from `report/`, `bus_counter/`, `CameraModule/`, `configs/`, `deploy/raspberry_pi/`, `docs/`, `tests/`, `tools/`, `BusFlow-frontend/CAPSTONE-PROJECT-main/`, `Capstone_5_Dec_2026_Agent_Pack/`, and `showcase-assets/`. Zero legacy presentation, poster, or video artifacts were inspected or included. Missing measurements are explicitly marked `[TODO: VERIFY]`.

---

## 1. Project Identity & Team Roster (Verified from `report/main.tex` & `report/chapters/ch7_metrics.tex`)

- **Project Title:** Smart Bus Monitoring and Camera-Based Occupancy Intelligence System (**BusFlow**)
- **Group:** `CPG 2026-50` (Team Code: `GU9WR5G6`)
- **Course:** `UCS794` Capstone Project — BE Fourth Year (`COE/ECE`), January–December 2026
- **Department & Institute:** Computer Science and Engineering Department (CSED), Thapar Institute of Engineering and Technology (TIET), Patiala
- **Mentor & Co-Mentor:**
  - **Mentor:** Dr. Sumit Kumar Aggarwal (Assistant Professor, CSED)
  - **Co-Mentor:** Dr. Jyoti Maggu (Assistant Professor, CSED)
- **Team Members & Owned Modules (`Table 15`):**
  1. **Yash Agarwal** (`102306045`) — *Edge Computer Vision & Density Research*: Dataset label audits (bag-vs-head fix), YOLOv8n v6/v7 comparisons, doorway geometry gate profile, event reference logs.
  2. **Rohan Nijhawan** (`102303203`) — *Raspberry Pi ARM64 Packaging & GNSS/MQTT*: Offline ARM64 Trixie wheelhouse bundle, SHA-256 manifest, camera self-test/calibration, GNSS/MQTT device handoff.
  3. **Manthan Jain** (`102353005`) — *Backend/ETA Architecture & Delhi OTD Integration*: Team coordinator, GTFS-RT/Delhi OTD ingestion specification, metric map-matching, dual Kalman ETA estimator states.
  4. **Piyush Raj** (`102303618`) — *BusFlow React/Leaflet Frontend, Testing & Documentation*: Passenger, Driver, and Authority portals (`React 18 + Vite 6 + Leaflet + Socket.IO`), Vite production build, test & report consolidation.

---

## 2. Four-Layer System Architecture & Verified Tech Stack

1. **Layer 1 — Onboard Bus Edge (`bus_counter/`, `deploy/raspberry_pi/`):**
   - **Target Hardware:** Raspberry Pi 4 or 5 running Raspberry Pi OS Lite Trixie (64-bit, `aarch64`), Python `3.13` (standard GIL build). Regulated power supply, USB or CSI camera (`Picamera2`), UART/USB GNSS receiver via `gpsd` (WGS-84, UTC fix time, speed, course).
   - **Vision Pipeline:**
     - Optional illumination normalization: LAB `CLAHE` + cached gamma LUT (disabled in `configs/raspberry_pi.toml` pilot).
     - Head-only **YOLOv8n** exported to **ONNX opset 20** (`head_detector_v6.onnx`, `12,141,553` bytes / ~`12.14 MB`, `416x416` input, `conf=0.20`, `NMS IoU=0.45`), executed via **ONNX Runtime 1.23.2** (CPU provider, `3` inference threads) + headless OpenCV.
     - **Tracker (`LightweightByteTracker` in `bus_counter/tracking.py`):** Two-stage ByteTrack-style association (`track_high_threshold=0.25`, `track_low_threshold=0.15`, `new_track_threshold=0.25`, `match_iou_threshold=0.2`, `track_buffer_frames=30`, `min_hits=2`, `min_box_size=25`), constant-velocity motion prediction, IoU + centroid distance + width-ratio matching, and duplicate suppression.
     - **Counter (`SpatialStateMachine` in `bus_counter/counting.py`):** Finite rotated doorway gate (`x=300..1810, y=309..490` at `1920x1080`, `zone_angle=0.0`, `interior_side="above"`, `5px` margin, `20px` lateral allowance). Requires observed origin, strip/centerline traversal, and **2 opposite-side confirmations**. Hesitant U-turns cancel cleanly; tracks born inside the gate cannot establish an origin (`allow_inferred_origin=false`).
     - **Research Density Branch (`bus_counter/density.py`, `fusion.py`):** Optional `384x384` CSRNet-style dilated neck / Bayesian Loss head-density estimation (`>= 0.25` head-equivalents or `>= 2` supporting observations in 12 frames). Kept opt-in; production Pi uses discrete tracks only.
     - **Privacy & Telemetry:** Raw video never leaves the bus. Emits 1 Hz JSON via stdout or **Paho MQTT** (`QoS 0`, unretained, topic `bus/door/counts`) with `{entered, exited, net_delta, occupancy, mode, ...}`. GNSS uploads independently at 1 Hz sample / 3–5 s cadence via authenticated HTTPS `POST /telemetry/gps` with bounded offline backlog.

2. **Layer 2 — External Data & Identity Services:**
   - **Delhi Open Transit Data (OTD):** Static GTFS schedule + authorized GTFS-Realtime `VehiclePositions.pb` protobuf feed. Note: Delhi OTD's principal static file list omits `shapes.txt` and documents approximate constant-speed stop times (`otd_docs`), motivating validated road-following geometry and explicit fallback provenance.
   - **Identity:** Hosted Setu **DigiLocker** and **Aadhaar eKYC** redirect/callback flow (`/auth/digilocker/callback`, `/auth/ekyc/callback`) alongside local credential login (`POST /auth/login`).

3. **Layer 3 — Central Backend & Custom ETA Engine (Architected Specification in `ch4_design.tex` & `ch5_impl_results.tex`):**
   - **Stack:** NestJS + PostgreSQL (durable trips, fixes, stop/link events) + optional Redis (latest state cache) + MQTT-to-HTTP `/telemetry/occupancy` bridge.
   - **ETA Algorithm (`Algorithm 3`, following Newson & Krumm 2009, Kalman 1960, Achar et al. 2020):**
     - *Route-Constrained Metric Map-Matcher:* Projects GNSS fix $\mathbf{y}_k$ onto candidate directed edges minimizing $J_i = (e_i/\sigma_\perp)^2 + w_\theta(\Delta\theta_i/\sigma_\theta)^2 + (s_i^* - \hat s^-)^2/(P_{ss}^- + \sigma_s^2)$.
     - *Time-Domain Kalman Filter:* State $\mathbf{x} = [s, v]^\top$ (along-route distance in m, speed in m/s), constant-velocity transition, innovation gating, bounded coasting (capped at `10 s`).
     - *Ordered Stop Tracker:* Arrival confirmed within `25 m` + low speed; departure confirmed past `40 m` exit threshold; isolates stop **dwell** from in-link **running time**.
     - *Spatial Pace Kalman Filter:* Link pace $p_i = m_i + r_i$ (s/m) where traffic residual $r_i$ decays exponentially downstream ($\phi_{i+1} = \exp(-d_{i,i+1}/\ell)$, $\ell = 800\text{ m}$), fusing same-pattern peer traversals.
     - *Hybrid Forecast & Provenance:* $\widehat{A}_j = t_0 + T_{k,\mathrm{rem}} + \sum_{i=k+1}^{j-1}(\hat{d}_i + L_i\hat{p}_i)$, explicitly tagged as `live`, `degraded_live`, `schedule`, or `unavailable`. (Note: Live central NestJS ETA server execution is `[TODO: VERIFY]` on field arrivals; evaluated structurally against literature benchmarks in Table 12.)

4. **Layer 4 — BusFlow Multi-Role Frontend (`BusFlow-frontend/CAPSTONE-PROJECT-main/`):**
   - **Stack:** React `18.2.0`, TypeScript, Vite `6.3.5`, Tailwind CSS `4.1.12`, React Router `7.13.0`, Leaflet (`^1.9.4`) with OpenStreetMap/CARTO tiles, Socket.IO Client (`^4.8.3`), Recharts (`2.15.2`), Lucide React.
   - **Routes & Portals (`src/app/routes.tsx`):**
     - `/` (`Home`): Landing & role-gated login (plus Setu DigiLocker/eKYC callbacks).
     - `/passenger` (`PassengerDashboard`): Stop-pair autocomplete (`/route/stops`), bus-number search, color-coded occupancy (`<35%` green, `35–70%` amber, `>70%` red).
     - `/passenger/track/:busId` (`PassengerTracking`): 5s REST poll + `bus:update` Socket.IO, route-snapped `MovementEngine` interpolation, ETA (`N/A` when unavailable), Next Stop, Occupancy %, update age.
     - `/driver` (`DriverDashboard`): Bus selector, ordered route stop list, oversized glanceable occupancy card (`0/50`, Low/Med/High, `- Remove` / `+ Add` via `POST /telemetry/occupancy`), one-tap `Emergency Alert` (`tel:112` + `POST /emergency/alerts`).
     - `/authority` (`AuthorityDashboard`): Overview KPIs, 14-day IST hourly Recharts bar chart, Live Fleet Map (captured at **5,716 live Delhi OTD markers**), route filters, stale-bus indicator (`>25 min`), emergency alert feed (`alert:emergency`).

---

## 3. Verified Metrics, Audits & Literature Benchmarks (Strict Zero-Fabrication)

### 3.1 Vision Detector & Doorway Counting (`report/chapters/ch5_impl_results.tex`, Tables 9–11)
- **Dataset Splits & Hygiene:**
  - Head-only `v6`: `1,755` train / `272` val / `216` test (`8,237` boxes + `92` explicit empty negatives); frame-250 audit fixed a mislabeled bag crop `[845, 665, 990, 790]` vs. covered red-dupatta head `[875, 900, 1075, 1080]`, replacing 12 bag-positive crops.
  - Clean `v7` research merge (+ SCUT-HEAD Part B): `3,189` train / `733` val / `716` test (SHA-256 byte-deduplicated; `66` train–test source-video groups still shared, motivating sequence-level event validation).
- **Image Detection Metrics (`Table 9`):**
  - Public `216` images (`2,827` heads, `640 px`): Original `mAP50=0.677` → `v2 0.732` → `v4 0.7549` → **`v6 P=0.7878, R=0.7064, mAP50=0.7665, mAP50-95=0.3129`** → `v7 mAP50=0.7530`.
  - Official SCUT-HEAD Part B `500` images (`9,446` heads, `416 px`): `v6 mAP50=0.5729 (P=0.6683, R=0.5417)` vs. **`v7 mAP50=0.7874 (P=0.8137, R=0.7001, mAP50-95=0.3904)`**.
- **Doorway Event Crossing Parity (`CameraModule/video5.mp4`, 1,499 frames, ~25.02 fps, 6 manually reviewed boarders):**
  - Original narrow gate: `2 IN / 0 OUT` → Wider gate (old detector): `5 IN / 0 OUT` → `v5` (missed red-dupatta): `5 IN / 0 OUT` → Early `v6` (false strap at frame 366): `7 IN / 0 OUT` → **`Final v6 PyTorch & Packaged v6 ONNX`: `6 IN / 0 OUT`** at exact matching frames `[344, 362, 421, 539, 646, 709]`! Empty control: `0 events`; Reversed clip control: `6 OUT / 0 IN`.
  - `v7` logged `7 IN / 0 OUT` (extra event at frame 725) and missed more dupatta head observations → **`v6` selected for Raspberry Pi pilot**.
- **Density Ablation (`Table 11`):**
  - 9 main frames count MAE: `0.545` (neck ep17) / `0.504` (Bayesian ep7); Empty-frame false mass dropped `0.159 → 0.0124`.
  - Spatial threshold (`0.25`) rejected 2 valid reversed exits (`4/6 OUT`); Strict temporal rejected early-v6 strap (`6/6 IN`) but lost 1 reversed exit (`5/6 OUT`); 1-frame-gap temporal recovered `6/6 IN` & `6/6 OUT`.
- **Host Throughput & Automated Tests:**
  - **Automated Suite:** **`83 / 83` pytest tests passed** in `4.67 s` (`78` `tests/` + `5` `CameraModule/test_counter_logic.py`).
  - **Windows Host (`i7-12700H`, ONNX Runtime `1.23.2`, 3 threads):** `10.71` processing FPS / `9.22` end-to-end FPS (second run `10.18` / `9.04` FPS); PyTorch + temporal density `2.39` processing FPS; cached recount `1,702.56` FPS.
  - **Raspberry Pi On-Device Sustained FPS & Thermal:** `[TODO: VERIFY]` (ARM64 bundle SHA-256 verified across 36 files & 11 offline wheels + Windows smoke test `OK`; on-hardware Pi 4/5 thermal & FPS run pending field mount).
  - **Frontend Build:** `Vite 6.3.5` production build succeeded in `8.31 s` (`133.91 kB` CSS, `934.06 kB` JS / `272.62 kB` gzip).

### 3.2 Published ETA Benchmarks & Literature (`Table 2` & `Table 12`)
- **Cathey & Dailey (2003):** Portland/Seattle AVL reduced 90%-catch wait margins from `3.98 / 11.03 min` (schedule) to `1.45 / 1.35 min` (5-min AVL).
- **Vanajakshi et al. (2009) & Padmanaban et al. (2010):** Section travel-time & arrival prediction under heterogeneous Indian bus traffic.
- **Kumar et al. (2017, Chennai):** Exponential smoothing + Kalman correction beat smoothing alone on `100 / 105` trips (lower arrival MAPE on `4 / 5` days).
- **Achar et al. (2020, Chennai; 2022, Delhi):** Spatial Kalman filter modelling cross-link correlation & nonlinear EKF/PF evaluation on 3 Delhi routes.
- **Paliwal & Biyani (2019, Delhi Route 1):** Route-specific `LSTM` `38.59 s` MAE vs. `Masked CNN` `30.40 s` MAE (motivates cold-start Kalman baseline before local archives exist).
- **Petersen et al. (2019, Copenhagen 4A, 15-min horizon):** Historical avg `3.23 min` MAE (`4.35 min` RMSE, `6.51%` MAPE), `LSTM` `2.48 min` MAE, `ConvLSTM` `1.99 min` MAE.
- **Kam et al. (2024, Johor Bahru):** `LightGBM` `30.07 s` MAE (`45.60 s` RMSE) vs. `XGBoost` `37.81 s` MAE (`58.48 s` RMSE).
- **Our BusFlow Field Stop-Arrival MAE:** `[TODO: VERIFY]` (structural Kalman + map-matching + dwell decomposition specified & compared; awaiting synchronized GPS/stop-arrival field replay).

---

## 4. Hardware Setup, Start/Stop & Troubleshooting (`deploy/raspberry_pi/README.md`)

- **Install (Offline ARM64):**
  1. `sudo apt install python3-venv unzip libgomp1 libstdc++6` (add `python3-picamera2` if using CSI ribbon camera).
  2. `unzip bus-counter-raspberry-pi.zip && cd bus-counter-raspberry-pi && bash setup.sh` (pass `--csi` for CSI; verifies `SHA256SUMS`, installs 11 offline wheels with `--no-index --require-hashes`, runs `smoke_check.py` expecting `Smoke test OK`).
- **Calibrate:** `bash run.sh --source 0 --camera-size 1280 720 --camera-fps 15 --self-test --snapshot output/doorway.jpg` → copy `configs/raspberry_pi.toml` → `configs/camera.toml`, set `zone_x1..y2`, `interior_side`, `require_frame_size = true`.
- **Start / Replay / Stop:**
  - Live USB/CSI: `bash run.sh --source 0 --camera-size 1280 720 --camera-fps 15 --config configs/camera.toml --events-csv output/first-run.csv` (`Ctrl-C` stops and flushes pending deltas).
  - Desktop Review: `.\tools\review_bus.ps1` (`Space` pause, `H` density, `Q`/`Esc` quit).
  - Troubleshooting: `require_frame_size = true` catches USB mode changes; falls back to stdout JSON if MQTT broker unreachable; use `--max-frames 300` to check `end_to_end_fps` and tune `inference_threads`.

---

## 5. `/showcase-assets/` Inventory (29 Verified Files)

- `fig_01_gantt_wbs.png` .. `fig_18_transfer_and_fps_summary.png` (report architecture, UML, doorway geometry, ETA flow, detector/density/FPS charts)
- `fig_13_camera_frame_clean.png` (overhead reference frame accompanying the doorway geometry overlay)
- `fig_19_prototype_vision_screenshots.png` & cropped `panel_vision_tracking.png`, `panel_vision_density.png`
- `fig_20_prototype_frontend_screenshots.png` & cropped `panel_passenger_search.png`, `panel_passenger_tracking.png`, `panel_driver_dashboard.png`, `panel_authority_map.png`
- `debug_count_frame.jpg` (1920x1080 real overhead doorway frame), `tiet_logo.png` (2218x2030)

## 6. Interim review for Slides 7–17, recording, and poster

- **Slide 7.** Treat the six boardings as event parity on the reviewed overhead clip. Use qualified categories for prior approaches. The report describes transit-specific ETA and feed-based services, including TransitClock and OneBusAway. The React client uses CARTO and OpenStreetMap tiles. The ETA design uses route geometry without a paid directions call. See `report/chapters/ch2_req.tex` and the evidence-by-objective table in `ch5_impl_results.tex`.
- **Slides 8–9.** The three display stages represent four logical layers. Show Delhi OTD and identity as external inputs. GNSS and occupancy carry independent timestamps. Local occupancy publishes unretained QoS 0 MQTT or falls back to stdout at broker setup failure. The bounded persistent replay queue belongs to the GNSS design. The central bridge, snapshot publication, and Kalman worker are documented system contracts. See `report/chapters/ch4_design.tex`, `bus_counter/telemetry.py`, and `configs/raspberry_pi.toml`.
- **Slides 10–11.** Label archived UI and vision images as captures. The Authority crop shows 5,716 feed markers at capture time. The locked production pilot uses track-based counting and requires observed origin, finite gate traversal, and two far-side confirmations. The density branch remains optional research. Child and dense-doorway sketches illustrate scenarios without separate cohort scores. See `showcase-assets/panel_authority_map.png`, `bus_counter/counting.py`, and the event/density tables in `ch5_impl_results.tex`.
- **Slides 12–14.** Present route-constrained map matching, time and spatial pace Kalman filters, dwell, and fallback provenance as the ETA design. Use explicit example labels for animations. Present driver adjustments and emergency alerts for the role workflow. Field ETA error, mounted Pi thermals and FPS, and camera-to-UI latency are `[TODO: VERIFY]`. See Algorithms 1–3 and the last evaluation sections of `report/chapters/ch5_impl_results.tex` and dispatch scope in `ch2_req.tex`.
- **Slides 15–17.** Use the four showcase checkpoints and the separate report objective numbers according to their respective labels. Draw learning and contributions from `report/chapters/ch7_metrics.tex`. Mark a live camera source as optional until a mounted unit and feed are confirmed.
- **Recording and poster.** Hardware connection and field acceptance steps come from `deploy/raspberry_pi/README.md`. The approved assets provide overhead replay and portal captures. A photo of the actual Pi wiring, synchronized live integration results, and a public demo video URL are `[TODO: VERIFY]`.

The published benchmark values were corroborated against the report, validation notes, and saved figures. The raw crossing CSVs and Windows host run log cited by the report were absent from their named paths in this checkout.
