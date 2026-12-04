# BusFlow capstone recording guide

## Edited timeline · 4:55

These are timestamps in the final edit. Record the showcase, terminal, doorway and portals as separate takes so setup and replay can finish at their own pace.

| Time | Picture and action | Narration and evidence label |
| --- | --- | --- |
| **00:00–00:10** | Open Slide 1 with `?videoTitle=1`. Hold the clean title card through the cut at `00:10.000`. Keep the project and all four students legible for the full hold. Set the university credit in full in the edit. | **BusFlow** · **Smart Bus Monitoring and Camera-Based Occupancy Intelligence System** · **Thapar Institute of Engineering and Technology, Patiala** · **CPG 2026-50**. |
| **00:10–00:40** | On Slide 8, trace the overhead camera → edge vision → count telemetry path, then reveal Central design and the BusFlow portals. Show the actual Pi, camera and mount if available. Use the approved deployment diagram if the hardware is unavailable. | **Packaged Raspberry Pi 4/5 target**. Head-only YOLOv8n, ByteTrack-style association and a calibrated gate confirm directional events. Label GNSS/Delhi OTD ingestion, NestJS/PostgreSQL/optional Redis, route-constrained Kalman ETA and the MQTT-to-HTTP bridge **Integration design**. Label Passenger, Driver and Authority **Production build verified**. |
| **00:40–01:15** | Open the root and Pi READMEs. Show the ZIP contents, camera and power connections, overhead view, snapshot and TOML gate. Use the approved doorway geometry image as a labeled reference when the mount is unavailable. | Point out USB vs CSI, pose and viewing direction, ARM64/Python requirements, the checksummed offline install and the observed frame dimensions. |
| **01:15–01:35** | Show the live input checklist beside the reference clip. Use Slide 12 or the approved ETA flow diagram for service inputs. | Explain the required camera or matching clip, profile and initial occupancy. Identify the separate API, broker/bridge, authorized GNSS/Delhi OTD and static GTFS inputs for a connected demonstration. |
| **01:35–02:15** | In the terminal show `setup.sh`, `--self-test --snapshot`, the calibrated config and the live command. Show the Windows review command as the replay path. Highlight one recovery step, such as correcting a negotiated camera size. | Distinguish the package smoke test, camera calibration and the actual run. Point out where the event CSV and stdout go. |
| **02:15–03:00** | With a calibrated mounted Pi, show the actual doorway and count output together. Record an empty doorway, one boarding, one alighting and a U-turn that returns before confirmation. Otherwise show the Windows reference replay with its CSV, or the approved tracking inset and count timeline. | Use **Live Pi camera · local edge counts** only when the camera and process are running. Use **Windows reference replay · `CameraModule/video5.mp4`** for the replay or **Archived vision evidence** for stills. |
| **03:00–03:30** | Show Passenger search and tracking, Driver selected-bus occupancy and stop order, then Authority fleet map and freshness in three ten-second cuts. Use approved archived portal insets if the API or role sessions are unavailable. | Label each role. Use **Connected portal demonstration** only for working authenticated sessions. Reserve **Live Pi-to-portal** for an observed update from that Pi through the bridge to the same bus in all three roles. Label stills **Archived BusFlow portal capture**. |
| **03:30–03:45** | Show Ctrl+C or replay completion, the finalized CSV and the final counters. Point to frame-size, broker or API troubleshooting as appropriate to the take. | State whether the run was live, fresh replay or a cached recount. |
| **03:45–04:25** | On Slide 14 show the reference event timeline first, then Windows FPS, the detector test and production build. Use the results below for exact figures. | Keep reference-clip, detector-image and build results scoped to their respective tests. Field and connected acceptance remain pending. |
| **04:25–04:55** | Show Slide 17 crew passes, then use `L` for the Q&A launchpad. Show the camera preview only if ready. Hold on the Q&A slate and its jump buttons. | Credit the four module owners. Close with the replay and field-validation questions below. |

The title and crew passes use these records. Keep the exact spelling and roll numbers in credits and captions.

| Student | Roll No. | Role |
| --- | --- | --- |
| Yash Agarwal | `102306045` | Raspberry Pi hardware, deployment and connectivity. Driver portal. |
| Manthan Jain | `102353005` | ETA and route matching. Database design. |
| Rohan Nijhawan | `102303203` | Person detection and doorway counting. Passenger portal. |
| Piyush Raj | `102303618` | Testing and evaluation. Authority portal. |

Each member reviewed five papers listed in report Table 2. All four share requirements, architecture, integration, and preparation of the report, slides and demonstration equally.

Mentor **Dr. Sumit Kumar Aggarwal** and co-mentor **Dr. Jyoti Maggu**, both Assistant Professor, CSED. Team code `GU9WR5G6`. **UCS794 Capstone Project (BE Fourth Year — COE/ECE)**, **Computer Science and Engineering Department**, **December 2026**. [Showcase project records](src/data/projectData.js)

## Inputs and hardware to show

- For genuine live footage, have a powered Raspberry Pi 4 or 5, Raspberry Pi OS Lite Trixie 64-bit (`aarch64`), standard CPython 3.13, the extracted `bus-counter-raspberry-pi.zip` release, a securely mounted overhead USB or CSI camera, and a successfully calibrated doorway. Frame the whole crossing so heads remain visible on both sides of the finite gate. Capture a fresh wide shot of the mount and a fresh working view. The approved material contains no verified mounted photo or running stream. [Pi runbook](../deploy/raspberry_pi/README.md)
- Film the physical connections with the setup powered down. Trace the Pi power lead to USB-C. Show either the camera cable to a Pi USB port or the CSI ribbon seated squarely in the board's camera connector and in the camera, with both latches secured. Use the ribbon and contact orientation specified for the actual board and camera. Show the network connection only if used. The packaged counter needs the camera input. GNSS is a separate source in the integration design. [Deployment diagram](../showcase-assets/fig_12_deployment_diagram.png)
- For replay, obtain the approved `CameraModule/video5.mp4` separately with the corresponding model and profile. The reference is 1920 × 1080, 1,499 decoded frames at about 25.0167 FPS. Use a known initial onboard count for a live run, or leave the replay at its default of zero. Keep the reference gate at `x=300–1810`, `y=309–490`, `zone_angle=0.0`, `interior_side="above"`. The model input is 416 × 416. [Reference doorway and gate](../showcase-assets/fig_13_doorway_geometry_overlay.png) · [Chapter 5, §5.1](../report/chapters/ch5_impl_results.tex)
- A connected run additionally needs a reachable NestJS-compatible API with REST and Socket.IO, authenticated test sessions for each role, map tiles and a known test bus. A Pi-to-portal take also needs the MQTT broker and a working bridge to `POST /telemetry/occupancy`, carrying the bus identity and measurement time. Position and ETA integration call for timestamped GNSS or authorized Delhi OTD VehiclePositions, static GTFS trips/stops and approved directed route geometry. Record actual ETA state, including `N/A` when unavailable. [Architecture](../showcase-assets/fig_02_system_architecture.png) · [ETA flow](../showcase-assets/fig_14_eta_map_matching_flow.png) · [Frontend run instructions](../BusFlow-frontend/CAPSTONE-PROJECT-main/FRONTEND.md)

## Start, calibrate, run and stop

### Raspberry Pi · in the extracted release

The root [README](../README.md) describes the generated `dist/bus-counter-raspberry-pi.zip`. Copy the approved ZIP to the Pi by USB or `scp`. Show checksum verification and the 12-frame blank-video smoke test (`Smoke test OK`, zero crossings). APT may need a network connection for OS packages. Python dependencies install from the bundled wheelhouse.

```bash
uname -m
python3 --version
sudo apt install python3-venv unzip libgomp1 libstdc++6
unzip bus-counter-raspberry-pi.zip
cd bus-counter-raspberry-pi
bash setup.sh
```

For CSI, install Picamera2 and use the CSI setup variant. `rpicam-hello --list-cameras` is a sensor check when the `rpicam` tools are installed. Use `--source csi:0` in both commands below for the first CSI camera. With USB, try `--source 1` if the camera is the second device.

```bash
sudo apt install --no-install-recommends python3-picamera2
bash setup.sh --csi
```

Request a supported camera mode. In the self-test output, read the actual `frame=WIDTHxHEIGHT`, then open the snapshot in an image viewer with pixel coordinates.

```bash
bash run.sh --source 0 --camera-size 1280 720 --camera-fps 15 \
  --self-test --snapshot output/doorway.jpg
cp configs/raspberry_pi.toml configs/camera.toml
nano configs/camera.toml
```

In the copy, enter the snapshot's `frame_width` and `frame_height`. Set `zone_x1`, `zone_y1`, `zone_x2` and `zone_y2` in source pixels so the strip spans the boarding paths. Set `interior_side` (`above`, `below`, `left` or `right`) and `zone_angle` in degrees. Keep `require_frame_size = true`. If the live run rejects the frame size, repeat the snapshot in the actual mode and update both the dimensions and gate. Recalibrate after moving or cropping the camera.

```bash
bash run.sh --source 0 --camera-size 1280 720 --camera-fps 15 \
  --config configs/camera.toml --events-csv output/first-run.csv
```

Add `--initial-occupancy N` with the observed onboard count if needed. Each launch starts fresh track history and IN/OUT totals. With a zero-start run, the four doorway actions should give zero events, +1 IN, +1 OUT, and zero events, leaving occupancy at zero. Show `entered`, `exited`, `net_delta`, the cumulative counts and `occupancy` in stdout, then compare the crossing rows with the observed actions. End with Ctrl+C and use a fresh CSV path for each take. For a timed acceptance run add `--max-frames 300`, read `end_to_end_fps` and compare it with the negotiated camera rate. If the Pi falls behind, try a supported lower capture rate or tune `inference_threads` and repeat the crossing checks.

By default the Pi is headless and emits JSON to stdout at one-second intervals. If using a local MQTT broker, set `mqtt_host`, `mqtt_port` and `mqtt_topic` in the copy or pass the corresponding `--mqtt-host`, `--mqtt-port` and `--mqtt-topic` arguments. The profile's topic is `bus/door/counts`, with port `1883`. If startup reports an MQTT error and falls back to stdout, check the broker address, port and subscriber before claiming delivery. If capture fails, check the cable, device index or CSI sensor list and rerun self-test. If counts are reversed or missing, check the inward side, gate span and head visibility, then rerun the four actions. [Pi runbook](../deploy/raspberry_pi/README.md)

For a clip with the mounted view, use the calibrated copy. For the transferred original `video5.mp4`, omit `--config` to use the package's reference geometry and expect 6 IN / 0 OUT. Replay ends at EOF. Use the exported overlay for a separate desktop review take.

```bash
bash run.sh --source /path/to/door-test.mp4 --config configs/camera.toml \
  --events-csv output/replay.csv --output-video output/replay.mp4 --no-realtime
```

### Windows · validated reference replay

From the repository root, use the restored desktop Python environment and the approved clip, v6 checkpoint and locked review config. The clean checkout lacks the local replay payloads and the desktop `requirements.txt` referenced by the README. Restore the validated environment and assets before recording, or use the approved stills.

```powershell
.\tools\review_bus.ps1 -ExportVideo
.\tools\review_bus.ps1 -Replay
```

Run the first command for fresh v6 PyTorch inference with an annotated MP4. Run the second separately for a cached recount (`review/investigation/v6_final_bus_detections.jsonl`). The wrapper uses `review/investigation/bus_416.toml`, keeps the counting settings locked and writes timestamped `review/investigation/review_<stamp>_events.csv` files. Space pauses/resumes. At the final-frame hold, `Q` or Escape closes the window. If cached frame numbers or dimensions disagree, restore the matching original clip and cache. Leave `--skip-late-frames` off for accuracy captures. [Windows review launcher](../tools/review_bus.ps1)

To show the packaged ONNX path on Windows, point the desktop CLI at the ONNX model from the extracted release and use its matching checked-in profile. Substitute the actual extraction path in the command. This is Windows CPU replay of the packaged model. It exits at EOF and reports separate processing and end-to-end FPS.

```powershell
python -m bus_counter.cli run --source CameraModule/video5.mp4 --model 'C:\path\to\bus-counter-raspberry-pi\models\head_detector_v6.onnx' --config configs/raspberry_pi.toml --events-csv output/windows-onnx-reference.csv --no-realtime
```

### Three BusFlow roles · browser

From the resolved checkout path, start the build and dev server below. Set `VITE_API_BASE_URL` before launching if the API differs from `http://127.0.0.1:4000`. The `--legacy-peer-deps` option handles the React 18 / `react-leaflet` peer conflict. Stop Vite with Ctrl+C.

```powershell
Set-Location BusFlow-frontend/CAPSTONE-PROJECT-main
npm install --legacy-peer-deps
npm run build
npm run dev -- --host 127.0.0.1 --port 5173 --strictPort
```

Open `http://localhost:5173/` and use authorized test accounts in three separate browser sessions. The frontend run instructions list local seed accounts for a compatible seeded backend. Use `/passenger`, select a bus to open `/passenger/track/:busId`, open `/driver` for the same selected bus, and show `/authority` for the fleet view. If testing delivery, verify the same bus and new count in all three after one observed crossing. If sign-in, tiles, requests or `bus:update` fail, check the API address, role, data and connection. Show the production build and use the archived insets if the service cannot be demonstrated. The current frontend compiled all three portals. The archived screenshots document prior UI states. [Frontend run instructions](../BusFlow-frontend/CAPSTONE-PROJECT-main/FRONTEND.md) · [Chapter 5, §§5.3.3–5.3.4](../report/chapters/ch5_impl_results.tex)

Use [archived vision tracking](../showcase-assets/panel_vision_tracking.png), [Passenger search](../showcase-assets/panel_passenger_search.png), [Passenger tracking](../showcase-assets/panel_passenger_tracking.png), [Driver dashboard](../showcase-assets/panel_driver_dashboard.png) and [Authority map](../showcase-assets/panel_authority_map.png) for the fallback cuts. The archived Passenger tracking screen shows **Qamruddin Nagar** as next stop and **N/A** for ETA. The source camera's burned-in IN/OUT totals and the prototype HUD have separate counters.

## Results and Q&A cues

| Show | State on camera |
| --- | --- |
| [Reference count timeline](../showcase-assets/fig_16_reference_count_timeline.png) | The manually reviewed reference has **6 IN / 0 OUT**. Final v6 PyTorch and packaged v6 ONNX on Windows agree at frames **344, 362, 421, 539, 646, 709**. Both end at occupancy **6** from zero. The cache controls gave 6 IN forward, zero empty events and 6 OUT in reverse. Fresh reverse inference also returned 6 OUT on the reversed clip. |
| [Detector benchmarks](../showcase-assets/fig_15_detector_benchmarks.png) | Public v6 image benchmark at 640 px, 216 images and 2,827 heads had **0.7665 mAP50** and **0.3129 mAP50–95**. The selected model earned its release on the reference crossing evidence. Related source-video groups and training corrections from the reference clip limit transfer claims. |
| [Transfer and throughput](../showcase-assets/fig_18_transfer_and_fps_summary.png) | Windows packaged ONNX replay on the Intel Core i7-12700H measured **10.71 processing FPS / 9.22 end-to-end FPS**. Processing FPS excludes decode, render, export and playback waits. The published ETA results alongside those measurements are literature context. The project ETA remains an estimator specification with no measured project ETA error. |
| [Release and build verification](../report/chapters/ch5_impl_results.tex) | The release manifest had **36 files** with matching hashes, **11 ARM64 wheels** and a **12,141,553-byte** ONNX model. Chapter 5 reports **83 passed in 4.67 s**, a separate successful Windows package smoke test, and the three-role Vite 6.3.5 build in **8.31 s**, with **272.62 kB gzip JS**. |

For Q&A, explain what remains to measure. Physical acceptance requires independent mounted boarding and alighting, U-turn, lighting and crowd checks, and Pi throughput. Reversing the reference clip checks direction on the same trajectories. In the separately labeled PAMELA-UANDES alighting prefix, v6 heads and COCO bodies each recovered **0/5** exits. Connected acceptance still needs authenticated inputs, duplicate/stale telemetry checks, consistent occupancy units and snapshot reconciliation across roles. ETA accuracy needs predictions frozen before independently observed stop arrivals. [Chapter 5, §§5.4–5.7](../report/chapters/ch5_impl_results.tex)

## Record the showcase and finish the edit

From the repo root, start the showcase in its own terminal. Use a 1920 × 1080 capture area and set the edit to 60 FPS. The `5175` port belongs to the showcase. The role app uses `5173`.

```powershell
Set-Location capstone-showcase
npm ci
npm run dev
```

### Native recording with sound

1. Start recording with a native screen recorder and load `http://localhost:5175/?videoTitle=1` with no slide hash. Enable browser or system sound for the Web Audio effects and the mic for narration. Focus the page, keep the showcase unmuted (`M` toggles), and tap `A` during the title hold to unlock the audio and enable Auto-Play. Check a short take for the visible cue and audible effect. For example, click the Slide 1 bus for the hop and honk, or capture Slide 17's dimming sweep with `L`.
2. `?videoTitle=1` skips the opening fake-out and starts the ten-second timer immediately. Right Arrow is ignored during the hold. With `A` on, the showcase advances when the timer expires. Without Auto-Play, the clean card stays until you advance it. Check the edit from the first clean title frame and cut at exactly 10.0 seconds (600 frames at 60 FPS). If a real-time take starts the transition early in the recording, take a clean hold with Auto-Play off and capture the transition separately.
3. `A` toggles timed Auto-Play. Right Arrow normally turns it off and follows the current slide's presentation beats, including opening or returning a board before the next slide. Left Arrow returns a focused board or goes to the previous slide. Wait for a departure animation to finish before the next manual cue. For isolated takes, open `http://localhost:5175/#slide=11` or change the number to 8, 12, 14 or 17. Record terminal and physical inserts separately and align them to the cut list.

### Deterministic PNG export

`?capture=1` fixes the simulation step at 1/60 s. The exporter adds `manualCapture=1&videoTitle=1`, waits for bundled fonts and images, enables Auto-Play and advances the scene once per PNG. Manual export uses the offline Q&A slate. Record any live feed separately with the native workflow.

With Vite running, open a second terminal in `capstone-showcase`. Choose a new output directory. Use `--channel chrome` if Chrome is already installed, or install Chromium with Playwright and omit the channel option.

```powershell
python -m pip install playwright
python scripts/capture_showcase.py --output frames --channel chrome
```

The title occupies frames 1–600. `manifest.json` records the 60 FPS rate and each slide's first frame. The full run stops after Q&A has settled and held for two seconds. Use `--frames 601` to rehearse just the title and first transition.

```powershell
ffmpeg -framerate 60 -start_number 1 -i 'frames/frame-%06d.png' -c:v libx264 -pix_fmt yuv420p 'busflow-showcase.mp4'
```

PNG frames carry no audio. Record browser sound and the mic separately at the same visual cues, then align them in the editor. FFmpeg is absent from PATH on this recording workstation. The command is for an encoding machine with FFmpeg available.

### Slide 17 live preview and Q&A

Open `#slide=17` and press `L` to open the launchpad. Use `L`, Escape or **Close (L)** to return to the passes. With Auto-Play enabled, Slide 17 can open the launchpad on its own. The jump buttons go to Architecture (8), Doorway replay (11), ETA (12), Results (14) and Route map (2).

- Use `?liveFeedUrl=...#slide=17` for a browser-reachable HTTP(S) image or MJPEG URL. Percent-encode the parameter value if it contains its own query string. A still image is a preview. Verify a moving feed against the actual doorway before labeling the shot live.
- For a camera viewer page, use `?liveFeedUrl=...&liveFeedMode=embed#slide=17`. The sandboxed viewer must call `parent.postMessage('busflow:camera-ready', '*')` once its stream is actually playing. A page load alone leaves the preview pending. After five seconds without readiness, or if the preview fails, the launchpad shows **Camera preview unavailable**. Record the fallback insets and ordinary Q&A slate in that case. [Launchpad runtime](src/slides/slide17_launchpad.js)
- No verified public demo video URL is available. Leave the default **Scan for repo paths** QR for this cut. With a verified audience-accessible demo URL, set `?demoVideoUrl=...` (or `&demoVideoUrl=...` with a feed URL) before `#slide=17` and scan the resulting QR during rehearsal.
