# BusFlow capstone presentation audit

## Final re-check — 3 December 2026

**Verdict — four of five critical findings are fully resolved.** Finding 3 has one remaining label on slide 8. Change the last step in the blue NestJS card from “snapshot” to **“proposed versioned snapshot.”** This makes the status clear alongside the diagram’s “Versioned bus snapshot” box. Slide 13 already states that both the bridge and versioned snapshots are proposed.

| Finding | Result | Evidence from the revised PowerPoint |
| --- | --- | --- |
| 1. Speaker timing | Resolved | The 17 embedded notes match the supplied extraction. Their six section totals match slide 2 exactly — slides 1–2 **0:40**, 3–5 **1:30**, 6–7 **1:20**, 8–10 **1:45**, 11–14 **4:00**, 15–17 **1:45**. The total is **660 seconds (11:00)**, within TIET’s 10–12 minutes. |
| 2. Dataset splits | Resolved | Slides 6 and 16 state that v7 removed exact duplicates and that frames from the same source videos still occur across splits. Slide 16 identifies validation on separate source videos as future work. |
| 3. Observed UI and proposed contracts | Partially resolved | Slide 13 accurately distinguishes the observed Passenger **25%** and staff **25/50** from the proposed **50%** at capacity 50. Slide 16 describes shared units as a v2 specification. Slide 8 labels the MQTT → HTTP bridge as proposed, but its snapshot box, adjacent card and notes omit that status for the snapshot. |
| 4. Crossing evidence and chart labels | Resolved | Slide 14 reports **6 IN / 0 OUT** at matching frames on the reference clip and explicitly says track IDs differ. The title reads “Windows i7-12700H Throughput (FPS)” and “PyTorch + density (proc.)” labels the **2.39** bar. Both native charts specify **10 pt** data labels. Values, categories and titles are legible and clear of one another in the render. |
| 5. Build and device claims | Resolved | Slide 15’s notes specify one Vite production build covering Passenger, Driver and Authority. Slide 17 credits Rohan with packaging the offline ARM64 release and defining device telemetry. The verification evidence cited on slide 13 is the manifest and host replay. |

Visually checked the PowerPoint PNGs for slides 6, 7, 8, 11 and 13–17, with spot checks of slides 2 and 12. No new clipping, overlaps or factual discrepancies surfaced in the reviewed material beyond the slide 8 qualification above. The text extractor did not read the detector chart, so its values and the three unreported Part B entries were checked in the native chart and render.

The requested Office validator returned **“All validations PASSED!”** (exit code **0**). Revised PPTX SHA-256 `8B3450D69161B1330BA8BC7664732687767825AA91E43F0633FC8C39F705B6AF`.

---

## First audit — superseded verdict for the earlier deck

**Verdict — revisions required before presentation.** The 17 slides follow TIET’s requested sequence. The timing instructions exceed the 12-minute maximum, and several slides describe proposed or partially verified work as complete. The reported benchmark numbers check out.

Audited the PowerPoint with SHA-256 `3B33C265EC6BBFA845D685CD44EF462B8108CC6B25683D2B33103FCCA7954150` against TIET §1.0, the supplied fact sheet, the final report and the PowerPoint QA checklist. Slide numbers below refer to the page numbers in the bottom-right corner.

## CRITICAL / MUST-FIX

| Slides | Finding | Correction |
| --- | --- | --- |
| 2, 6–17 | Slide 2 correctly budgets **11:00**. Notes for slides 11–14 allocate **2:30 + 3:00 + 2:30 + 3:00 = 11:00** to a **4:00** section. Slides 15–17 allocate **2:10** to a **1:45** section. The explicitly timed slides alone total **15:20**, before slides 6–10. | Keep the roadmap. Give slides 6–7 **0:35 / 0:45**, 8–10 **0:40 / 0:30 / 0:35**, 11–14 **0:55 / 0:55 / 0:45 / 1:25**, and 15–17 **0:35 / 0:30 / 0:40**. Keep timings for 1–5. Shorten the spoken notes to one main point per slide and mark the remaining detail for questions. This plan totals **11:00**. |
| 6, 16 | Slide 6 places sequence-aware splits under “Research Gaps Addressed.” Slide 16 lists source-video overlap under “Key Challenges Resolved.” The v7 audit removed identical files, but v6 and cleaned v7 still shared **92** train–validation, **66** train–test and **30** validation–test source-video groups. This changes how the audience should interpret the detector results. | On slide 6 say “Exact duplicates removed from v7. Related video frames remain across splits.” Rename slide 16’s heading “Challenges and limitations” and identify sequence-disjoint validation as future work. Report §5.2.1. |
| 8, 13, 16 | Slide 13 says 25 people at capacity 50 “displays as 50% across roles.” Slide 16 says “Occupancy units unified.” The inspected Passenger portal showed **25%**, while staff saw **25/50**. The v2 contract specifies **50%**. The MQTT-to-HTTP bridge and revision-based snapshot handling are also specified acceptance cases. Slide 8’s bridge label and slide 13’s present-tense wording obscure that status. | Put the observed and proposed displays side by side on slide 13. Label the bridge and snapshot handling “proposed” on slides 8 and 13. On slide 16 say “Specified shared count and capacity units.” Qualify the OTD bullet as “Principal file list omits shapes.txt,” as on slide 12. Report §§4.2, 5.4 and 6.2. |
| 14 | “PyTorch–ONNX exact parity” extends beyond the evidence. The two logs match on crossing direction and frame. Their first event has track ID **15** in PyTorch and **17** in ONNX. The right chart title “Inference Speed” also covers end-to-end and processing measurements with different workloads. | Label the card “Crossing events matched on reference clip.” Retitle the chart “Windows i7-12700H throughput (FPS)” and label the 2.39 bar “PyTorch + density, processing.” Keep the 1,702.56 FPS cache recount separate. Report §5.5. |
| 15, 17 | Slide 15 notes claim “three portal builds.” The evidence is **one Vite production build covering three portals**. Slide 17 notes say Rohan “made the release reproducible on the Pi,” which implies an on-device verification beyond the documented package checks and Windows replay. | Use “One production build covered Passenger, Driver and Authority” on slide 15 and “Rohan packaged the offline ARM64 release and defined device telemetry” on slide 17. Report §§5.3.3, 5.4 and 7.5. |

## PASS / VERIFIED

Inspected all 17 individual 160-dpi PNGs. Each matched its corresponding page in the PowerPoint-exported PDF pixel for pixel. The supplied text and notes matched a fresh extraction from the audited PPTX. All 17 slides have notes. The repository’s `validate.py` returned **“All validations PASSED!”** with exit code 0. The slide, notes and chart text scan found zero template placeholders. The slide 10 “N/A” is the documented UI state for an unavailable ETA.

Across all renders, titles and section labels align consistently. I found no clipped words, overlapping text, footer collisions, decorative title underlines or sidebar stripes. The embedded diagrams and screenshots preserve their source aspect ratios. Small labels and spacing exceptions are listed below.

| Slide | Verified content and visual result |
| --- | --- |
| 1 | Full project title, institution, CPG 2026-50, December 2026, Dr. Sumit Kumar Aggarwal and Dr. Jyoti Maggu match the report. All four names and roll numbers fit. |
| 2 | Six roadmap blocks cover slides 1–17 and sum to 11:00. The conflict is in the notes. |
| 3 | Separates the Tier-2 problem framing from Delhi OTD as the external data case. The impact qualification is legible above the footer. |
| 4 | Four layers, one calibrated doorway, count-only MQTT and the scope limits are present. The notes specify a known or reconciled starting load. |
| 5 | All seven objectives have readable status labels. GNSS architecture, the specified ETA method, package verification and 83/83 tests agree with the evidence. |
| 6 | Literature groups correctly distinguish SCUT-HEAD data from the surveyed PMOF work. Correct the split-status claim. |
| 7 | Copenhagen **1.99 min**, Delhi Route 1 **30.40 s**, Johor Bahru **30.07 s** are attributed published MAEs. The slide explicitly states that BusFlow reports no Delhi ETA error. |
| 8 | Four-layer block diagram, count and GPS paths, hosted identity, optional Redis and role portals are present. Clarify the implementation status of the bridge. |
| 9 | Model, ONNX Runtime 1.23.2, ARM64/CPython 3.13 target, telemetry, frontend tools and QA stack agree with the fact sheet. |
| 10 | All four captures fit. Captions identify the prototype HUD, Qamruddin Nagar with ETA N/A, the disabled Remove control at zero and Authority fleet context. |
| 11 | Input 416 × 416, confidence 0.20, NMS IoU 0.45, source geometry, two-observation confirmation and disabled release density veto agree with the report. |
| 12 | Temporal and spatial filters, 25 m/40 m hysteresis, 800 m correlation length and fallback states agree with the method. |
| 13 | 11 pinned wheels, 36/36 SHA-256 matches and the 12.14 MB ONNX size are supported. The proposed unit contract needs a visible status label. |
| 14 | **83/83 in 4.67 s**. Both runs yielded **6 IN / 0 OUT** on frames **344, 362, 421, 539, 646, 709**, first event **13.751 s**. Public v6/v7 mAP50 is **0.7665/0.7530** at 640 px. Official SCUT-HEAD Part B v6/v7 is **0.5729/0.7874** at 416 px. The bars round correctly. Windows i7-12700H **10.71 processing / 9.22 end-to-end FPS** and **2.39 processing FPS** with PyTorch + density match the report. Mounted Pi FPS and BusFlow Delhi ETA MAE/RMSE remain future measurements. |
| 15 | The locked v6 package, role portals, backend specifications and future work match the report. The schedule has 12 activities from March to December. |
| 16 | The subject and collaboration columns connect real examples from vision, packaging, transit and UI work. The left column overstates which issues were resolved. |
| 17 | Yash Agarwal **102306045**, Rohan Nijhawan **102303203**, Manthan Jain **102353005** and Piyush Raj **102303618** each have the correct role, handoff and learning outcome. All four cards fit. |

## MINOR POLISH

- **Slides 2–17, shared typography and margins.** Content titles are 30 pt against the checklist’s 36 pt target. The kicker begins about 0.36 in from the top and the rendered footer text extends to about 0.20 in from the bottom, inside the 0.5 in target. Adjust the shared layout, shorten the longer titles as needed, and recheck the footer clearance on slide 8. Slide 8 card text is 12.5 pt and slides 11 and 13 use 13 pt body text against the 14 pt target.
- **Slides 5–17, panel spacing.** Measured gaps below 0.30 in include slide 5 objective rows **0.15 in**, slides 6–9 cards **0.25–0.26 in**, slide 10 rows **0.22 in** with roughly **0.09–0.12 in** between screenshots and captions, slides 11–13 card rows **0.26 in**, slide 14 panels **0.28–0.29 in**, slide 15 columns **0.19 in**, and slides 16–17 columns **0.25 in**. Increase independent-panel gutters to 0.30 in. Compact table-style rows would suit slide 5.
- **Slides 8, 10–13 and 15, projection readability.** The slide 8 bridge label, slide 10 screenshot controls, slide 11 confirmation plot, slide 12 flowchart branches, slide 13 deployment labels and slide 15 schedule cells are hard to read from the rendered slides at presentation size. Enlarge the specific control, branch or milestone being discussed. Slide 12’s diagram is only **3.86 in wide** and slide 15’s full schedule is **5.51 in wide**.
- **Slides 8 and 11, terminology.** Use **MQTT → HTTP** consistently on slide 8. On slide 11 change the subtitle, tracking bullet and corresponding notes to **local ByteTrack-style association**, matching slide 5 and report Algorithm 1. Expand ETA and Delhi OTD on first use for the audience.
- **Slide 14, chart labels and extraction.** The detector chart has 9.5 pt data labels against 10 pt on the FPS chart. Use at least 10 pt on both. The supplied extractor emits a `TypeError` for the detector series with blank Part B entries. I verified the chart against its native PowerPoint data and render. Preserve the three unreported Part B values as missing if the extract is regenerated.
