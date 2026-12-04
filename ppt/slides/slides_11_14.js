const FIGURES = "report/figures/";
const METHODOLOGY = "Methodology & Design";
const RESULTS = "Results & Performance";

function buildSlides(pres, assetsByRel, ds) {
  const { HEX } = ds;
  const top = 1.73;
  const height = 5.14;

  function text(slide, value, options) {
    slide.addText(value, {
      fontFace: "Calibri", color: HEX.navy, margin: 0, isTextBox: true, ...options
    });
  }

  function figure(slide, relativePath, box, caption) {
    const asset = assetsByRel[relativePath];
    if (!asset) throw new Error(`Missing slide figure: ${relativePath}`);
    ds.addFramedImage(pres, slide, {
      path: asset.path, width: asset.width_px, height: asset.height_px
    }, box, caption, HEX.white);
  }

  function engineeringCards(slide, x, w, cards, cardHeights = []) {
    const gap = 0.30;
    const defaultHeight = (height - 2 * gap) / 3;
    let y = top;
    cards.forEach(({ title, bullets, icon, tone }, index) => {
      const h = cardHeights[index] ?? defaultHeight;
      ds.addCard(pres, slide, { x, y, w, h });
      ds.addIconBadge(pres, slide, {
        x: x + 0.2, y: y + 0.15, size: 0.38,
        iconName: icon, iconColor: HEX[tone], bgColor: HEX[`${tone}Tint`]
      });
      text(slide, title, {
        x: x + 0.69, y: y + 0.17, w: w - 0.88, h: 0.31,
        bold: true, fontSize: 16, valign: "mid"
      });
      text(slide, bullets.map((item, i) => ({
        text: item, options: { bullet: true, breakLine: i < bullets.length - 1, paraSpaceAfter: 2 }
      })), {
        x: x + 0.20, y: y + 0.51, w: w - 0.40, h: h - 0.57,
        fontSize: 14, color: HEX.slateDark, valign: "top"
      });
      y += h + gap;
    });
  }

  if (!pres.sections.some((s) => s.title === METHODOLOGY)) pres.addSection({ title: METHODOLOGY });
  const vision = pres.addSlide({ masterName: "CONTENT_LIGHT", sectionTitle: METHODOLOGY });
  ds.addSlideHeader(pres, vision, "09 · EDGE VISION", "Edge Computer Vision & Doorway State Machine",
    "Head-Only YOLOv8n, Local ByteTrack-style association & Doorway State Machine");
  figure(vision, FIGURES + "fig_13_doorway_geometry_overlay.png", {
    x: 0.55, y: top, w: 6.82, h: 3.98
  }, "Two observations across the doorway confirm a crossing");
  const direction = { x: 0.55, y: 6.01, w: 6.82, h: 0.86 };
  ds.addCard(pres, vision, { ...direction, fill: HEX.tealTint, border: HEX.tealBorder, shadow: false });
  ["A → B  Boarding (IN)", "B → A  Alighting (OUT)"].forEach((label, index) => {
    text(vision, label, {
      x: direction.x + index * direction.w / 2, y: direction.y + 0.21, w: direction.w / 2, h: 0.42,
      fontSize: 16, bold: true, color: HEX.teal, align: "center"
    });
  });
  engineeringCards(vision, 7.67, 5.11, [
    { title: "Detection & Association (Alg. 1)", icon: "camera", tone: "teal", bullets: [
      "416 × 416 RGB letterbox, class-0 heads, confidence 0.20, NMS IoU 0.45",
      "Local ByteTrack-style association with two-stage IoU, size and velocity checks"
    ] },
    { title: "Finite Gate State Machine (Alg. 2)", icon: "git-branch", tone: "blue", bullets: [
      "1920 × 1080 frame · gate x = 300–1810, y = 309–490",
      "Two opposite-side points confirm a crossing. Cancel on hesitation and re-arm at destination."
    ] },
    { title: "Telemetry & Density Policy", icon: "radio", tone: "amber", bullets: [
      "max(0, prev + IN − OUT) · count-only JSON/MQTT on bus/door/counts every 1 s",
      "Density veto disabled in the release"
    ] }
  ]);
  vision.addNotes(`0:55. Trace one boarding from A through the calibrated doorway strip to B. The head detector supplies observations, and the Local ByteTrack-style association links them across frames. The state machine commits an IN event after two observations on the far side. A reversal before confirmation cancels the event, and a confirmed crossing re-arms the track on its new side. The bus publishes count updates once per second.

Q&A detail: Algorithm 1 matches high-confidence detections first and uses size and velocity checks. Occupancy is max(0, previous count + IN − OUT). The release disables the density veto.`);

  const eta = pres.addSlide({ masterName: "CONTENT_TINTED", sectionTitle: METHODOLOGY });
  ds.addSlideHeader(pres, eta, "10 · ETA METHODOLOGY", "GNSS & Spatial Kalman ETA Engine",
    "Estimated Time of Arrival (ETA) from GNSS and Delhi Open Transit Data (OTD)", "blue");
  engineeringCards(eta, 0.55, 7.50, [
    { title: "Multi-Source Ingestion", icon: "database", tone: "blue", bullets: [
      "Preserve gpsd receiver fix time and separate replay from live GNSS.",
      "Join Delhi OTD VehiclePositions.pb to static GTFS. OTD documents approximate stop times and omits shapes.txt from its principal file list."
    ] },
    { title: "Map Matching & Temporal KF (Alg. 3)", icon: "map-pin", tone: "teal", bullets: [
      "Project fixes onto metric route edges. Score lateral distance, heading and continuity.",
      "Filter progress and speed. Track stops with 25 m entry / 40 m exit hysteresis."
    ] },
    { title: "Spatial Pace KF & Forecast", icon: "clock", tone: "blue", bullets: [
      "Forecast link pace with an 800 m correlation length. Use eligible peers, excluding the target bus.",
      "Stale or ambiguous fixes trigger fallback: degraded live → schedule → unavailable."
    ] }
  ]);
  figure(eta, FIGURES + "fig_14_eta_map_matching_flow.png", {
    x: 8.35, y: top, w: 4.43, h: height
  });
  eta.addNotes(`0:55. Follow a timestamped fix from GNSS or Delhi Open Transit Data onto a directed route. Map matching selects a plausible route edge, then the temporal Kalman filter estimates progress and speed. The spatial filter forecasts pace on the remaining links. Estimated arrival time adds remaining travel and stop dwell. The portal falls back to schedule or unavailable as live evidence degrades.

Q&A detail: Stop entry and exit thresholds are 25 m and 40 m. The temporal filter uses F = [[1, Δt], [0, 1]]. Link pace is pᵢ = mᵢ + rᵢ, with residual decay φ = exp(−d / ℓ) and ℓ = 800 m.`);

  const deployment = pres.addSlide({ masterName: "CONTENT_LIGHT", sectionTitle: METHODOLOGY });
  ds.addSlideHeader(pres, deployment, "11 · DESIGN & DEPLOYMENT", "System Design, Contracts & Deployment",
    "Proposed Telemetry Contracts & Offline Raspberry Pi ARM64 Package");
  figure(deployment, "ppt/assets/crops/fig_12_deploy_updated.png", {
    x: 0.55, y: top, w: 6.84, h: height
  }, "Camera and GNSS on the Pi · central ingest · browser portals");
  engineeringCards(deployment, 7.69, 5.09, [
    { title: "Occupancy Unit Reconciliation (v2)", icon: "users", tone: "teal", bullets: [
      "Observed UI: 25% (Passenger) vs 25/50 (staff). Proposed v2 contract specifies 50% across roles (count-only if capacity unknown)."
    ] },
    { title: "Bridge & Snapshot Integrity", icon: "server", tone: "teal", bullets: [
      "Proposed MQTT QoS 0 → HTTP bridge (POST /telemetry/occupancy) & GPS ingest (POST /telemetry/gps).",
      "Proposed versioned snapshots guard newer Socket.IO state from stale REST."
    ] },
    { title: "Offline ARM64 Release", icon: "cpu", tone: "blue", bullets: [
      "v6 ONNX (12.14 MB) · 11 pinned wheels",
      "36/36 SHA-256 matches · USB or CSI camera"
    ] }
  ], [1.33, 1.94, 1.27]);
  deployment.addNotes(`0:45. The passenger portal showed 25% while staff saw 25 out of 50. The proposed v2 contract would show 50% across roles, using the count alone when capacity is unknown. The MQTT-to-HTTP bridge and versioned snapshots are proposed acceptance cases. The offline ARM64 package was verified through its manifest and host replay.

Q&A detail: Proposed snapshot revisions let clients discard stale REST responses after a newer Socket.IO update. Camera counts and Driver adjustments retain separate attribution. The archive installs local wheels with --no-index --require-hashes.`);

  if (!pres.sections.some((s) => s.title === RESULTS)) pres.addSection({ title: RESULTS });
  const results = pres.addSlide({ masterName: "CONTENT_TINTED", sectionTitle: RESULTS });
  ds.addSlideHeader(pres, results, "12 · RESULTS & BENCHMARKS", "Experimental Results & Performance Analysis",
    "Automated Verification, Reference Clip Crossings, Detector mAP & Host Throughput", "emerald");

  const stats = [
    ["83 / 83", "Automated pytest", "4.67 s · TC-01–TC-15", "emerald"],
    ["6 IN / 0 OUT", "Crossing events matched on reference clip", "Frames 344–709 · first event 13.751 s (track IDs differ)", "teal"],
    ["0.7874", "v7 mAP50 · SCUT-HEAD Part B", "Public split · v6 scored 0.7665", "blue"],
    ["10.71 FPS", "Packaged v6 host processing", "9.22 FPS end-to-end · 8.31 s Vite build", "teal"]
  ];
  stats.forEach(([value, label, detail, tone], i) => {
    const x = 0.55 + i * 3.135;
    results.addShape(pres.ShapeType.roundRect, {
      x, y: top, w: 2.835, h: 1.35, rectRadius: 0.08,
      fill: { color: HEX[`${tone}Tint`] }, line: { color: HEX[`${tone}Border`], width: 0.8 },
      shadow: ds.freshShadow(0.04)
    });
    text(results, value, {
      x: x + 0.16, y: top + 0.12, w: 2.52, h: 0.49, fontSize: 30, bold: true, color: HEX[tone]
    });
    text(results, label, { x: x + 0.16, y: top + 0.60, w: 2.515, h: 0.36, fontSize: 12, bold: true });
    text(results, detail, {
      x: x + 0.16, y: top + 0.98, w: 2.515, h: 0.32, fontSize: 10.5, color: HEX.slateDark
    });
  });

  function chartStyle(x, title) {
    return {
      x, y: 3.47, w: 5.76, h: 2.64,
      showTitle: true, title, titleFontSize: 15, titleBold: true, titleColor: HEX.navy,
      valGridLine: { color: HEX.border, size: 0.5 }, catGridLine: { style: "none" },
      showValue: true, dataLabelPosition: "outEnd", dataLabelColor: HEX.slateDark, dataLabelFontSize: 10,
      catAxisLabelFontFace: "+mn-lt", valAxisLabelFontFace: "+mn-lt", dataLabelFontFace: "+mn-lt",
      titleFontFace: "+mj-lt", legendFontFace: "+mn-lt",
      catAxisLabelColor: HEX.slateDark, valAxisLabelColor: HEX.slateDark,
      catAxisLabelFontSize: 10, valAxisLabelFontSize: 10,
      catAxisMajorTickMark: "none", valAxisMajorTickMark: "none", valAxisMinVal: 0,
      barGrouping: "clustered", showCatName: false
    };
  }

  [0.55, 6.815].forEach(x => ds.addCard(pres, results, { x, y: 3.38, w: 5.965, h: 3.49 }));
  const detectorModels = ["Orig", "v2", "v4", "v6", "v7"];
  results.addChart(pres.ChartType.bar, [
    { name: "Public split", labels: [...detectorModels], values: [0.677, 0.732, 0.755, 0.767, 0.753] },
    { name: "SCUT-HEAD Part B", labels: [...detectorModels], values: [null, null, null, 0.573, 0.787] }
  ], {
    ...chartStyle(0.65, "Detector mAP50 Comparison"),
    barDir: "col", barGapWidthPct: 25, barOverlapPct: -20,
    chartColors: [HEX.blue, HEX.teal], dataLabelFormatCode: "0.000",
    valAxisMaxVal: 1, valAxisMajorUnit: 0.25, valAxisLabelFormatCode: "0.00",
    showLegend: true, legendPos: "b", legendFontSize: 10, legendColor: HEX.slateDark,
    displayBlanksAs: "gap"
  });
  results.addChart(pres.ChartType.bar, [{
    name: "Frames per second",
    labels: ["Packaged v6 Proc.", "Packaged v6 E2E", "PyTorch + density (proc.)"],
    values: [10.71, 9.22, 2.39]
  }], {
    ...chartStyle(6.91, "Windows i7-12700H Throughput (FPS)"),
    barDir: "bar", barGapWidthPct: 75, chartColors: [HEX.teal],
    dataLabelFormatCode: "0.00", valAxisMaxVal: 13, valAxisMajorUnit: 3, showLegend: false
  });
  text(results, "Public split evaluated at 640 px · Part B at 416 px", {
    x: 0.74, y: 6.26, w: 5.59, h: 0.22, fontSize: 10.5, color: HEX.slateMuted
  });
  text(results, "Cache recount after inference: 1,702.56 FPS\nFuture field checks (TC-18–23): mounted Pi FPS and Delhi ETA MAE/RMSE", {
    x: 7, y: 6.26, w: 5.59, h: 0.4, fontSize: 10.5, color: HEX.slateMuted, valign: "top"
  });
  results.addNotes(`1:25. On the reference clip, PyTorch and packaged ONNX recorded six boardings and zero exits at the same frames, with different track IDs. That event comparison complements the image-level detector scores. V7 reached 0.7874 mAP50 on SCUT-HEAD Part B, while v6 was selected for the release because v7 produced an extra crossing on the reference clip. On the Windows i7 host, packaged v6 reached 10.71 processing FPS and 9.22 end-to-end FPS. The PyTorch run with density reached 2.39 processing FPS. Mounted Pi throughput and Delhi ETA error still need field measurements.

Q&A detail: All 83 tests passed in 4.67 s. Public and Part B evaluation used 640 px and 416 px respectively. The 1,702.56 FPS cache recount measures work after inference.`);
}

module.exports = { buildSlides };
