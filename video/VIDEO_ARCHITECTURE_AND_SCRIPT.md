# BusFlow video architecture and script

**CPG 2026-50 · Thapar Institute of Engineering and Technology, Patiala · 8:17**

## Picture, sound and timing

- Master at **1920 × 1080, 24 fps constant frame rate**, with **11,928 frames**. Coordinates use a top-left origin. Motion or demo occupies **x 0–1151**. The presenter occupies **x 1152–1919**. Both run from **y 0–1079** throughout.
- Place graphic text at least 48 px inside the left panel. Use a dark charcoal base, off-white labels, teal for current observations and amber for delayed or uncertain observations. Pair color with labels or line styles. Start with 64 px for titles, 36 px for key labels and 28 px for secondary labels. Check the full frame at half-size.
- Build the left panel from frame-indexed compositions. Draw the route stroke, move markers along it and expand details around the active subject while the underlying diagram stays recognizable. Use fixed paths and a fixed seed for traffic particles. Quantize cue changes to the manifest. Use the first 8–12 frames of each beat for an entrance, ease within the beat and leave key evidence readable through its final frame. Use hard cuts at section boundaries to preserve scene lengths.
- Use consent-cleared hardware and doorway footage, approved report stills or the illustrated reenactments identified below. Keep the source label visible on reenactments and replays. Preserve map attribution.
- Film presenters vertically or capture a wide shot with enough height to crop to **768 × 1080**. Lock exposure, focus and white balance. Match eye line, framing and light across all four speakers. Keep hands within the right panel. Look inward when referencing the left and return to the lens for the takeaway.
- Put a short lower third in the right panel upon each speaker entrance. The scene-level speaker is the first presenter. Each beat gives the on-camera identity by **Name | roll number | beat topic**. Use the verified role below under the name if space permits. Presenter cuts occur exactly on beat boundaries.
- Record presenter audio at **48 kHz** with a consistent mic distance. Capture a slate clap and hold two seconds either side of each take for editing. Keep dialogue up front and duck music below speech. The left demo insert is silent. The presenter mic runs through the full 105-second slot.

## Scene and frame schedule

End times and frame bounds are exclusive. The opening slate runs for 12 seconds.

| Scene | Title | Master time | Frame interval | Duration |
| --- | --- | --- | --- | ---: |
| `scene_01` | Project & Team Details | 0:00–0:12 | [0, 288) | 12 s |
| `scene_02` | Problem Definition | 0:12–1:27 | [288, 2088) | 75 s |
| `scene_03` | Challenges | 1:27–2:27 | [2088, 3528) | 60 s |
| `scene_04` | Proposed Solution | 2:27–4:12 | [3528, 6048) | 105 s |
| `scene_05` | Workflow Diagram | 4:12–4:52 | [6048, 7008) | 40 s |
| `scene_06` | Live Demo | 4:52–6:37 | [7008, 9528) | 105 s |
| `scene_07` | Results & Outcomes | 6:37–7:37 | [9528, 10968) | 60 s |
| `scene_08` | Conclusion | 7:37–8:17 | [10968, 11928) | 40 s |

## Presenter allocation

Only the quoted lines count as speech. Hyphenated compounds count as one word. Each letter in spelled initials counts separately, including ABI, ETA, GNSS, GPS, GTFS and HUD. Say ONNX like “onyx,” Vite like “veet,” and JSON like “Jason.” WPM divides each beat’s spoken word count by its scheduled duration.

| Presenter | Roll number | Verified project role | On-camera time | Spoken words |
| --- | --- | --- | ---: | ---: |
| Manthan Jain | 102353005 | Backend/ETA architecture and Delhi OTD integration | 124 s | 292 |
| Yash Agarwal | 102306045 | Edge computer vision and density research | 124 s | 291 |
| Rohan Nijhawan | 102303203 | Raspberry Pi ARM64 packaging and GNSS/MQTT | 124 s | 290 |
| Piyush Raj | 102303618 | BusFlow React/Leaflet frontend, testing, and documentation | 125 s | 297 |
| **Total** | | | **497 s** | **1170** |

## Storyboard and teleprompter

Read the quoted lines. The left panel supplies the named reference for each cue. Right-panel directions apply to the person named for that beat.

### `scene_01` · Project & Team Details · 0:00–0:12

Hold the full report title and **BusFlow** on the left throughout. In report cover order show **Yash Agarwal · 102306045**, **Manthan Jain · 102353005**, **Rohan Nijhawan · 102303203**, and **Piyush Raj · 102303618**. Show **CPG 2026-50**, **Computer Science and Engineering Department (CSED)**, and **Thapar Institute of Engineering and Technology, Patiala**. Reserve two labeled **Mentor photo** slots for **Dr. Sumit Kumar Aggarwal** and **Dr. Jyoti Maggu** (co-mentor). Use team-supplied portraits when available and labeled neutral tiles while editing. [Title and credits](../ppt/assets/fact_sheet.md) · [TIET mark](../report/tiet_logo.png)

#### 0:00–0:12 · Credits · Manthan Jain · 28 words · 140.0 WPM

**Left panel.** Hold the full title, BusFlow, cover-order roster, roll numbers, group, CSED and institute for the full 12 seconds. Bring up a fine route trace behind the text and hold two labeled mentor photo slots beside the TIET mark.

**Right panel.** Start on lens. Brief glance left when naming the project, then return to lens.

> We are BusFlow, group C P G twenty twenty-six fifty. On the left is our capstone, the Smart Bus Monitoring and Camera-Based Occupancy Intelligence System from Thapar Institute.

### `scene_02` · Problem Definition · 0:12–1:27

Label the route and traffic animation as illustrative. A fixed route and marker paths make the headway story repeatable. [Report Chapter 1](../report/chapters/ch1_intro.tex)

#### 0:12–0:37 · At the stop · Manthan Jain · 60 words · 144.0 WPM

**Left panel.** Open on an illustrated Indian bus stop. A rider checks a timetable, watches a bus marker take a fork and sees a crowded bus silhouette. Highlight the rider’s stop ring.

**Right panel.** Ask the opening questions directly to lens. Cue the route fork with a quick inward glance.

> You reach your bus stop just as two buses turn the corner. Is either one yours? And if the right bus is already packed, do you board or wait? On the left, the timetable gives you a planned time and the map gives you a moving dot. You still need an arrival for your stop and an idea of crowding.

#### 0:37–1:02 · Headway bunching · Manthan Jain · 59 words · 141.6 WPM

**Left panel.** Animate two departures with equal spacing, then lengthen the first bus’s stop dwell as the following bus closes the gap. Freeze with a bracket showing compressed headway. Label the route as illustrative.

**Right panel.** Track the second bus with your eyes for one phrase. Let the closing headway register before moving on.

> Watch the two buses on the left. Mixed traffic stretches the time between stops, and a busy stop holds the first bus while the next one catches up. The gap between buses is the headway. When they bunch, the next gap can grow. For riders making a connection, that uncertainty changes when they leave and whether they can board.

#### 1:02–1:27 · Three decisions · Manthan Jain · 58 words · 139.2 WPM

**Left panel.** Let a single route marker branch into Passenger, Driver and Authority cards. Reveal stop arrival and crowding, count correction, and fleet spacing and update age on the three cards.

**Right panel.** Use three small beats in delivery. Return to lens to land the final sentence.

> On the left are the three roles. Daily urban commuters in India need a stop specific arrival and a recent onboard count. Drivers need a count they can check when a rush hides individual crossings. Transit authorities need to see whether two buses are closing up and how recently each position was observed. BusFlow brings those decisions together.

### `scene_03` · Challenges · 1:27–2:27

Label the illustrated field scenarios and identify frame 250 as a reviewed project example. Use a consent-cleared crop or redraw the annotated scene. [Annotation audit image](../review/investigation/v6_label_correction_review.jpg) · [Report Chapter 6](../report/chapters/ch6_concl.tex) · [Report Chapter 7](../report/chapters/ch7_metrics.tex)

#### 1:27–1:42 · Doorway conditions · Yash Agarwal · 35 words · 140.0 WPM

**Left panel.** Use an illustrated or consented overhead doorway. Cycle a dupatta and headscarf, an adult carrying a toddler, a backpack and shoulder bag, a sunlit threshold, dim evening lighting and a sudden boarding surge.

**Right panel.** Use an even pace through the examples. Briefly look toward the gate graphic.

> On the left, a boarding surge brings dupattas, headscarves, backpacks and shoulder bags into the same doorway. Someone is carrying a toddler. Harsh sunlight washes out the threshold, and dim evening light hides head outlines.

#### 1:42–1:57 · Frame 250 and split audit · Yash Agarwal · 35 words · 140.0 WPM

**Left panel.** Magnify the frame-250 bag-as-head annotation and reveal the corrected covered-head position and bag hard negative. Then connect shared source-video groups across train and test.

**Right panel.** Pause slightly after the frame number. Follow the corrected box with your eyes.

> Here is frame two hundred fifty. The annotation confused a bag with a head in a red dupatta. We corrected the label and kept the bag as a negative. Source videos appeared across dataset splits.

#### 1:57–2:12 · GNSS, 4G and ARM64 · Yash Agarwal · 36 words · 144.0 WPM

**Left panel.** Show a fix jumping between parallel streets between tall buildings, interrupted 4G arrivals, and ARM64, aarch64, CPython 3.13 and cp313 ABI chips locking together.

**Right panel.** Link the map and the package with a quick glance inward. Stress the chip architecture.

> Watch the dot jump. Reflected satellite signals cause urban canyon GPS jitter, and intermittent four G delays reports. Our offline wheels had to match the Pi’s sixty-four bit architecture and Python ABI.

#### 2:12–2:27 · Units and Delhi OTD · Yash Agarwal · 35 words · 140.0 WPM

**Left panel.** Show inspected UI literals 25% and 25/50, then label 25 people at capacity 50 as 50%. Pair approximate OTD stop times with a missing shapes.txt icon labeled principal static-file list.

**Right panel.** Point inward only during the unit comparison. Say the two values distinctly.

> On the left, occupancy appeared as twenty-five percent for riders and twenty-five out of fifty for staff. Delhi’s O T D documents approximate stop times and omits the shape file from its static file list.

### `scene_04` · Proposed Solution · 2:27–4:12

Use solid arrows for the implemented counter and demonstrated client actions. Use dashed arrows for the specified GNSS/Delhi ingestion, count bridge, shared snapshot and ETA path where connected acceptance remains future work. Keep vehicle fix time separate from feed-generation time. Animate the ETA sum as remaining active-link running time, then intermediate running time and dwell, then target arrival. [Architecture](../report/figures/fig_02_system_architecture.png) · [Doorway geometry](../report/figures/fig_13_doorway_geometry_overlay.png) · [ETA flow](../report/figures/fig_14_eta_map_matching_flow.png)

#### 2:27–2:52 · Layer 1 · Doorway counter · Yash Agarwal · 60 words · 144.0 WPM

**Left panel.** Reveal four layers in place, then zoom within the left pane to a calibrated gate with exterior, strip and interior. Animate strongest boxes, matching weaker boxes, two destination observations, IN and OUT arrows, and a U-turn that cancels.

**Right panel.** Sweep the four layers with your eyes, then hold on the gate during the confirmation line.

> On the left are the four layers: doorway vision, position acquisition, central processing and the portals. The overhead camera feeds a head only YOLO version eight nano model exported to ONNX. ByteTrack style association links head boxes. A finite doorway state machine requires evidence of strip traversal and two observations on the destination side before counting a boarding or exit.

#### 2:52–3:17 · Layer 2 · Hardware and inputs · Rohan Nijhawan · 60 words · 144.0 WPM

**Left panel.** Build the Pi 4/5 rig with 5 V power and network, overhead CSI/USB camera and a USB/UART GNSS receiver. Split count-only MQTT (IN, OUT, occupancy) from gpsd UTC fixes and authorized Delhi OTD GTFS-Realtime plus static catalog. Label the upstream paths separately.

**Right panel.** Glance left at each physical connector. Gesture inward when the streams split.

> On the left, the Pi takes five volt power, network and a C S I or U S B camera. GNSS uses U A R T or U S B through GPS D. The Pi publishes counts and deltas over M Q T T. Authorized Delhi GTFS Realtime supplies a position stream.

#### 3:17–3:36 · Layer 3 · Match and filter · Manthan Jain · 44 words · 138.9 WPM

**Left panel.** Converge onboard GNSS and authorized Delhi vehicle positions into normalized, source-scoped fixes. Show NestJS with PostgreSQL and optional Redis. Project candidate segments in metric space, then resolve direction, continuity, route progress and speed through the time-domain filter.

**Right panel.** Say the stack names while their labels appear. Look back to lens for the time filter.

> In the center of the left panel, the Nest J S design uses PostgreSQL for durable records and optional Redis for recent state. Metric map matching scores candidates along the directed route. A time domain Kalman filter updates progress and speed as fixes arrive.

#### 3:36–3:54 · Layer 3 · Dwell and ETA · Manthan Jain · 43 words · 143.3 WPM

**Left panel.** Draw remaining route metres × pace plus intermediate dwell. Show live, degraded live, schedule and unavailable. Connect the proposed MQTT-to-HTTP bridge to the versioned snapshot and show separate time stamps for position, ETA and occupancy.

**Right panel.** Beat lightly on running pace, dwell and timestamps. Leave the fallback chips visible through the cut.

> The spatial Kalman filter on the left estimates running pace across links. Add the remaining running time and expected intermediate dwell to forecast a stop arrival. The snapshot keeps independent timestamps for position, ETA and count, and labels the forecast’s source.

#### 3:54–4:12 · Layer 4 · Role portals · Piyush Raj · 41 words · 136.7 WPM

**Left panel.** Reveal React 18 and Leaflet views fed from REST and Socket.IO. Show Passenger search and tracking, Driver count correction and emergency controls, and Authority fleet freshness. Use actual portal crops or redraw simplified cards with the displayed UI labels.

**Right panel.** Introduce each portal on its reveal. Land on Authority with eyes back to camera.

> On the left, React eighteen and Leaflet give each role its own view. Passengers search stops and track a bus. Drivers can reconcile the count and raise an alert. Authority staff see fleet positions with their update age and route context.

### `scene_05` · Workflow Diagram · 4:12–4:52

Keep all layers on screen while signals travel, then zoom in on verification and recovery within the left panel. Reveal the smoke result after the install step. [Workflow diagram](../report/figures/fig_11_procedural_workflow.png) · [Pi setup and run](../deploy/raspberry_pi/README.md)

#### 4:12–4:22 · Verify and install · Rohan Nijhawan · 23 words · 138.0 WPM

**Left panel.** Begin the animated end-to-end diagram at the ZIP. Show aarch64, Python 3.13, SHA-256 and offline wheel install before Smoke test OK. Keep downstream nodes visible and dimmed.

**Right panel.** Look inward on the checklist, then face the lens at the smoke result.

> Follow the workflow from the left. On ARM sixty-four, setup checks the package hashes, installs from bundled wheels and runs the smoke test.

#### 4:22–4:32 · Launch and check · Rohan Nijhawan · 23 words · 138.0 WPM

**Left panel.** Animate camera snapshot into calibrated gate, then light camera self-test and gpsd health nodes. Highlight actual capture size, orientation, timed fix and count JSON.

**Right panel.** Tap the air lightly on camera check and fix. Keep shoulders square.

> Check camera mode and the doorway snapshot first. A GNSS check confirms a timed fix. The counter starts emitting JSON.

#### 4:32–4:42 · Publish and join · Rohan Nijhawan · 24 words · 144.0 WPM

**Left panel.** Move a count packet and a GNSS fix along parallel paths, join at the bus/run snapshot, then flash REST and Socket.IO arrows across the three portals. Render the bridge and ETA design edges dashed.

**Right panel.** Follow the two packet paths with a brief glance left. Return to lens at the join.

> The diagram follows camera counts and position updates into the proposed shared snapshot. REST and Socket I O carry bus data to the portals.

#### 4:42–4:52 · Stop and replay · Rohan Nijhawan · 23 words · 138.0 WPM

**Left panel.** Show Ctrl+C, then a decision strip for camera mode/gate, GNSS fix age, broker/stdout and reference replay. End with JSON and event CSV tiles as the handoff to the demo.

**Right panel.** End on lens. Leave a small breath on the cut to demo.

> Stop with Control C. Check capture geometry or connectivity, then replay the calibrated reference clip and inspect the event log and count totals.

### `scene_06` · Live Demo · 4:52–6:37

The left panel is an unfinished replacement slot for all **2,520 frames**. Use one flat editor slate labeled **Live demo insert pending** through the motion export. The four left-panel notes below are capture directions. Record the right camera and spoken cues as scripted. [Live Demo Guide](LIVE_DEMO_GUIDE.md)

#### 4:52–5:22 · Pi and doorway counter · Rohan Nijhawan · 69 words · 138.0 WPM

**Left panel.** Drop-in footage. Rig first, then gpsd or terminal, then the calibrated doorway HUD and a confirmed crossing. Caption the actual source and distinguish a live camera run from reference replay.

**Right panel.** Look toward the rig, return to lens for the GNSS line, then glance left at the gate and count.

> On the left you can see the Raspberry Pi, its overhead camera and the separate GNSS receiver. The camera looks down at the door and the receiver supplies a timed position fix. Watch the gate and head boxes in the review window. Once a crossing is confirmed, the HUD updates. The terminal shows the interval and running counts that the edge process can publish.

#### 5:22–5:47 · Passenger stop search and tracking · Piyush Raj · 60 words · 144.0 WPM

**Left panel.** Drop-in footage. Select both stop suggestions, run the search, open the bus card and hold the map, Next Stop, ETA and Occupancy fields.

**Right panel.** Glance inward at both field selections. Stay on lens while the tracking view settles.

> On the left, I select a source stop and a destination from the suggestions, then run the search. Opening a bus card takes us to its tracking map. Below the marker are the next stop, ETA and occupancy fields. When an arrival estimate is unavailable, it can show N A. That makes the availability of the estimate visible.

#### 5:47–6:12 · Driver count correction and emergency · Piyush Raj · 60 words · 144.0 WPM

**Left panel.** Drop-in footage. Select a demo bus, record Add and Remove, then show Emergency Alert and its sandbox result or visible control with a walkthrough label.

**Right panel.** Glance inward at Add and Remove. Let the toast or the walkthrough label settle before cutting.

> On the left, the Driver selects a bus and opens Passenger Count. Add records one boarding and Remove records one alighting. The dashboard uses those controls for a manual correction. Below them, Emergency Alert can open a dialler and submit an alert for the bus. For this demonstration, the alert is confined to a test setup with outbound calling disabled.

#### 6:12–6:37 · Authority fleet map and freshness · Piyush Raj · 60 words · 144.0 WPM

**Left panel.** Drop-in footage. Click Live Map, choose a Fleet route, open a bus marker and show the OTD updated line and stale position treatment. Show Alerts for the sandbox entry only if the test action returned successfully.

**Right panel.** Point inward when the marker popup appears. Return to lens for the freshness takeaway.

> On the left, the Authority view opens the fleet map. I filter by route, then select a marker to show the bus and its last position update. The map labels the position source as O T D and flags stale observations. Notice the option to hide last known positions. A connected dashboard can contain an older fix for a bus.

### `scene_07` · Results & Outcomes · 6:37–7:37

Check the forward logs at source frames 344, 362, 421, 539, 646 and 709. Use **6/6 IN · PyTorch and ONNX** for paired inference and **6/6 OUT · both saved detection streams, reversed** for cached parity. Fresh reverse inference was a separate direction control on the same clip. The FPS figures belong to the Windows host. The ETA comparison is structural across published studies with different routes, targets and forecast horizons. Privacy comes from keeping raw frames local and sending small count messages. The bandwidth benefit is qualitative. [Evaluation](../report/chapters/ch5_impl_results.tex) · [PyTorch cache control](../review/investigation/v6_reverse_check.json) · [ONNX cache control](../scratch/pi_release_host_controls.json) · [Benchmarks and build figures](../ppt/assets/fact_sheet.md)

#### 6:37–6:50 · Automated tests and crossing parity · Yash Agarwal · 30 words · 138.5 WPM

**Left panel.** Reveal 83/83 and 4.67 s, then show aligned PyTorch and ONNX forward event ticks. Add a distinct reversed control strip showing cached parity on both backends. Label same reference trajectories.

**Right panel.** Keep your emphasis on both runtimes and the direction of the reverse control.

> On the left, eighty-three tests passed. PyTorch and ONNX agreed on all six forward boardings. With their saved detections reversed, both counted all six exits on the same reference trajectories.

#### 6:50–7:05 · Detector benchmarks · Yash Agarwal · 35 words · 140.0 WPM

**Left panel.** Use separate zero-based groups for Public 640 px v6 precision 0.7878, recall 0.7064 and mAP50 0.7665, and SCUT-HEAD Part B 416 px v6 0.5729 vs v7 0.7874 mAP50. Hold all digits for the full beat.

**Right panel.** Read the dataset names and let the on-screen numeric labels carry the decimals.

> On the left are precision, recall and mean average precision for v six on the public split. V seven scored higher on S C U T Head Part B. Reference crossing evidence guided release selection.

#### 7:05–7:16 · ETA evidence and count telemetry · Yash Agarwal · 25 words · 136.4 WPM

**Left panel.** Show literature comparison anchors Chennai spatial Kalman field evaluation and Delhi Route 1 masked CNN study. Label structural comparison and show compact counts versus continuous video uplink, with no savings figure.

**Right panel.** Gesture at the studies and then let the packet graphic carry the final clause.

> Here, the Chennai and Delhi studies frame our structural ETA comparison. Onboard counting keeps images local and reduces uplink demand versus video streaming.

#### 7:16–7:27 · Host FPS and release verification · Rohan Nijhawan · 25 words · 136.4 WPM

**Left panel.** Label Windows i7-12700H ONNX Runtime CPU with 10.71 processing FPS and 9.22 end-to-end FPS. Add 36/36 SHA-256 ARM64 bundle check. Keep the host label attached to both figures.

**Right panel.** Emphasize Windows and end to end. Avoid rushing the two decimals.

> On Windows, ONNX processed ten point seven one frames per second and delivered nine point two two end to end. All thirty-six bundle hashes matched.

#### 7:27–7:37 · Frontend production build · Piyush Raj · 23 words · 138.0 WPM

**Left panel.** Show Vite build 8.31 s and JS 272.62 kB gzip, then light the three portal icons. Label frontend build verification.

**Right panel.** Glance at the build badge and end on lens.

> Vite built all three portals in eight point three one seconds. On the left is the gzip size for the production JavaScript bundle.

### `scene_08` · Conclusion · 7:37–8:17

Keep the extensions under **Future work**. Display **ConvLSTM**, **GNN**, **demand forecasting and dispatch**, and **corridor emissions measurement**. Credit the three named faculty members and CSED, TIET, Patiala. [Future work](../report/chapters/ch6_concl.tex) · [Acknowledgements](../report/chapters/frontmatter_content.tex)

#### 7:37–7:55 · Takeaways and onboard research · Rohan Nijhawan · 43 words · 143.3 WPM

**Left panel.** Rejoin doorway count, timed fix and stop prediction into one conceptual bus snapshot. Move to synchronized multi-door fusion, hardware NPU and TensorRT acceleration cards with a Future work label.

**Right panel.** Hold eye contact for the takeaways. Glance in as both future hardware cards appear.

> On the left is the prototype we can build on: a doorway count, timed position and stop forecast with a visible source. The next hardware steps are synchronized multi door fusion and benchmarking Tensor R T and dedicated neural accelerators under power limits.

#### 7:55–8:17 · Research and acknowledgements · Piyush Raj · 53 words · 144.5 WPM

**Left panel.** Reveal ConvLSTM and graph neural network ETA, demand-informed dispatch and corridor emissions impact assessment. Transition to a credit slate with both mentors, Dr. Neeraj Kumar and CSED TIET, Patiala. Hold through the final picture.

**Right panel.** Use an even pace on the research list. Look at the lens for each acknowledgement and hold through the last frame.

> Future work on the left includes convolutional recurrent and graph neural networks for ETA, demand forecasts for dispatch, and measuring emissions across transit corridors on field runs. We thank Doctor Sumit Kumar Aggarwal, Doctor Jyoti Maggu, Doctor Neeraj Kumar, and the Computer Science and Engineering Department at Thapar Institute in Patiala.

## Hardware, setup and wrap checklist

- [ ] Lay out the Raspberry Pi 4 or 5, model-appropriate regulated 5 V supply, mounted overhead CSI or USB camera, UART or USB GNSS receiver with antenna, and Ethernet or Wi-Fi/4G uplink. Use a stable mount and check that the camera sees both sides of the threshold. Show the camera and GNSS receiver as separate inputs.
- [ ] Boot Raspberry Pi OS Lite Trixie 64-bit. Confirm `uname -m` gives `aarch64` and `python3 --version` gives 3.13.x. Copy and extract `dist/bus-counter-raspberry-pi.zip` on the Pi, then run `bash setup.sh`. Install OS prerequisites first if needed. Use `bash setup.sh --csi` after installing OS Picamera2 for a CSI rig. Verify the hashes and `Smoke test OK`. [Pi deployment README](../deploy/raspberry_pi/README.md)
- [ ] Run camera self-test with `--snapshot`, match the configuration to the captured dimensions and calibrate the gate and interior side. Launch with a known initial occupancy and a unique event CSV. Check empty, boarding, alighting and U-turn cases. Check an independent GNSS fix with gpsd. If MQTT is unavailable at startup, show stdout and label it accordingly. [Counter README](../README.md) · [Live Demo Guide](LIVE_DEMO_GUIDE.md)
- [ ] Rehearse the locked 1920 × 1080 v6 reference replay or the explicitly labeled detection-cache recount. Match the HUD event to its CSV row. Use `Q` or Escape for desktop review and Ctrl+C for the Pi runner. Check capture mode and calibration if the gate is misplaced, and check fix age and uplink when a position stops updating. [Counter README](../README.md)
- [ ] Bring up the React/Vite client from its package root with the correct API target. Open a separate pre-authenticated browser profile per role. Rehearse the test bus and match the source labels to the recorded footage. [Frontend guide](../BusFlow-frontend/CAPSTONE-PROJECT-main/FRONTEND.md) · [Live Demo Guide](LIVE_DEMO_GUIDE.md)
- [ ] Review the entire cut at normal speed. Confirm a twelve-second title, legible instructor and team credits, readable results, clear source labels and a 497-second split-screen export after the live insert.
