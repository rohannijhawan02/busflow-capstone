# BusFlow presentation fact sheet

CPG 2026-50 · End-Semester Evaluation · December 2026

Source of record is the capstone report. Section and table references below follow the current report build. PNG filename numbers identify assets and can differ from report figure numbers (the screenshot composites named fig_19 and fig_20 are report Figures 15 and 16). Literature keys resolve through §2.1, Appendix A and MASTER_REFERENCES.md.

## 1. Title

**Smart Bus Monitoring and Camera-Based Occupancy Intelligence System** (report cover). **BusFlow** is the application name.

- Mentor — Dr. Sumit Kumar Aggarwal. Co-Mentor — Dr. Jyoti Maggu. Both are Assistant Professors, CSED.
- Group **CPG 2026-50**, BE Fourth Year — COE/ECE.
- Yash Agarwal (102306045), Manthan Jain (102353005), Rohan Nijhawan (102303203), Piyush Raj (102303618). This is the cover order.
- Computer Science and Engineering Department, Thapar Institute of Engineering and Technology, Patiala. December 2026.
- Visual — `report/tiet_logo.png`. Source — report cover in `main.tex` and front matter.

## 2. Table of Contents

Suggested 11-minute allocation for the requested 10–12 minute talk.

| Slides | Topic | Time |
| --- | --- | --- |
| 1–2 | Title and roadmap | 0:40 |
| 3–5 | Background, scope and objectives | 1:30 |
| 6–7 | Literature survey | 1:20 |
| 8–10 | Architecture, tools and snapshots | 1:45 |
| 11–14 | Doorway counting, ETA, integration and experimental results | 4:00 |
| 15–17 | Deliverables, learning and individual roles | 1:45 |

## 3. Background of Project

- The design target is an Indian urban bus network that can start with one instrumented bus and expand route by route. Tier-2 transit is the presentation framing. Delhi OTD is the external data integration case.
- Mixed traffic and variable stop dwell change travel times and spacing between buses. A position marker can be hard to interpret at a branch or in the wrong direction. Timetable, observed position and stop-specific ETA convey different information.
- Riders need visibility into both arrival time at their stop and onboard crowding. Driver staff need a count they can correct. Authority staff need to distinguish delayed service, close headways and outdated positions.
- Source — §§1.1–1.3. The report supplies problem rationale and a prototype evaluation. It supplies no measured Tier-2 headway distribution or rider wait reduction for BusFlow.

## 4. Scope and Utility of the Project

1. **Onboard edge** — Raspberry Pi RGB doorway vision estimates directional crossings and onboard passenger count. Independent GNSS acquisition specifies timestamped vehicle fixes.
2. **External data and identity** — authorized Delhi OTD GTFS-Realtime positions and static GTFS catalog. Local routes and vehicle identities are managed separately. Setu hosts DigiLocker/Aadhaar eKYC verification in the identity flow.
3. **Central server and ETA** — NestJS/PostgreSQL design with optional Redis. Normalizes positions, matches route progress, predicts stop ETA and joins occupancy on the bus/run context.
4. **Web client** — Passenger stop search and tracking, Driver count correction and emergency actions, Authority fleet map, analytics and alerts.

Onboard inference sends numeric counts and deltas via MQTT. Position and count summaries reduce uplink demand relative to video streaming and keep raw camera frames and persistent passenger identities out of the edge telemetry. One calibrated doorway and a known or reconciled initial load are assumed for counting. Other doors need instrumentation or separate reconciliation. Scope excludes fare collection, automated dispatch and passenger identification. Source — §§1.3–1.6, 3.2, 4.1 and 6.2.

## 5. Objectives

Exact §1.7 objective wording with §5.7/Table 13 evidence status. Table 12 is the published ETA comparison supporting O2.

| ID | Objective | Verified status |
| --- | --- | --- |
| O1 | Acquire live onboard GNSS positions and define a common ingestion contract with authorized Delhi OTD vehicle observations. | Architecture defined, visualization implemented |
| O2 | Develop a stop-specific ETA methodology using route-constrained map-matching, spatial Kalman pace updates and explicit dwell and fallback rules. | Algorithm specified and compared |
| O3 | Train a head-only RGB YOLOv8n detector and combine ByteTrack-style association with a doorway state machine for directional counting. | Implemented & Benchmarked |
| O4 | Package the selected ONNX model and camera runtime for offline installation on Raspberry Pi ARM64. | Packaged & Verified |
| O5 | Define NestJS/PostgreSQL services with optional Redis for vehicle, route, trip, occupancy and operational records, including position and count telemetry contracts. | Contracts documented, client implemented |
| O6 | Build the Passenger, Driver and Authority portals in BusFlow using shared fleet data and role-specific workflows. | Implemented & Build-Verified |
| O7 | Evaluate the prototype with dataset audits, event-level video replay, ONNX parity, automated tests, host benchmarks, deployment package verification and a production frontend build. | Verified across the automated suite (83/83 passed) |

## 6. Literature Survey — Detection, Tracking and Density

| Source | Relevance to BusFlow |
| --- | --- |
| Redmon et al., CVPR 2016, original YOLO (`redmon2016`). Jocher, Chaurasia and Qiu, Ultralytics YOLOv8, 2023 software (`yolov8`). | Single-pass object detection. BusFlow fine-tuned the nano detector for heads. |
| Zhang et al., ECCV 2022, ByteTrack (`bytetrack2022`). | Lower-confidence matches can continue existing tracks. BusFlow uses a local ByteTrack-style association. |
| Peng et al., ICPR 2018, Detecting heads using feature refine net and cascaded multi-scale architecture (`scuthead2018`). Wermuth et al., 2026, PMOF (`pmof2026`). | Multiscale heads and overhead fisheye monitoring motivate view-specific validation. SCUT-HEAD contributed data. PMOF is surveyed literature. |
| Li et al., CVPR 2018, CSRNet (`csrnet2018`). Ma et al., ICCV 2019, Bayesian Loss (`bayesian2019`). Wang et al., NeurIPS 2020, Distribution Matching (`dmcount2020`). | Density-map estimation and point supervision. BusFlow evaluated Gaussian and Bayesian density approaches. |
| Liu et al., IEEE TPAMI 2022 (`peopleflows2022`). Ren et al., IEEE TIP 2021 (`trackingbycounting2021`). Fang et al., ICME 2019 (`fdst2019`). | Flow and video context motivate spatial and temporal cross-checks and sequence-aware splits. |

Gap addressed — overhead occlusion, headwear, bag or strap false detections, hesitant movement, and sequence overlap all require event-level checks. Track identity and finite gate evidence determine completed passage. Density is an optional diagnostic/validator. Source — §§1.3, 2.1 and 5.2–5.5.

## 7. Literature Survey — Transit ETA, Map Matching and Kalman Filtering

- Kalman (1960, `kalman1960`) supplies the recursive linear filtering basis. Newson and Krumm (2009, `newson2009`) use HMM map matching with sequential evidence under sparse or noisy locations. BusFlow uses route-constrained candidate scoring with continuity.
- Cathey and Dailey (2003, `cathey2003`) use automatic vehicle locations for arrival/departure prediction. Vanajakshi et al. (2009, `vanajakshi2009`) and Padmanaban et al. (2010, `padmanaban2010`) cover mixed/Indian traffic. Kumar et al. (2017, `kumar2017`) combine exponential smoothing and state-space filtering.
- Achar et al. (2020, `achar2020`) model spatial dependence in bus arrival prediction and motivate the running-pace filter. Achar et al. (2022, `achar2022`) evaluate a nonlinear approach on three Delhi routes. Paliwal and Biyani (2019, `paliwal2019`) evaluate a route-specific Delhi approach.
- MobilityData GTFS Schedule and GTFS-Realtime (`gtfs_schedule`, `gtfs_rt`, `gtfs_rt_bp`) supply catalog and observation formats. Delhi OTD (`otd_docs`, `otd_static`, `otd_realtime`) supplies the documented authorized position feed and static data. TransitClock and OneBusAway are cited examples of prediction and rider delivery (`transitclock`, `onebusaway`).
- Addressed gaps — changing running pace, separate stop dwell, approximate schedules and incomplete geometry, and inconsistent freshness and units across position, ETA and occupancy. Use approved geometry, explicit ETA provenance and independently timed snapshot fields. §3.1 proposes comparison on common forecast origins, targets, horizons and independently timed arrivals.

**Published benchmarks from Table 12, with study context** (optional speaker notes).

| Study | Published result quoted in the capstone |
| --- | --- |
| Petersen et al., Copenhagen 4A, accumulated travel over 32 links | Historical average MAE 3.23 min, RMSE 4.35 min, MAPE 6.51%. At 15 min horizon, LSTM MAE 2.48 min and ConvLSTM MAE 1.99 min. |
| Cathey and Dailey, Portland and Seattle | At 90% catch probability, timetable margins 3.98 and 11.03 min, respectively. Five-minute AVL horizon margins 1.45 and 1.35 min. |
| Kumar et al., Chennai | Kalman correction reduced section-time MAPE for 100/105 trips. Combined method lowered arrival-time MAPE on four of five days. |
| Achar et al. 2020, Chennai | Field evaluation. Table 12 quotes no numerical error. |
| Kam et al., Johor Bahru | LightGBM MAE/RMSE 30.07/45.60 s. XGBoost 37.81/58.48 s. |
| Paliwal and Biyani, Delhi Route 1 | LSTM baseline MAE 38.59 s. Masked CNN MAE 30.40 s on the study target. |

These studies have different targets, routes and horizons. BusFlow's comparison is structural. The report gives no BusFlow Delhi ETA MAE/RMSE, route accuracy comparison on matched targets, or measured ETA delivery latency.

## 8. System Architecture

Use `fig_02_system_architecture.png`. Summarize the four blocks from slide 4 using these paths.

- Edge camera → head detection → local association → gate → integer count/JSON → MQTT → proposed HTTP occupancy bridge. Driver adds a separate manual occupancy path.
- Edge GNSS → authenticated GPS endpoint. Authorized external Delhi OTD positions and static GTFS import → central server. Provider-hosted Setu returns an identity flow request to backend session handling.
- Server design → source arbitration and deduplication → trip/pattern resolution → map match → temporal KF → stop cursor → spatial pace KF → versioned snapshot. PostgreSQL durable records and optional Redis current state.
- REST and Socket.IO `bus:update` → role portals. Leaflet interpolation smooths the marker. The browser formats backend ETA fields. Observation times remain independent. Source — §§3.2, 4.1–4.2.

## 9. Techniques and Tools Used

| Area | Stack and use |
| --- | --- |
| Edge vision | PyTorch and Ultralytics YOLOv8n for training. ONNX Runtime 1.23.2 CPU, OpenCV headless, NumPy, optional Picamera2 for CSI. Pi 4 or 5, Raspberry Pi OS Lite Trixie 64-bit, ARM64, standard GIL-enabled CPython 3.13. |
| Position and telemetry | GNSS over UART/USB with gpsd, WGS-84 fix and UTC observation time. Authenticated HTTPS GPS uplink design. Paho MQTT publishes counts. GTFS-Realtime protobuf and static GTFS for Delhi OTD. |
| Backend architecture | NestJS, PostgreSQL, optional Redis, REST/JSON and Socket.IO. Metric map matching plus separate temporal and spatial Kalman filters. |
| Frontend | React 18 (18.2.0 pin), TypeScript, Vite 6 (verified build 6.3.5), Tailwind CSS, Leaflet directly, Recharts, REST/Socket.IO and Setu-hosted identity flow. |
| Evaluation | pytest, human-reviewed event references, CSV logs, box caches, forward/empty/reverse controls, ONNX smoke test, SHA-256 release manifest and Vite production build. |

Source — §§2.1.4, 3.4, 5.1 and 5.3.3.

## 10. Most Relevant Snapshots of Project

- `fig_19_prototype_vision_screenshots.png` (report Fig. 15) — (a) RGB head tracking and doorway HUD with boxes, IDs and trails; (b) density research overlay with finite gate and inward arrow. The source footage's burned-in U/D counters belong to the original recording. Use the prototype HUD for BusFlow counts.
- `fig_20_prototype_frontend_screenshots.png` (report Fig. 16) — (a) Passenger stop search and results with ETA placeholders; (b) Passenger tracking with marker and next stop Qamruddin Nagar, ETA **N/A**; (c) Driver count controls with Remove disabled at zero and emergency action; (d) Authority fleet map and position/freshness context. Archived captures show UI behavior. The marker count visible in the Authority composite is a capture annotation, with no capacity or performance inference.
- `fig_13_camera_frame_clean.png` is the large annotated doorway frame. `fig_13_doorway_geometry_overlay.png` adds confirmation and hesitation schematics. Report §5.3.2 describes track 27, frames 420 (first interior observation) and 421 (confirmed boarding).
- Six screenshot-only crops are listed in `visual_assets.json`. Use selected crops for legibility. Source — §5.3.4.

## 11. Flexible 1 — Edge Computer Vision and Doorway State Machine

- Algorithm 1, §5.3.2 — validate source geometry, letterbox and normalize RGB, decode class-0 heads, recover source pixels and apply NMS as needed. Match strong detections first, then weaker boxes to remaining tracks using local greedy IoU, size-bounded distance, width-ratio validation and smoothed velocity. Only confirmed, currently observed tracks count.
- Locked v6 pilot — 416 × 416 model input, confidence 0.20, NMS IoU 0.45. Source 1920 × 1080. Gate spans x=300–1810 and y=309–490 at 0°, interior above. Side margin 5 px and lateral allowance 20 px. CLAHE off and gamma 1.0.
- Algorithm 2 — observe origin A or B, establish finite strip visit or segment intersection with finite centerline, then confirm two observed points on the opposite side. A→B is IN, B→A is OUT. Returning before confirmation cancels the proposal. Neutral observations clear confirmation progress. Re-arm at destination. Predictions and missing observations carry no side confirmation.
- Occupancy update each frame is `max(0, previous count + accepted IN − accepted OUT)`, initialized from the supplied count. Publish accumulated deltas and running count on `bus/door/counts` via MQTT or stdout JSON, with a default one-second interval including zero deltas. No video is in the telemetry.
- Research density option may corroborate using current-box mass ≥0.25 head-equivalents or at least two same-ID supported observations in the last 12 source frames. A bounded one-missing-frame variant was evaluated. Release runs with density disabled. Package uses selected v6 ONNX. Source — §§3.2, 4.2.6, 5.1 and 5.3.2.

## 12. Flexible 2 — GNSS, Delhi OTD and Spatial Kalman ETA

- GNSS path preserves receiver fix time and queues observations independently of camera inference. After disruption, newest eligible fix resumes live state and older fixes are replayed. Authorized central collector decodes `VehiclePositions.pb` and joins a versioned static GTFS catalog. Keep feed-generation time and vehicle fix time distinct. Scope vehicle IDs by source.
- Resolve directed trip pattern and ordered stop occurrences. Use validated supplied shape or approved road-following route polyline. Delhi OTD documentation describes approximate stop times and omits `shapes.txt` from its principal static-file list. A straight line through stops can serve as a schematic display.
- Algorithm 3, §5.3.2 — project fix onto candidate metric edges, score lateral distance, reliable heading and continuity, reject ambiguous or implausible matches, and estimate \([s,v]^\top\) (metres, m/s) with a time-domain KF. State transition \(F=[[1,\Delta t],[0,1]]\) with continuous white acceleration process noise. Use projected progress and optional trusted GNSS speed. Ordered stop tracker distinguishes arrival, dwell, departure, pass and skip. Pilot entry/exit thresholds are 25 m and 40 m with route-progress/confirmation checks.
- Spatial KF models link pace \(p_i=m_i+r_i\) in seconds/metre. Observe \(z_i=\Delta t/\Delta s\) from eligible running windows. Link midpoint spacing \(d\) and correlation length \(\ell\) give \(\phi=\exp(-d/\ell)\), \(r_{i+1}^-=\phi r_i^+\), \(P_{i+1}^-=\phi^2 P_i^++\sigma_\infty^2(1-\phi^2)\). For active-link updates, \(K_i=P_i^-/(P_i^-+R_i)\), \(r_i^+=r_i^-+K_i(z_i-m_i-r_i^-)\), \(P_i^+=(1-K_i)P_i^-\). The initial design correlation length is 800 m. Eligible peers and historical/default references inform \(m_i\), with the target bus excluded from its peer aggregate.
- Forecast for occurrence \(j>k\) from active link \(k\): \(\widehat A_j=t_0+\max(0,s_{k+1}-\hat s(t_0))\hat p_k+\sum_{i=k+1}^{j-1}(\hat d_i+L_i\hat p_i)\), with diagnostic/API ETA \(\max(0,\widehat A_j-t_0)\). The sum excludes target dwell. A bus at stop \(k\) substitutes remaining dwell plus link \(k\) running time in the first term.
- Fallback states — `live`, `degraded_live`, `schedule`, `unavailable`. `at_stop` is a stop service state. Where live evidence expires or the match is unclear, use bounded coast when eligible, then a labelled usable schedule or unavailable. This is an algorithm and replay specification. Source — §§3.1–3.2, 4.2.7, 5.3.2; visual `fig_14_eta_map_matching_flow.png`.

## 13. Flexible 3 — System Design, Contracts and Deployment

- Inspected UI discrepancy — raw 25 rendered as 25% for Passenger and 25/50 for staff. With capacity 50, shared occupancy should be 25 people or 50% in every role. The proposed v2 contract uses integer count, capacity where known, separate source/observation/expiry, and explicit unknown/fresh zero handling. Derive percentage as \(100 \times count/capacity\) with known capacity. With no capacity show count alone.
- Bridge design maps edge MQTT interval counts to authenticated `POST /telemetry/occupancy` with bus/run identity, measurement time and deduplication. Driver uses the HTTP endpoint for its manual adjustment. Camera and manual changes have separate source attribution. The implemented Paho MQTT publisher uses QoS 0 and unretained messages. The specified bridge preserves observation time and distinguishes replay from live state. GNSS uses authenticated `POST /telemetry/gps`. The snapshot design commits revisions before publication and is intended to prevent late REST results from replacing newer Socket.IO state.
- Topology — Pi camera and separate GNSS uplink; central NestJS with PostgreSQL and optional Redis; external authorized OTD and Setu; browser dashboards using REST, Socket.IO and attributed map tiles. The authorized OTD key stays server-side.
- Offline ARM64 release `bus-counter-raspberry-pi.zip` includes calibrated profile, runtime, setup/launch scripts, smoke test, hash-locked dependencies and 11 pinned wheels. Setup checks `SHA256SUMS`, installs via bundled wheels using `--no-index` and `--require-hashes`. USB supported by OpenCV; CSI requires OS Picamera2. Verified archive and host replay. Connected bridge and snapshot behavior are specified acceptance cases.
- Source — §§2.1, 4.1–4.3 and 5.3.3–5.4. Visuals — `fig_12_deployment_diagram.png` and `fig_04_class_diagram.png`.

## 14. Flexible 4 — Experimental Results and Performance

**Automation.** 83/83 passed in **4.67 s** (78 current edge tests + 5 doorway counter tests). Table 8 (TC-01–15) breakdown:

| Case | Coverage | Passed |
| --- | --- | ---: |
| TC-01 | Frame cache and confidence/density alignment | 4 |
| TC-02 | Counting, hesitation, finite rotated gates and re-arm | 10 |
| TC-03 | Dataset label and explicit-background validation | 4 |
| TC-04 | Density evaluation and directional flow | 7 |
| TC-05 | Density losses and training | 15 |
| TC-06 | Ensemble NMS and weighted fusion | 5 |
| TC-07 | One-to-one direction event evaluation | 1 |
| TC-08 | Detection/density fusion modes | 6 |
| TC-09 | Model parsing, ONNX decode and unprojection | 3 |
| TC-10 | Reverse-video source indices and RGB | 2 |
| TC-11 | Review controls and visualization | 2 |
| TC-12 | Spatial density validation | 4 |
| TC-13 | Temporal density validation | 14 |
| TC-14 | Distinct IDs for nearby heads | 1 |
| TC-15 | Doorway counter logic | 5 |

**Parity and controls.** Reference `CameraModule/video5.mp4` is 1920 × 1080, 1,499 decoded frames at ~25.0167 fps, six human-reviewed boarders and zero exits. Narrow gate 2 IN, widened gate with same cached detections 5 IN. Final v6 PyTorch and packaged ONNX Windows both gave **6 IN / 0 OUT** at source frames **344, 362, 421, 539, 646, 709**, zero-start final occupancy 6. The first event is at 13.751 s in both logs; IDs can differ. Fresh reversed video produced 6 OUT. v6 cached forward/empty/reverse gave 6 IN / 0 events / 6 OUT. Early v6 gave 7 IN including a strap false event at frame 366. v7 gave 7 IN including an extra event at frame 725. Source — §5.5/Table 9 and `fig_16_reference_count_timeline.png`.

**Detector benchmarks.** Table 9 values are image-level box metrics. Public split at 640 px contains 216 images/2,827 heads. Official SCUT-HEAD Part B test at 416 px contains 500 images/9,446 heads.

| Set | Model | Precision | Recall | mAP50 | mAP50–95 |
| --- | --- | ---: | ---: | ---: | ---: |
| Public | Original head | 0.708 | 0.623 | 0.677 | 0.243 |
| Public | v2 | 0.756 | 0.668 | 0.732 | 0.286 |
| Public | v4 | 0.7752 | 0.6904 | 0.7549 | 0.2991 |
| Public | v6 | 0.7878 | 0.7064 | 0.7665 | 0.3129 |
| Public | v7 | 0.7572 | 0.6917 | 0.7530 | 0.3034 |
| Part B | v6 | 0.6683 | 0.5417 | 0.5729 | 0.2093 |
| Part B | v7 | 0.8137 | 0.7001 | 0.7874 | 0.3904 |
The 11-image rear subset (26 heads) gave mAP50 0.821 for original head, 0.387 for the older passenger detector. V6 split 1,755/272/216; cleaned v7 3,189/733/716 train/validation/test. Exact copies were eliminated in clean v7. Source-video groups still overlap across train/validation (92), train/test (66), validation/test (30). The main clip supplied training corrections and is a regression case. V7 had higher official Part B performance after adding Part B training images. V6 was selected based on reference crossing performance. Visual — `fig_15_detector_benchmarks.png`.

**Density.** Learned neck epoch 17, Bayesian epoch 3, Bayesian epoch 7, respectively: 9 main-frame count MAE **0.545 / 0.589 / 0.504** and spatial \(L_1\) **3.314 / 2.805 / 2.819**. Four unseen frontal frames gave count MAE **0.998 / 1.136 / 1.104**; five unseen empty frames gave mean mass **0.159 / 0.022 / 0.0124**. Final Bayesian reduced empty response and worsened count MAE versus neck on the small frontal set. The objective and sample mix changed together. Spatial veto lost two valid reversed crossings (4/6 retained). Strict temporal veto corrected early v6's false forward event but retained 5/6 reverse events on early v6; allowing a one-frame gap recovered 6/6. All these empty controls were zero. Optional density remains a research branch. Visual — `fig_17_density_validation_tradeoffs.png`.

**Transfer.** For four independently reviewed boardings on each of two side/frontal clips, head v4 counted 2 each; calibrated COCO person profile counted 4 each. In the five-exit PAMELA-UANDES prefix (frames 0–139), v6 heads and COCO bodies each recovered 0/5. V7 proposed one prefix event, with limited identity ground truth. Reversed footage tests direction and re-arm on the same trajectories. A physical alighting/generalization claim requires independently labelled footage. Source — §5.5/Table 10.

**Windows throughput.** Windows 11/i7-12700H, packaged ONNX Runtime 1.23.2 CPU with three inference threads. Packaged v6 logged **10.71 processing / 9.22 end-to-end FPS**; second packaged run **10.18 / 9.04 FPS**. Fresh PyTorch with temporal density **2.39 processing FPS**. Detection-cache recount **1,702.56 processing FPS** after inference. Processing FPS excludes decode/render/export/playback waits. End-to-end FPS includes full configuration overhead. The report gives no measured mounted Pi FPS. Visual — `fig_18_transfer_and_fps_summary.png`.

**Release and build checks.** 11 pinned wheels, **36/36 SHA-256 manifest files matched**, model **12,141,553 bytes**, v6 model hash prefixes `1f5f4cbbd993` (PyTorch), `d7b698e5c1f3` (ONNX). Windows smoke test passed on a blank 12-frame 1920 × 1080 MJPG clip encoded at 15 fps, with zero occupancy/events. Vite built in **8.31 s** (Vite 6.3.5, Node 24.22.1, npm 11.19.1), producing a **133.91 kB CSS** file and **934.06 kB JS** bundle (**272.62 kB gzip**). Install used `--legacy-peer-deps` for the React peer mismatch; successful build used the resolved checkout path. TC-16 smoke and TC-17 build passed separately. TC-18–23 define ETA replay/fallback, mounted Pi/connected backend, seeded load, duplicate/stale rejection, consistent units and snapshot reconciliation acceptance. Evidence is reported in §§5.1, 5.3.3 and 5.4–5.7.

## 15. Key Highlights and Deliverables

- Head-only v6 doorway counter, calibrated gate profile, reviewed reference events, v7 research checkpoint and density/transfer comparisons. Release package contains v6 ONNX, scripts and hash-verified offline wheelhouse.
- Count-only stdout/MQTT output and replay tooling. Documented GNSS, OTD, occupancy bridge, versioned snapshot, route/stop and dual-Kalman interfaces and architecture.
- Build-verified BusFlow Passenger, Driver and Authority portals. Production assets and archived screenshots. Evaluation evidence includes 83 passing tests, host throughput and crossing parity.
- The acceptance plan in Sections 3.1 and 5.4 calls for mounted and connected checks and stop-arrival evaluation against independent records. Section 6.4 lists synchronized multi-door counting, NPU/TensorRT acceleration, ConvLSTM/graph ETA research, demand forecasting and longitudinal impact assessment as future work. §6.2 discusses possible operational, rider and environmental benefits. The report provides no measured savings or emissions reduction. Sources — §§1.9, 3.3, 5.7 and 6.1–6.4.

## 16. Professional and Technical Learning

- Challenges (§7.1) — mixed head/body labels, bag false positive and missed path near narrow gate; same-sequence overlap after removing exact copies; ARM64 wheel/ABI assembly; React peer mismatch and resolved-path build; inconsistent occupancy units; approximate OTD timings and geometry availability.
- Subjects (§7.2) — Computer Vision and Deep Learning (head boxes, track association and density); Embedded Systems and IoT (USB/CSI, ARM64, GNSS/MQTT); Software Engineering (controlled parity and validation); Computer Networks (resilient links, MQTT/HTTP/Socket.IO); Operating Systems (Linux, Python ABI, camera and threads); DBMS (durable records and optional expiring state); AI and Probability/Estimation (metric matching and Kalman pace).
- COE/ECE sharing (§7.3) — mounting and camera dimensions set calibration bounds; vision provided annotations and event traces; packaging preserved runtime and resolution; transit trip/stop ordering and dwell decisions informed timestamp, next-stop and ETA-source fields; portal integration exposed inconsistent capacity units.

## 17. Individual Roles and Learning Outcomes
Table 15 (§7.5) lead area and responsibilities are transcribed below. Learning takeaways summarize the corresponding work using §§7.1–7.3 and Table 16 (team SO evidence). Table 16 describes team outcomes. Table 14 is a separate peer-rating matrix.

| Member | Table 15 lead area | Table 15 responsibilities and handoff | Role-linked learning takeaway |
| --- | --- | --- | --- |
| Yash Agarwal (102306045) | Edge computer vision and density research | Audit labels and compare models. Hand over the locked checkpoint, gate profile, and event reference. | Annotation design, controlled replay and selecting a release from event evidence. |
| Rohan Nijhawan (102303203) | Raspberry Pi ARM64 packaging and GNSS/MQTT | Maintain the offline release and camera checks. Define the device handoff for fixes and count deltas. | ABI-compatible packaging, camera calibration contracts and timestamped telemetry design. |
| Manthan Jain (102353005) | Backend/ETA architecture and Delhi OTD integration | Coordinate the team and specify feed ingestion, route matching, and ETA states. | GTFS-RT/static integration, metric matching, Kalman pace estimation and ETA provenance. |
| Piyush Raj (102303618) | BusFlow React/Leaflet frontend, testing, and documentation | Maintain the Passenger, Driver and Authority interfaces, verify the build and consolidate test and report evidence. | Role-specific portal design, React/Leaflet build verification and documenting validation evidence. |

## Verified literature entries for slides 6–7 and results notes

- `redmon2016`: J. Redmon, S. Divvala, R. Girshick, and A. Farhadi, “You Only Look Once: Unified, real-time object detection,” in *Proc. IEEE Conf. Comput. Vis. Pattern Recognit. (CVPR)*, Las Vegas, NV, USA, 2016, pp. 779--788. [Online]. Available: https://openaccess.thecvf.com/content_cvpr_2016/html/Redmon_You_Only_Look_CVPR_2016_paper.html
- `yolov8`: G. Jocher, A. Chaurasia, and J. Qiu, *Ultralytics YOLOv8*, ver. 8.0.0, software, 2023. [Online]. Available: https://github.com/ultralytics/ultralytics
- `bytetrack2022`: Y. Zhang, P. Sun, Y. Jiang, D. Yu, F. Weng, Z. Yuan, P. Luo, W. Liu, and X. Wang, “ByteTrack: Multi-object tracking by associating every detection box,” in *Computer Vision -- ECCV 2022*, Tel Aviv, Israel: Springer, LNCS, vol. 13682, 2022, pp. 1--21, doi: 10.1007/978-3-031-20047-2_1.
- `scuthead2018`: D. Peng, Z. Sun, Z. Chen, Z. Cai, L. Xie, and L. Jin, “Detecting heads using feature refine net and cascaded multi-scale architecture,” in *Proc. 24th Int. Conf. Pattern Recognit. (ICPR)*, Beijing, China, 2018, pp. 2528--2533, doi: 10.1109/ICPR.2018.8545068.
- `pmof2026`: S. K. Wermuth, Q. A. Ahmed, K. Neumann, and T. Jungeblut, “PMOF: A dataset and benchmark for passenger monitoring using overhead fisheye cameras,” arXiv:2606.13910 (accepted/to appear in *Proc. IEEE Int. Conf. Adv. Vis. Signal-Based Syst. (AVSS)*, 2026). [Online]. Available: https://arxiv.org/abs/2606.13910
- `csrnet2018`: Y. Li, X. Zhang, and D. Chen, “CSRNet: Dilated convolutional neural networks for understanding the highly congested scenes,” in *Proc. IEEE/CVF Conf. Comput. Vis. Pattern Recognit. (CVPR)*, Salt Lake City, UT, USA, 2018, pp. 1091--1100, doi: 10.1109/CVPR.2018.00120.
- `bayesian2019`: Z. Ma, X. Wei, X. Hong, and Y. Gong, “Bayesian loss for crowd count estimation with point supervision,” in *Proc. IEEE/CVF Int. Conf. Comput. Vis. (ICCV)*, Seoul, South Korea, 2019, pp. 6142--6151, doi: 10.1109/ICCV.2019.00624.
- `dmcount2020`: B. Wang, H. Liu, D. Samaras, and M. Hoai, “Distribution matching for crowd counting,” in *Advances in Neural Information Processing Systems (NeurIPS)*, vol. 33, pp. 1595--1606, 2020. [Online]. Available: https://proceedings.neurips.cc/paper_files/paper/2020/hash/118bd558033a1016fcc82560c65cca5f-Abstract.html
- `peopleflows2022`: W. Liu, M. Salzmann, and P. Fua, “Counting people by estimating people flows,” *IEEE Trans. Pattern Anal. Mach. Intell.*, vol. 44, no. 10, pp. 8151--8166, Oct. 2022, doi: 10.1109/TPAMI.2021.3102690.
- `trackingbycounting2021`: W. Ren, X. Wang, J. Tian, Y. Tang, and A. B. Chan, “Tracking-by-counting: Using network flows on crowd density maps for tracking multiple targets,” *IEEE Trans. Image Process.*, vol. 30, pp. 1439--1452, 2021, doi: 10.1109/TIP.2020.3044219.
- `fdst2019`: Y. Fang, B. Zhan, W. Cai, S. Gao, and B. Hu, “Locality-constrained spatial transformer network for video crowd counting,” in *Proc. 2019 IEEE Int. Conf. Multimedia and Expo (ICME)*, Shanghai, China, 2019, pp. 814--819, doi: 10.1109/ICME.2019.00145.
- `kalman1960`: R. E. Kalman, “A new approach to linear filtering and prediction problems,” *J. Basic Eng.*, vol. 82, no. 1, pp. 35--45, Mar. 1960, doi: 10.1115/1.3662552.
- `newson2009`: P. Newson and J. Krumm, “Hidden Markov map matching through noise and sparseness,” in *Proc. 17th ACM SIGSPATIAL Int. Conf. Advances in Geographic Information Systems*, Seattle, WA, USA, 2009, pp. 336--343, doi: 10.1145/1653771.1653818.
- `cathey2003`: F. W. Cathey and D. J. Dailey, “A prescription for transit arrival/departure prediction using automatic vehicle location data,” *Transp. Res. C, Emerg. Technol.*, vol. 11, nos. 3--4, pp. 241--264, Jun.--Aug. 2003, doi: 10.1016/S0968-090X(03)00023-8.
- `vanajakshi2009`: L. Vanajakshi, S. C. Subramanian, and R. Sivanandan, “Travel time prediction under heterogeneous traffic conditions using global positioning system data from buses,” *IET Intell. Transp. Syst.*, vol. 3, no. 1, pp. 1--9, Mar. 2009, doi: 10.1049/iet-its:20080013.
- `padmanaban2010`: R. P. S. Padmanaban, K. Divakar, L. Vanajakshi, and S. C. Subramanian, “Development of a real-time bus arrival prediction system for Indian traffic conditions,” *IET Intell. Transp. Syst.*, vol. 4, no. 3, pp. 189--200, Sep. 2010, doi: 10.1049/iet-its.2009.0079.
- `kumar2017`: S. V. Kumar, K. C. Dogiparthi, L. Vanajakshi, and S. C. Subramanian, “Integration of exponential smoothing with state space formulation for bus travel time and arrival time prediction,” *Transport*, vol. 32, no. 4, pp. 358--367, Dec. 2017, doi: 10.3846/16484142.2015.1100676.
- `achar2020`: A. Achar, D. Bharathi, B. A. Kumar, and L. Vanajakshi, “Bus arrival time prediction: A spatial Kalman filter approach,” *IEEE Trans. Intell. Transp. Syst.*, vol. 21, no. 3, pp. 1298--1307, Mar. 2020, doi: 10.1109/TITS.2019.2909314.
- `achar2022`: A. Achar, A. Natarajan, R. Regikumar, and B. A. Kumar, “Predicting public transit arrival: A nonlinear approach,” *Transp. Res. C, Emerg. Technol.*, vol. 144, Nov. 2022, Art. no. 103875, doi: 10.1016/j.trc.2022.103875.
- `paliwal2019`: C. Paliwal and P. Biyani, “To each route its own ETA: A generative modeling framework for ETA prediction,” in *Proc. 2019 IEEE Intell. Transp. Syst. Conf. (ITSC)*, Auckland, New Zealand, 2019, pp. 3076--3081, doi: 10.1109/ITSC.2019.8917465.
- `paliwal2022`: C. Paliwal, U. Bhatt, P. Biyani, and K. Rajawat, “Traffic estimation and prediction via online variational Bayesian subspace filtering,” *IEEE Trans. Intell. Transp. Syst.*, vol. 23, no. 5, pp. 4674--4684, May 2022, doi: 10.1109/TITS.2020.3048959.
- `petersen2019`: N. C. Petersen, F. Rodrigues, and F. C. Pereira, “Multi-output bus travel time prediction with convolutional LSTM neural network,” *Expert Syst. Appl.*, vol. 120, pp. 426--435, Apr. 2019, doi: 10.1016/j.eswa.2018.11.028.
- `kam2024`: S.-H. Kam, Y.-W. Chong, N. F. Ibrahim, S.-L. Keoh, S. Phon-Amnuaisuk, and S. K. A. Rahim, “Predicting estimated time of arrival using boosting models,” in *Proc. 2024 Int. Conf. Artificial Intelligence in Information and Communication (ICAIIC)*, Osaka, Japan, 2024, pp. 467--472, doi: 10.1109/ICAIIC60209.2024.10463273.
- `gtfs_schedule`: General Transit Feed Specification, “GTFS Schedule reference,” MobilityData. [Online]. Available: https://gtfs.org/documentation/schedule/reference/ (Accessed: Dec. 2, 2026).
- `gtfs_rt`: General Transit Feed Specification, “GTFS Realtime reference,” MobilityData. [Online]. Available: https://gtfs.org/documentation/realtime/reference/ (Accessed: Dec. 2, 2026).
- `gtfs_rt_bp`: General Transit Feed Specification, “GTFS Realtime best practices,” MobilityData. [Online]. Available: https://gtfs.org/documentation/realtime/realtime-best-practices/ (Accessed: Dec. 2, 2026).
- `otd_docs`: Transport Dept., Government of NCT of Delhi, and IIIT-Delhi, “Documentation,” *Open Transit Data | Delhi*. [Online]. Available: https://otd.delhi.gov.in/documentation/ (Accessed: Dec. 2, 2026).
- `otd_static`: Transport Dept., Government of NCT of Delhi, and IIIT-Delhi, “Static Data,” *Open Transit Data | Delhi*. [Online]. Available: https://otd.delhi.gov.in/data/static/ (Accessed: Dec. 2, 2026).
- `otd_realtime`: Transport Dept., Government of NCT of Delhi, and IIIT-Delhi, “Real Time Data,” *Open Transit Data | Delhi*. [Online]. Available: https://otd.delhi.gov.in/data/realtime/ (Accessed: Dec. 2, 2026).
- `transitclock`: The Transit Clock, “The Transit Clock,” project documentation and source repository. [Online]. Available: https://thetransitclock.github.io/ (Accessed: Dec. 2, 2026).
- `onebusaway`: OneBusAway, “onebusaway-application-modules and vehicle-positions,” GitHub repositories. [Online]. Available: https://github.com/OneBusAway/onebusaway-application-modules and https://github.com/OneBusAway/vehicle-positions (Accessed: Dec. 2, 2026).
- `chartr_stack`: Chartr, “Delhi Transport Stack,” product documentation. [Online]. Available: https://www.chartr.in/products/transport-stack/ (Accessed: Dec. 2, 2026).
- `arthurs2022`: P. Arthurs, L. Gillam, P. Krause, N. Wang, K. Halder, and A. Mouzakitis, “A taxonomy and survey of edge cloud computing for intelligent transportation systems and connected vehicles,” *IEEE Trans. Intell. Transp. Syst.*, vol. 23, no. 7, pp. 6206--6221, Jul. 2022, doi: 10.1109/TITS.2021.3084396.
