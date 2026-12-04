function buildSlides(pres, assetsByRel, ds) {
  const { HEX, addSlideHeader, addCard, addIconBadge, fitImageBox, freshShadow } = ds;
  const { ellipse, roundRect } = pres.ShapeType;
  const left = 0.55;
  const width = 12.23;
  const gap = 0.3;
  const third = (width - 2 * gap) / 3;
  const half = (width - gap) / 2;
  const intro = "Introduction";
  const context = "Context & Objectives";

  function write(slide, value, x, y, w, h, style = {}) {
    slide.addText(value, {
      x, y, w, h, margin: 0, isTextBox: true, valign: "mid",
      fontSize: 14, color: HEX.slateDark, ...style
    });
  }

  function pill(slide, label, x, y, w, h, fill, color, fontSize = 12) {
    slide.addShape(roundRect, {
      x, y, w, h, rectRadius: h / 2,
      fill: { color: fill }, line: { type: "none" }
    });
    write(slide, label, x + 0.08, y, w - 0.16, h, {
      fontSize, bold: true, align: "center", color
    });
  }

  function icon(slide, x, y, iconName, tone, size = 0.55) {
    addIconBadge(pres, slide, {
      x, y, size, iconName, iconColor: HEX[tone], bgColor: HEX[`${tone}Tint`]
    });
  }

  pres.addSection({ title: intro });
  const cover = pres.addSlide({ masterName: "HERO_DARK", sectionTitle: intro });
  cover.background = { color: HEX.navy };
  for (const [shape, x, y, w, h, color, transparency] of [
    [ellipse, 8.95, 0.57, 3.62, 3.62, HEX.teal, 88],
    [ellipse, 10.5, 1.7, 2.24, 2.24, HEX.blue, 90],
    [roundRect, 8.42, 3.31, 3.92, 1.55, HEX.teal, 92]
  ]) {
    cover.addShape(shape, {
      x, y, w, h, rectRadius: shape === roundRect ? 0.72 : undefined,
      fill: { color, transparency }, line: { type: "none" }
    });
  }
  cover.addShape(roundRect, {
    x: left, y: 0.61, w: 4.2, h: 0.94, rectRadius: 0.15,
    fill: { color: HEX.white }, line: { type: "none" }, shadow: freshShadow(0.18)
  });
  const logo = assetsByRel["report/tiet_logo.png"];
  cover.addImage({
    path: logo.path,
    ...fitImageBox(logo.width_px, logo.height_px, 0.72, 0.72, 0.83, 0.72),
    altText: "Thapar Institute of Engineering and Technology logo"
  });
  write(cover, "Computer Science & Engineering · TIET, Patiala", 1.71, 0.71, 2.75, 0.72, {
    fontSize: 14, bold: true, color: HEX.navy
  });
  write(cover, "Smart Bus Monitoring and Camera-Based\nOccupancy Intelligence System",
    left, 1.83, 11.4, 1.46, { fontSize: 36, bold: true, color: HEX.white });
  cover.addShape(roundRect, {
    x: left, y: 3.58, w: 11.52, h: 0.58, rectRadius: 0.29,
    fill: { color: "153B43" }, line: { color: "25565D", width: 1 }
  });
  write(cover, [
    { text: "BusFlow", options: { color: HEX.tealBorder, bold: true } },
    { text: " · Edge Doorway Vision, Route-Constrained Spatial Kalman ETA & Role-Scoped Transit Portals" }
  ], 0.8, 3.58, 11.02, 0.58, { fontSize: 16, color: HEX.white });

  const coverRight = left + half + gap;
  for (const x of [left, coverRight]) {
    cover.addShape(roundRect, {
      x, y: 4.55, w: half, h: 2.32, rectRadius: 0.16,
      fill: { color: HEX.navyMid, transparency: 10 },
      line: { color: HEX.slateDark, width: 1 }, shadow: freshShadow(0.15)
    });
  }
  write(cover, "Student Team", 0.83, 4.78, 5.33, 0.35, {
    fontSize: 20, bold: true, color: HEX.white
  });
  write(cover, "CPG 2026-50 · BE 4th Year COE/ECE", 0.83, 5.2, 5.33, 0.27, {
    fontSize: 14, color: HEX.tealBorder
  });
  const students = [
    ["Yash Agarwal", "102306045"], ["Manthan Jain", "102353005"],
    ["Rohan Nijhawan", "102303203"], ["Piyush Raj", "102303618"]
  ];
  students.forEach(([name, id], index) => {
    const x = 0.83 + (index % 2) * 2.77;
    const y = 5.59 + Math.floor(index / 2) * 0.52;
    write(cover, name, x, y, 2.56, 0.25, { fontSize: 15, bold: true, color: HEX.white });
    write(cover, id, x, y + 0.25, 2.56, 0.2, { fontSize: 12, color: HEX.border });
  });
  write(cover, "Faculty Mentorship & Date", coverRight + 0.28, 4.78, 5.33, 0.35, {
    fontSize: 20, bold: true, color: HEX.white
  });
  write(cover, "Mentor: Dr. Sumit Kumar Aggarwal\nCo-Mentor: Dr. Jyoti Maggu",
    coverRight + 0.28, 5.34, 5.33, 0.7, { fontSize: 16, color: HEX.white, paraSpaceAfter: 5 });
  write(cover, "Assistant Professors, CSED · December 2026",
    coverRight + 0.28, 6.27, 5.33, 0.3, { fontSize: 14, color: HEX.border });
  cover.addNotes("0:20. Introduce BusFlow and acknowledge the student team and faculty mentors. The project combines doorway passenger counts with stop-specific arrival estimates so passengers and transit staff can act on the same fleet information.");

  const roadmap = pres.addSlide({ masterName: "CONTENT_LIGHT", sectionTitle: intro });
  addSlideHeader(pres, roadmap, "01 · ROADMAP", "Presentation Roadmap (11-Minute Overview)");
  const topics = [
    ["1–2", "0:40", "bus", "teal", "Title & roadmap", "Project introduction and presentation overview"],
    ["3–5", "1:30", "target", "teal", "Context & objectives", "Transit gaps, system scope and verification status"],
    ["6–7", "1:20", "book-open", "blue", "Literature survey", "Doorway vision, route matching and arrival prediction"],
    ["8–10", "1:45", "layers", "blue", "Architecture & prototype", "System design, tools and prototype snapshots"],
    ["11–14", "4:00", "activity", "teal", "Methods & results", "Doorway counting, ETA, integration and experiments"],
    ["15–17", "1:45", "award", "amber", "Deliverables & learning", "Release artifacts, takeaways and individual roles"]
  ];
  topics.forEach(([range, time, iconName, tone, title, summary], index) => {
    const x = left + (index % 3) * (third + gap);
    const y = 1.62 + Math.floor(index / 3) * 2.65;
    addCard(pres, roadmap, { x, y, w: third, h: 2.35, radius: 0.15 });
    icon(roadmap, x + 0.25, y + 0.24, iconName, tone);
    write(roadmap, `SLIDES ${range}`, x + 0.94, y + 0.33, 1.61, 0.28, {
      fontSize: 11, charSpacing: 0.7, bold: true, color: HEX.slateMuted
    });
    pill(roadmap, time, x + third - 1.01, y + 0.34, 0.75, 0.32, HEX.surfaceAlt, HEX.navy);
    write(roadmap, title, x + 0.25, y + 0.97, third - 0.5, 0.35, {
      fontSize: 19, bold: true, color: HEX.navy
    });
    write(roadmap, summary, x + 0.25, y + 1.42, third - 0.5, 0.63, { fontSize: 15, valign: "top" });
  });
  roadmap.addNotes("0:20. Start with the transit problem and project boundaries, then cover prior work and the architecture. Reserve four minutes for the doorway counter, the ETA method, integration and experimental evidence. Close with the release deliverables and team contributions.");

  pres.addSection({ title: context });
  const background = pres.addSlide({ masterName: "CONTENT_LIGHT", sectionTitle: context });
  addSlideHeader(pres, background, "02 · BACKGROUND", "Urban Bus Transit Gaps in Tier-2 Cities & Delhi OTD Case");
  addCard(pres, background, {
    x: left, y: 1.55, w: width, h: 2.05, fill: HEX.tealTint, border: HEX.tealBorder, shadow: false, radius: 0.15
  });
  icon(background, 0.81, 1.81, "bus", "teal", 0.58);
  write(background, "Why bus arrivals vary", 1.59, 1.82, 5.1, 0.36, {
    fontSize: 20, bold: true, color: HEX.navy
  });
  write(background, "Mixed traffic and variable stop dwell change travel times and headways. A GPS marker alone can leave the branch or direction unclear.",
    1.59, 2.29, 5.14, 0.96, { fontSize: 16, valign: "top" });
  icon(background, 7.07, 1.81, "map-pin", "teal", 0.58);
  write(background, "How the rollout scales", 7.85, 1.82, 4.62, 0.36, {
    fontSize: 20, bold: true, color: HEX.navy
  });
  write(background, "Start with one instrumented bus and expand route by route. Delhi OTD is the external position data integration case.",
    7.85, 2.29, 4.62, 0.96, { fontSize: 16, valign: "top" });
  const roles = [
    ["Passengers", "smartphone", "teal", "A timetable gives the planned arrival. A stop ETA and onboard count help riders decide when to leave and which bus to board."],
    ["Drivers", "user-check", "teal", "The live count helps drivers track onboard load. A manual correction can reconcile missed doorway events."],
    ["Transit Authority", "layout-dashboard", "blue", "Predicted arrivals, headways and GPS timestamps help staff distinguish delays, closely spaced buses and stale updates."]
  ];
  roles.forEach(([title, iconName, tone, summary], index) => {
    const x = left + index * (third + gap);
    addCard(pres, background, { x, y: 3.9, w: third, h: 2.45, radius: 0.15 });
    icon(background, x + 0.23, 4.15, iconName, tone);
    write(background, title, x + 0.94, 4.18, third - 1.13, 0.42, {
      fontSize: 19, bold: true, color: HEX.navy
    });
    write(background, summary, x + 0.23, 4.78, third - 0.46, 1.32, { fontSize: 16, valign: "top" });
  });
  write(background, "Evidence covers the problem rationale and prototype evaluation. Tier-2 wait-time impact remains unmeasured.",
    left, 6.52, width, 0.25, { fontSize: 11, color: HEX.slateMuted });
  background.addNotes("0:30. Distinguish scheduled arrival, observed location and predicted arrival at a particular stop. Mixed traffic and time spent at stops affect the forecast. Riders also need crowding information, drivers need a count they can correct, and authorities need fresh fleet observations. Delhi OTD provides the external data case. Tier-2 wait-time impact remains unmeasured.");

  const scope = pres.addSlide({ masterName: "CONTENT_TINTED", sectionTitle: context });
  addSlideHeader(pres, scope, "03 · SCOPE & UTILITY", "Four-Layer System Scope & Privacy-First Design");
  const layers = [
    ["1. Onboard Edge", "camera", "teal", "Raspberry Pi doorway vision tracks boarding and alighting. An independent GNSS path specifies timestamped vehicle fixes."],
    ["2. External Data & Identity", "shield-check", "emerald", "Authorized Delhi OTD GTFS-Realtime positions and a static GTFS catalog. Setu hosts DigiLocker/Aadhaar eKYC."],
    ["3. Central Server & Dual-KF ETA", "server", "teal", "NestJS and PostgreSQL with optional Redis. The design uses temporal and spatial Kalman filters to forecast stop ETA and joins occupancy by bus and run."],
    ["4. Role-Scoped Web Portals", "layout-dashboard", "blue", "Passengers search stops and track buses. Drivers correct counts and raise alerts. Authority staff view the fleet map and analytics."]
  ];
  layers.forEach(([title, iconName, tone, summary], index) => {
    const x = left + (index % 2) * (half + gap);
    const y = 1.55 + Math.floor(index / 2) * 2.08;
    addCard(pres, scope, { x, y, w: half, h: 1.78, radius: 0.15 });
    icon(scope, x + 0.25, y + 0.24, iconName, tone);
    write(scope, title, x + 0.99, y + 0.24, half - 1.23, 0.51, {
      fontSize: 19, bold: true, color: HEX.navy
    });
    write(scope, summary, x + 0.27, y + 0.86, half - 0.54, 0.75, { fontSize: 14, valign: "top" });
  });
  addCard(pres, scope, {
    x: left, y: 5.71, w: width, h: 1.09, fill: HEX.navyMid, border: HEX.navyMid, shadow: false, radius: 0.14
  });
  write(scope, "Count-only MQTT telemetry", 0.81, 5.84, 5.71, 0.29, {
    fontSize: 15, bold: true, color: HEX.tealBorder
  });
  write(scope, "Numeric counts and deltas keep bandwidth low and raw video onboard.",
    0.81, 6.17, 5.71, 0.48, { fontSize: 14, color: HEX.white, valign: "top" });
  write(scope, "Scope boundary", 6.91, 5.84, 5.55, 0.29, {
    fontSize: 15, bold: true, color: HEX.tealBorder
  });
  write(scope, "One calibrated doorway. Fare collection, automated dispatch and passenger ID are out of scope.",
    6.91, 6.17, 5.55, 0.48, { fontSize: 14, color: HEX.white, valign: "top" });
  scope.addNotes("0:30. Walk through the four layers from the bus to the web portals. Camera inference stays onboard and MQTT carries numeric counts and deltas. GNSS is independent of the camera, Delhi OTD supplies external vehicle observations, and Setu handles the hosted identity flow. The counting result assumes a single calibrated doorway and a starting load the operator knows or reconciles.");

  const objectives = pres.addSlide({ masterName: "CONTENT_LIGHT", sectionTitle: context });
  addSlideHeader(pres, objectives, "04 · OBJECTIVES", "Project Objectives & End-Semester Verification Status");
  const evidence = [
    ["Acquire onboard GNSS fixes and define shared ingestion with Delhi OTD.", "Architecture defined · map implemented", "blue"],
    ["Specify stop ETA with route matching, spatial Kalman pace, dwell and fallbacks.", "Algorithm specified & compared", "blue"],
    ["Train head-only RGB YOLOv8n and count crossings with ByteTrack-style tracking and a doorway state machine.", "Implemented & Benchmarked", "emerald"],
    ["Package the selected ONNX model and camera runtime for offline Raspberry Pi ARM64 installation.", "Packaged & Verified", "emerald"],
    ["Define NestJS/PostgreSQL services, optional Redis and position/count telemetry contracts.", "Contracts documented · client implemented", "blue"],
    ["Build Passenger, Driver and Authority workflows on shared fleet data.", "Implemented & Build-Verified", "emerald"],
    ["Evaluate data, video events, ONNX parity, host performance, package integrity and the frontend build.", "83/83 Automated Tests Passed", "emerald"]
  ];
  evidence.forEach(([objective, status, tone], index) => {
    const y = 1.44 + index * 0.78;
    const rowHeight = 0.63;
    const badgeSize = 0.4;
    const badgeY = y + (rowHeight - badgeSize) / 2;
    const statusHeight = 0.38;
    objectives.addShape(roundRect, {
      x: left, y, w: width, h: rowHeight, rectRadius: 0.12,
      fill: { color: HEX.surface }, line: { color: HEX.border, width: 0.8 }
    });
    objectives.addShape(ellipse, {
      x: 0.72, y: badgeY, w: badgeSize, h: badgeSize,
      fill: { color: HEX.teal }, line: { type: "none" }
    });
    write(objectives, `O${index + 1}`, 0.72, badgeY, badgeSize, badgeSize, {
      fontSize: 11, bold: true, color: HEX.white, align: "center"
    });
    write(objectives, objective, 1.3, y, 7.74, rowHeight, { color: HEX.navy });
    pill(objectives, status, 9.19, y + (rowHeight - statusHeight) / 2, 3.37, statusHeight, HEX[`${tone}Tint`],
      tone === "blue" ? "1D4ED8" : "047857", 11);
  });
  objectives.addNotes("0:30. Read the verification status alongside each objective. The GNSS architecture, ingestion contracts and ETA method are design and specification work, with the map visualization implemented and the ETA method compared structurally. The doorway detector was benchmarked, the ARM64 release package was verified, and the role portals passed the production build. The automated suite passed all 83 tests.");
}

module.exports = { buildSlides };
