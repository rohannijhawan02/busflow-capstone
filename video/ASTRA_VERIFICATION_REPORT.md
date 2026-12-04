# BusFlow capstone video verification

**3 December 2026 · CPG 2026-50 · Editing template and review package — PASS.** Both layouts are ready for the student recording and editing pass. **Final submission remains pending.** Record the live presenter camera, add narration audio, and replace the Scene 06 checklist with live demo footage from 4:52 to 6:37. All 18 supplied MP4s are silent.

### Re-verification of the fixes

| Check | Result |
| --- | --- |
| Frontend launch | **PASS.** The guide runs `node -p "require('fs').realpathSync.native('S:/Bus_new/BusFlow-frontend/CAPSTONE-PROJECT-main')"` and changes to the returned physical directory. Its leaf is `Overhead_Bus_Passenger_Counter/BusFlow-frontend/CAPSTONE-PROJECT-main`. From that directory, Vite served `/index.html` with HTTP 200 and the entry-script reference, and `/src/main.tsx` with HTTP 200 and transformed JavaScript containing `createRoot`. The check used loopback port 15173. [Recording guide](LIVE_DEMO_GUIDE.md) |
| Scene 06 capture checklist | **PASS, all four beats.** The edge shot requests a confirmed crossing and count increment, with live IN / OUT as a camera option. The forward reference replay records six IN. Passenger shows the marker, Next Stop, ETA or N/A, and Occupancy. Driver uses a sandbox emergency alert or walkthrough on a demo bus. Authority shows the selected marker’s OTD updated source/age line and the “Show last-known positions (stale)” toggle. [Scene implementation](engine/scenes_5_to_8.js) |
| Scene 07 benchmarks and snapshot wording | **PASS.** Beat 4 reads “Windows i7-12700H · ONNX Runtime vs PyTorch” and “ONNX model 12,141,553 bytes · Offline ARM64 wheelhouse ZIP”. Beat 5 says “specified snapshot contract” and Scene 08 Beat 1 says “specified snapshot”, consistent with connected acceptance still pending. [Scene implementation](engine/scenes_5_to_8.js) · [Fact sheet](../ppt/assets/fact_sheet.md) |
| Encoded videos | **PASS, 18/18.** PyAV decoded all 47,712 frames and checked each frame’s dimensions and presentation timestamp. The split layout is 1920 × 1080 and the motion layout is 1152 × 1080. Each master has 11,928 frames at 24 fps (497.00 s). Each eight-clip set totals the same duration. Scenes 06, 07 and 08 have 2,520, 1,440 and 960 frames apiece in both layouts. |
| Review stills | **PASS.** All eight scene midpoint PNGs were written at 13:40 after the scene edits. An independent player render reproduced seven scene midpoints pixel-for-pixel and differed at 11 of 2,073,600 pixels in Scene 06. All 28 beat renders differed at no more than 376 pixels each. All eight scene and 28 beat PNGs were compared at their respective timestamps with the split clips and master, and their left 1152 pixels with the motion clips and master. The largest image-wide mean absolute RGB difference was 5.10 levels or less on a 0–255 scale across the 144 comparisons. [Scene midpoints](output/keyframes/) · [Beat midpoints](output/keyframes_beats/) |

### Timing and player

The 7–10 minute target and eight section intervals are project checks. TIET §2.0 specifies a ten-second opening and the presentation content. The 10–12 minute limit elsewhere in the document applies to the PPT. [Official guidelines, p. 3](<../Capstone_5_Dec_2026_Agent_Pack/Capstone_5_Dec_2026_Agent_Pack/02_OFFICIAL_GUIDELINES/Presentation Poster and Video Guidelines.pdf>)

| Scene | Master interval, end exclusive | Seconds | Frames per layout |
| --- | --- | ---: | ---: |
| 01 Project & Team Details | 0:00–0:12 | 12 | 288 |
| 02 Problem Definition | 0:12–1:27 | 75 | 1,800 |
| 03 Challenges | 1:27–2:27 | 60 | 1,440 |
| 04 Proposed Solution | 2:27–4:12 | 105 | 2,520 |
| 05 Workflow Diagram | 4:12–4:52 | 40 | 960 |
| 06 Live Demo | 4:52–6:37 | 105 | 2,520 |
| 07 Results & Outcomes | 6:37–7:37 | 60 | 1,440 |
| 08 Conclusion | 7:37–8:17 | 40 | 960 |
| **Each master** | **0:00–8:17** | **497** | **11,928** |

Headless Chromium exercised the first, middle and last frame of every beat in both layouts, for **168 checks with zero console errors, page errors or failed player requests**. All seven within-scene speaker changes landed on the scheduled frame in scenes 04, 06, 07 and 08. The encoded split master and split clips also matched the expected lower thirds on both sides of all seven cuts. Manthan, Yash and Rohan each have 124 scheduled seconds, and Piyush has 125. Both masters and their eight clips use the expected sizes of 1920 × 1080 and 1152 × 1080 respectively. [Manifest](scene_manifest.json) · [Player](player.html)

### Retained findings from the initial audit

The prior fixture check exercised three role logins, twelve API method/route combinations, passenger tracking with ETA N/A, driver count changes and the authority stale-position control. The fixture recorded zero outbound alert attempts. The Pi, GNSS and external NestJS instructions received source and CLI checks only.

The timing and speaker cues passed the initial audit. Storyboard differences remain visible in the template. Scene 06 cycles through capture instructions where the storyboard specifies a flat pending slate. The opening uses one mentor-photo tile, Scene 05 shows “Live monitor / replay” during “Publish and join”, and the graphics omit the scripted smoke-test result. [Storyboard](VIDEO_ARCHITECTURE_AND_SCRIPT.md)

**The splice passed end to end.** OBS’s 1152 × 1080 canvas at 24 fps and the 320-source-pixel crop per side for a 1920 × 1200 source are correct. Running the guide’s FFmpeg command on a temporary copy of the split master with a synthetic insert and 48 kHz AAC track produced 11,928 frames. Frames 7007 and 9528 retained the master. Frames 7008 through 9527 contained the left insert and preserved the right panel. All 23,298 AAC packets matched the input by count and payload hash. The supplied silent template requires the narrated master called for by the guide before using its audio mapping. [Splice and audio prerequisites](LIVE_DEMO_GUIDE.md#4-fit-the-insert-and-splice-it-into-the-master)

### Metric cross-check

| Evidence | Verified result |
| --- | --- |
| Tests and event parity | 83/83 in 4.67 s. Both saved detection streams gave 6 IN / 0 OUT forward, zero events on the empty control and 0 IN / 6 OUT reversed. Forward event frames were 344, 362, 421, 539, 646 and 709. |
| Public 640 px | mAP50 of 0.677, 0.732, 0.7549 (displayed as 0.755) and 0.7665 for Original, v2, v4 and v6. V6 precision 0.7878 and recall 0.7064. |
| SCUT-HEAD Part B, 416 px | mAP50 of 0.5729 for v6 and 0.7874 for v7. |
| Host, release and build | Windows i7-12700H ONNX processing/end-to-end 10.71/9.22 FPS. PyTorch with density 2.39 **processing** FPS. Independently recomputed 36/36 ZIP manifest hashes. The packaged ONNX model is exactly 12,141,553 bytes. Vite 6.3.5 built in 8.31 s, with 272.62 kB gzip JS and 133.91 kB CSS. |

Delhi Route 1’s 30.40 s and 38.59 s belong to the published masked-CNN and LSTM study. The package makes no numerical claim for BusFlow Delhi ETA error, mounted-Pi throughput or percentage bandwidth savings. The doorway illustrations and GNSS schematic portray field scenarios. Scene 03 separately identifies the reviewed Frame 250 crops showing the mislabeled bag and corrected red-dupatta head. [Fact sheet §§8, 13–15, 17](../ppt/assets/fact_sheet.md) · [PyTorch controls](../review/investigation/v6_reverse_check.json) · [ONNX controls](../scratch/pi_release_host_controls.json) · [Frame 250 audit](../review/investigation/red_dupatta_corrected_confidence_audit.json)
