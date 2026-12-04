# Report Writing & Formatting Specification (`CPG 2026-50`)

## Confirmed Project Identity
- **Title**: Smart Bus Monitoring and Camera-Based Occupancy Intelligence System for Tier-2 Cities
- **Group**: `CPG 2026-50` (Team Code: `GU9WR5G6`)
- **Team Members**:
  1. `102306045` — Yash Agarwal
  2. `102353005` — Manthan Jain (Team Leader)
  3. `102303203` — Rohan Nijhawan
  4. `102303618` — Piyush Raj
- **Program / Year**: BE Fourth Year, COE/ECE (Thapar Institute of Engineering and Technology, Patiala — Computer Science and Engineering Department)
- **Faculty Mentor**: Dr. Sumit Kumar Aggarwal, Assistant Professor, CSED, TIET Patiala
- **Co-Mentor**: Dr. Jyoti Maggu, Assistant Professor, CSED, TIET Patiala
- **Department Head**: Dr. Neeraj Kumar, Head, CSED, TIET Patiala
- **Evaluation**: End-Semester Evaluation, December 2026

## Template & Structural Preservation Rules
1. Follow `01_LATEST_REPORT_TEMPLATE/latex template_ final capstone report.tex` exact chapter and section structure:
   - Keep `\pghead{...}` for chapter headers and `\sech{...}` / standard bold sectioning matching the template.
   - Preserve the template's numbering (`2.1 Literature Survey` -> `2.3 Software Requirements Specification` — do NOT add 2.2).
   - Every table caption goes ABOVE the table (`TABLE N: ...`, 10pt), table body 10pt.
   - Every figure caption goes BELOW the figure (`FIGURE N: ...`, 10pt).
   - Every figure and table MUST be referenced explicitly in running prose (`Figure~\ref{...}` / `Table~\ref{...}`).
   - In `3.1 Investigative Techniques`: NO copied table from the template; write pure cohesive paragraphs selecting **Experimental and Comparative** investigation with justification and methodology.
   - In `7.6`: preserve the exact SO1–SO7 (1.1 through 7.1) table descriptions from the template and populate realistic, project-specific outcomes for CPG 2026-50.
   - Last page: Mandatory **SDG Mapping and WP Mapping** page (clearly labeled draft descriptions pending faculty mentor portal printout replacement before binding).
2. Citations: use `\cite{key}` matching `MASTER_REFERENCES.md` (`\cite{key}` placed BEFORE punctuation with a space before the bracket, e.g., `... detection~\cite{redmon2016}.`). Do NOT use raw `[1]` numbers manually; the final assembler script resolves `\cite{key}` to `[1]`..`[N]` in exact order of first appearance!
3. Style & Anti-AI-Plagiarism Humanization Rules:
   - Write like an authentic senior undergraduate engineering team explaining real work, real trade-offs, and real bugs they fixed (e.g., why the narrow gate missed passengers, why the red-dupatta strap/bag mislabeling had to be audited and corrected in v6, why `PassengerDashboard` vs `DriverDashboard` occupancy scaling diverged, why Delhi OTD lacked `shapes.txt`, why `Bayesian Loss` improved empty-frame suppression at the cost of frontal MAE).
   - Vary sentence length and paragraph rhythm naturally: mix crisp 10-word diagnostic statements with 25-word architectural explanations; avoid formulaic AI transitions ("Moreover," "Furthermore," "In today's fast-paced world," "delve into," "seamless," "cutting-edge," "comprehensive," "robust," "leverage," "streamline," "holistic," "landscape," "underscore," "pivotal").
   - Never copy sentences verbatim from `BUS_MONITORING_SYSTEM.docx.txt`, `README.md`, or external papers. Paraphrase all literature findings in original technical prose and cite cleanly.
   - Distinguish **implemented & verified** behavior (v6/v7 YOLOv8n + ByteTrack + doorway state machine + Raspberry Pi ARM64 ZIP + 83 passing pytest tests + React/Vite/Leaflet BusFlow frontend build + Delhi OTD UI screenshots) from **designed / proposed integration & pending field checks** (Backend Spatial Kalman ETA implementation & Delhi OTD collector verification, mounted Pi camera live FPS, real alighting field footage, live NestJS bridge from edge MQTT to `/telemetry/occupancy`).

## Canonical Figure Labels (`S:\Bus_new\report\figures\`)
- `fig:gantt` -> `figures/fig_01_gantt_wbs.png`
- `fig:arch` -> `figures/fig_02_system_architecture.png`
- `fig:usecase` -> `figures/fig_03_use_case_diagram.png`
- `fig:class` -> `figures/fig_04_class_diagram.png`
- `fig:seq_eta` -> `figures/fig_05_seq_tracking_eta.png`
- `fig:seq_occ` -> `figures/fig_06_seq_occupancy_edge.png`
- `fig:act_passenger` -> `figures/fig_07_act_passenger_journey.png`
- `fig:act_occ` -> `figures/fig_08_act_occupancy_processing.png`
- `fig:states` -> `figures/fig_09_state_trip_and_gate.png`
- `fig:ui_wireframes` -> `figures/fig_10_ui_wireframes_all.png`
- `fig:workflow` -> `figures/fig_11_procedural_workflow.png`
- `fig:deploy` -> `figures/fig_12_deployment_diagram.png`
- `fig:door_geom` -> `figures/fig_13_doorway_geometry_overlay.png`
- `fig:eta_flow` -> `figures/fig_14_eta_map_matching_flow.png`
- `fig:det_bench` -> `figures/fig_15_detector_benchmarks.png`
- `fig:count_timeline` -> `figures/fig_16_reference_count_timeline.png`
- `fig:density_tradeoff` -> `figures/fig_17_density_validation_tradeoffs.png`
- `fig:sota_fps` -> `figures/fig_18_transfer_and_fps_summary.png`
- `fig:ss_vision` -> `figures/fig_19_prototype_vision_screenshots.png`
- `fig:ss_frontend` -> `figures/fig_20_prototype_frontend_screenshots.png`
