const LITERATURE = "Literature & Architecture";

function buildSlides(pres, assetsByRel, ds) {
  const { HEX } = ds;

  function openSlide(masterName, sectionTitle, kicker, title, tone) {
    if (!pres.sections.some((section) => section.title === sectionTitle)) {
      pres.addSection({ title: sectionTitle });
    }
    const slide = pres.addSlide({ masterName, sectionTitle });
    ds.addSlideHeader(pres, slide, kicker, title, null, tone);
    return slide;
  }

  function label(slide, text, x, y, w, h, fontSize, options = {}) {
    slide.addText(text, {
      x, y, w, h, fontSize, fontFace: "Calibri", color: HEX.navy,
      valign: "mid", margin: 0, isTextBox: true, ...options
    });
  }

  function frame(slide, relativePath, box) {
    const asset = assetsByRel[relativePath];
    if (!asset) throw new Error(`Missing slide asset: ${relativePath}`);
    ds.addFramedImage(pres, slide, {
      path: asset.path, width: asset.width_px, height: asset.height_px
    }, box, null, HEX.white);
  }

  const vision = openSlide("CONTENT_LIGHT", LITERATURE, "05 · LITERATURE SURVEY (1/2)",
    "Overhead Vision, Tracking & Crowd Density Foundations", "teal");

  const visionCards = [
    ["Single-Pass Detection", "camera", "teal", "Redmon et al. · CVPR 2016\nUltralytics YOLOv8 · 2023", "Single-pass detection supports compact, head-only inference at the edge."],
    ["Association", "activity", "blue", "Zhang et al. · ECCV 2022\nByteTrack", "Lower-confidence detections can help maintain track identity through occlusion."],
    ["Overhead & Head Benchmarks", "target", "coral", "Peng et al. · ICPR 2018 · SCUT-HEAD\nWermuth et al. · 2026 · PMOF", "SCUT-HEAD contributed data. PMOF motivates overhead-view validation."],
    ["Density & Video Context", "layers", "teal", "Li (CSRNet, 2018), Ma (Bayesian, 2019), Wang (DM-Count, 2020)\nLiu (2022), Ren (2021), Fang (2019)", "Density and flow motivate cross-checks and sequence-aware evaluation."]
  ];

  visionCards.forEach(([title, iconName, tone, refs, implication], index) => {
    const x = 0.55 + (index % 2) * 6.24;
    const y = 1.52 + Math.floor(index / 2) * 2.02;
    ds.addCard(pres, vision, { x, y, w: 5.98, h: 1.76 });
    ds.addIconBadge(pres, vision, { x: x + 0.20, y: y + 0.11, size: 0.44, iconName, iconColor: HEX[tone], bgColor: HEX[`${tone}Tint`] });
    label(vision, title, x + 0.76, y + 0.17, 5.00, 0.32, 19, { bold: true });
    label(vision, refs, x + 0.76, y + 0.55, 5.00, 0.57, 13.5, { color: HEX.slateMuted });
    label(vision, implication, x + 0.76, y + 1.16, 5.00, 0.46, 14, { color: HEX.slateDark });
  });

  ds.addCard(pres, vision, { x: 0.55, y: 5.56, w: 12.22, h: 1.21, fill: HEX.tealTint, border: HEX.tealBorder });
  ds.addIconBadge(pres, vision, { x: 0.75, y: 5.65, size: 0.44, iconName: "shield-check", iconColor: HEX.emerald, bgColor: HEX.white });
  label(vision, "Research Gaps Addressed by BusFlow", 1.31, 5.72, 11.24, 0.30, 19, { bold: true });
  label(vision, "Head-only YOLOv8n and track association address overhead occlusion and strap/bag false positives. A finite gate handles hesitation, and optional density cross-checks the scene. Exact duplicates were removed in v7, while related video frames remain across splits.",
    1.31, 6.07, 11.24, 0.56, 14, { color: HEX.slateDark });

  vision.addNotes(`0:35. Overhead vision research shaped our doorway counter. BusFlow detects heads and follows each track through a finite gate, so a rider who pauses and steps back does not trigger a count. We removed exact duplicates from v7. Related frames from the same videos still appear across splits, which limits what the detector results can tell us about performance on unseen video.`);

  const eta = openSlide("CONTENT_LIGHT", LITERATURE, "05 · LITERATURE SURVEY (2/2)",
    "Estimated Time of Arrival (ETA) & Spatial Kalman Filtering", "blue");

  const etaThemes = [
    ["Filtering & Map Matching", "navigation", "amber", "Kalman (1960) · Newson & Krumm (2009, HMM)", "Recursive state updates and continuity under noisy GPS."],
    ["AVL & Indian Mixed-Traffic ETA", "bus", "teal", "Cathey & Dailey (2003) · Vanajakshi (2009)\nPadmanaban (2010) · Kumar (2017)", "Vehicle positions and state-space methods inform arrival forecasts."],
    ["Spatial & Delhi Route Modeling", "trending-up", "emerald", "Achar et al. (2020, 2022) · Paliwal & Biyani (2019)", "Spatial dependence motivates pace filtering and route-specific evaluation."],
    ["Standards & Platforms", "server", "teal", "GTFS / GTFS-RT · Delhi Open Transit Data (OTD)\nTransitClock · OneBusAway", "Schedule and observation formats support prediction and rider delivery."]
  ];

  etaThemes.forEach(([title, iconName, tone, refs, context], index) => {
    const y = 1.48 + index * 1.38;
    ds.addCard(pres, eta, { x: 0.55, y, w: 6.93, h: 1.12, fill: HEX.surface, shadow: false });
    ds.addIconBadge(pres, eta, { x: 0.75, y: y + 0.10, size: 0.44, iconName, iconColor: HEX[tone], bgColor: HEX[`${tone}Tint`] });
    label(eta, title, 1.31, y + 0.10, 5.97, 0.29, 18, { bold: true });
    label(eta, refs, 1.31, y + 0.39, 5.97, 0.43, 13, { color: HEX.slateMuted });
    label(eta, context, 1.31, y + 0.82, 5.97, 0.24, 14, { color: HEX.slateDark });
  });

  ds.addCard(pres, eta, { x: 7.74, y: 1.48, w: 5.03, h: 5.26, fill: HEX.blueTint, border: HEX.blueBorder });
  label(eta, "Published Literature Baselines\n& BusFlow Gaps", 7.96, 1.68, 4.59, 0.73, 20, { bold: true });
  const results = [
    ["1.99 min", "Petersen et al. (2019) · ConvLSTM\nCopenhagen 4A, 15 min horizon"],
    ["30.40 s", "Paliwal & Biyani (2019) · Masked CNN\nDelhi Route 1"],
    ["30.07 s", "Kam et al. (2024) · LightGBM\nJohor Bahru"]
  ];
  results.forEach(([value, study], index) => {
    const y = 2.62 + index * 0.83;
    label(eta, value, 7.96, y, 1.23, 0.48, 20, { bold: true, color: HEX.blue });
    label(eta, study, 9.27, y - 0.04, 3.28, 0.59, 13, { color: HEX.slateDark });
  });
  label(eta, "MAE targets, routes and horizons differ across studies. BusFlow compares model structure and reports no Delhi ETA error.",
    7.96, 5.05, 4.59, 0.67, 14, { bold: true });
  label(eta, "BusFlow separates running pace from stop dwell and timestamps position, ETA and occupancy independently.",
    7.96, 5.85, 4.59, 0.65, 14, { color: HEX.slateDark });

  eta.addNotes(`0:45. The literature informed how BusFlow estimates arrival times. Map matching uses successive GPS fixes to locate the bus along its route. The ETA design then separates running pace from stop dwell, two sources of delay in mixed traffic. The published errors on the right come from different routes, forecast targets and horizons. BusFlow reports no Delhi ETA error. Measuring it would require independently timed arrivals and a consistent forecast horizon.`);

  const architecture = openSlide("CONTENT_TINTED", LITERATURE, "06 · ARCHITECTURE",
    "Four-Layer BusFlow System Architecture", "teal");
  frame(architecture, "ppt/assets/crops/fig_02_arch_updated.png", { x: 0.55, y: 1.40, w: 7.86, h: 5.53 });

  const layers = [
    ["Edge Vision & MQTT", "Camera → head detection → association → gate → JSON count → MQTT. Proposed edge bridge (MQTT → HTTP) and manual Driver input.", "teal"],
    ["GNSS & Delhi OTD + Setu", "Authenticated GPS uplink and authorized OTD positions + static GTFS feed the server. Hosted Setu feeds identity session handling.", "amber"],
    ["NestJS + Dual-KF + DB/Redis", "Arbitrate and dedup → resolve trip → map match → temporal KF → stop cursor → spatial KF → proposed versioned snapshot. PostgreSQL + optional Redis.", "blue"],
    ["REST / Socket.IO Portals", "REST + bus:update feed role portals. Leaflet interpolates markers. The browser formats ETA and preserves observation timestamps.", "emerald"]
  ];
  layers.forEach(([title, detail, tone], index) => {
    const y = 1.40 + index * 1.44;
    ds.addCard(pres, architecture, { x: 8.67, y, w: 4.10, h: 1.19, fill: HEX[`${tone}Tint`], border: HEX[`${tone}Border`] });
    label(architecture, title, 8.86, y + 0.10, 3.72, 0.28, 17, { bold: true });
    label(architecture, detail, 8.86, y + 0.41, 3.72, 0.68, 12.5, { color: HEX.slateDark });
  });

  architecture.addNotes(`0:40. The diagram shows how counts and positions reach the portals. The doorway counter publishes counts over MQTT. The proposed MQTT → HTTP edge bridge would forward those counts to the server, and drivers have a separate manual adjustment path. The server design combines GPS fixes and authorized Delhi Open Transit Data (OTD) positions with route information to estimate arrival times. REST and Socket.IO deliver updates to the role portals.`);

  const stack = openSlide("CONTENT_LIGHT", LITERATURE, "07 · TECH STACK",
    "Techniques, Models & Engineering Stack", "blue");

  const tools = [
    ["Edge Vision", "camera", "teal", ["PyTorch + YOLOv8n", "ONNX Runtime 1.23.2 CPU", "OpenCV headless", "Pi 4/5 ARM64 · CPython 3.13"]],
    ["Position & Telemetry", "radio", "amber", ["GNSS UART/USB + gpsd", "Authenticated HTTPS GPS uplink", "Paho MQTT", "GTFS-RT protobuf + static GTFS"]],
    ["Backend Architecture", "database", "blue", ["NestJS + PostgreSQL", "Optional Redis", "REST & Socket.IO", "Metric map matching + dual KF"]],
    ["Web Frontend", "layout-dashboard", "blue", ["React 18.2.0 + TypeScript", "Vite 6.3.5 + Tailwind CSS", "Leaflet + Recharts", "Setu-hosted eKYC"]],
    ["Evaluation & Release QA", "shield-check", "emerald", ["pytest (83) + human event references", "Forward, empty and reverse controls", "SHA-256 release manifest", "Vite production build"]]
  ];

  tools.forEach(([title, iconName, tone, details], index) => {
    const top = index < 3;
    const w = top ? 3.90 : 5.98;
    const x = 0.55 + (top ? index : index - 3) * (w + 0.26);
    const y = top ? 1.54 : 4.28;
    ds.addCard(pres, stack, { x, y, w, h: 2.48, fill: HEX.surface });
    ds.addIconBadge(pres, stack, { x: x + 0.20, y: y + 0.20, size: 0.47, iconName, iconColor: HEX[tone], bgColor: HEX[`${tone}Tint`] });
    label(stack, title, x + 0.80, y + 0.21, w - 1.00, 0.44, 18, { bold: true });
    label(stack, details.map((text, i) => ({ text, options: { bullet: true, breakLine: i < details.length - 1 } })),
      x + 0.22, y + 0.82, w - 0.44, 1.40, 14, { paraSpaceAfter: 5, color: HEX.slateDark });
  });

  stack.addNotes(`0:30. We train the compact YOLOv8n model in PyTorch and export it to ONNX for CPU inference. The offline release targets Raspberry Pi 4 and 5 on ARM64 with Python 3.13. We verify the release files against a SHA-256 manifest and check the counter with automated tests and human-reviewed reference events.`);

  const snapshots = openSlide("CONTENT_TINTED", "Snapshots", "08 · PROTOTYPE SNAPSHOTS",
    "Live Vision HUD & Role-Scoped BusFlow Portals", "emerald");

  const captures = [
    ["fig_19a_rgb_tracking.png", "RGB Head Tracking\n& Doorway HUD", "Head boxes, IDs and trails. The BusFlow HUD displays the counts."],
    ["fig_20b_passenger_tracking.png", "Passenger Live\nTracking", "Route polyline and Qamruddin Nagar stop. ETA displays N/A."],
    ["fig_20c_driver_dashboard.png", "Driver Console", "Occupancy adjustment and SOS. Remove is disabled at zero."],
    ["fig_20d_authority_fleet_map.png", "Authority Fleet\nMap", "Multiple bus markers with freshness and telemetry context."]
  ];
  captures.forEach(([file, title, caption], index) => {
    const x = 0.55 + (index % 2) * 6.24;
    const y = 1.47 + Math.floor(index / 2) * 2.76;
    const relativePath = `ppt/assets/crops/${file}`;
    const asset = assetsByRel[relativePath];
    if (!asset) throw new Error(`Missing slide asset: ${relativePath}`);

    ds.addCard(pres, snapshots, { x, y, w: 5.98, h: 2.54 });
    const imageBox = ds.fitImageBox(asset.width_px, asset.height_px, x + 0.14, y + 0.14, 4.02, 2.26);
    snapshots.addImage({ path: asset.path, ...imageBox });
    snapshots.addShape(pres.ShapeType.rect, {
      ...imageBox, line: { color: HEX.border, width: 0.75 }
    });
    const titleHeight = title.includes("\n") ? 0.50 : 0.25;
    label(snapshots, title, x + 4.25, y + 0.17, 1.63, titleHeight, 14.5, { bold: true, valign: "top" });
    label(snapshots, caption, x + 4.25, y + 0.22 + titleHeight, 1.63, 1.30, 11.5, { color: HEX.slateDark, valign: "top" });
  });

  snapshots.addNotes(`0:35. These captures show what each role can see or do in the prototype. The doorway HUD shows tracked heads and the running count. The passenger can see the route and stop even when the ETA is unavailable. The driver can adjust occupancy, with Remove disabled at zero. The authority map shows multiple buses and indicates how fresh their telemetry is.`);
}

module.exports = { buildSlides };
