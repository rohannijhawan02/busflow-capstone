const SECTION = "Outcomes & Team";

function addText(slide, content, options) {
  slide.addText(content, {
    fontFace: "Calibri",
    margin: 0,
    valign: "mid",
    isTextBox: true,
    ...options
  });
}

function addDeliverables(pres, assetsByRel, ds) {
  const { HEX } = ds;
  const slide = pres.addSlide({ masterName: "CONTENT_LIGHT", sectionTitle: SECTION });
  ds.addSlideHeader(pres, slide, "13 · DELIVERABLES", "Key Highlights & Deliverables",
    "Key Project Deliverables, Schedule Execution & Future Scope");

  const deliverables = [
    {
      title: "Edge Counter & ARM64 Release",
      detail: "Locked v6 ONNX, calibrated gate, SHA-256-verified 11-wheel offline ZIP, and count-only MQTT.",
      icon: "camera", tone: "teal"
    },
    {
      title: "ETA & Backend Contracts",
      detail: "GNSS and Delhi OTD specifications, a dual-Kalman pace engine, and versioned snapshot and occupancy contracts.",
      icon: "activity", tone: "blue"
    },
    {
      title: "BusFlow Portals & Verification",
      detail: "Build-verified Passenger, Driver and Authority React/Leaflet apps, 83/83 passing tests, and ONNX crossing parity.",
      icon: "check-circle-2", tone: "emerald"
    }
  ];

  const x = 0.55;
  const w = 6.29;
  deliverables.forEach(({ title, detail, icon, tone }, index) => {
    const y = 1.81 + index * 1.33;
    ds.addCard(pres, slide, { x, y, w, h: 1.08 });
    ds.addIconBadge(pres, slide, {
      x: x + 0.19, y: y + 0.18, size: 0.48,
      iconName: icon, iconColor: HEX[tone], bgColor: HEX[`${tone}Tint`]
    });
    addText(slide, title, {
      x: x + 0.82, y: y + 0.12, w: 5.23, h: 0.28,
      fontSize: 18, bold: true, color: HEX.navy
    });
    addText(slide, detail, {
      x: x + 0.82, y: y + 0.44, w: 5.23, h: 0.49,
      fontSize: 14, color: HEX.slateDark
    });
  });

  ds.addCard(pres, slide, {
    x, y: 5.80, w, h: 0.89, fill: HEX.tealTint, border: HEX.tealBorder,
    shadow: false, radius: 0.15
  });
  addText(slide, "Future Horizon", {
    x: x + 0.19, y: 5.88, w: w - 0.38, h: 0.22,
    fontSize: 12.5, bold: true, color: HEX.navy
  });
  addText(slide, "Multi-door sync, TensorRT/NPU,\nConvLSTM/GNN ETA, and mounted field validation.",
    { x: x + 0.19, y: 6.12, w: w - 0.38, h: 0.48, fontSize: 14, color: HEX.slateDark });

  const schedulePath = "ppt/assets/crops/fig_01_gantt_updated.png";
  const schedule = assetsByRel[schedulePath];
  const frameW = 5.75;
  const fitted = ds.fitImageBox(schedule.width_px, schedule.height_px, 0, 0, frameW - 0.24, 4.30);
  const frameH = fitted.h + 0.58;
  ds.addFramedImage(pres, slide,
    { path: schedule.path, width: schedule.width_px, height: schedule.height_px },
    { x: 7.03, y: 1.81 + (4.88 - frameH) / 2, w: frameW, h: frameH },
    "12-Activity Project Schedule (March–December 2026)");

  slide.addNotes("0:35. We delivered a locked v6 edge counter in a hash-verified offline ARM64 package and specified the ETA and backend contracts. One Vite production build covered Passenger, Driver and Authority. All 83 tests passed, and crossing events matched on the reference clip. The schedule shows the handoffs from March to December. Mounted field validation is the next step.\n\nFor questions: see report §§1.9, 3.3, 5.7 and 6.1–6.4 for the wheelhouse, telemetry, pace estimation and future multi-door work.");
}

function addLearnings(pres, ds) {
  const { HEX } = ds;
  const slide = pres.addSlide({ masterName: "CONTENT_TINTED", sectionTitle: SECTION });
  ds.addSlideHeader(pres, slide, "14 · LEARNINGS", "Professional & Technical Learning",
    "Engineering Challenges, Core Subjects & COE–ECE Collaboration", "blue");

  const columns = [
    {
      title: "Challenges &\nLimitations", icon: "alert-triangle", tone: "amber",
      items: [
        "Mixed head/body labels and narrow-gate misses",
        "Exact duplicates removed in v7; source-video groups remain across splits (sequence-disjoint validation is future work)",
        "ARM64 CPython 3.13 ABI wheelhouse",
        "React peer dependency mismatch",
        "Specified shared count and capacity units (v2 contract)",
        "Approximate OTD timings; principal file list omits shapes.txt"
      ]
    },
    {
      title: "Core Subjects\nApplied", icon: "book-open", tone: "blue",
      items: [
        "Computer Vision & DL — YOLOv8n, ByteTrack and Bayesian density",
        "Embedded Systems & IoT — Pi CSI/USB, GNSS and MQTT",
        "Software Engineering & Networks — parity harnesses, Socket.IO and REST",
        "DBMS & Estimation — PostgreSQL/Redis, metric matching and Kalman pace"
      ]
    },
    {
      title: "Interdisciplinary\nCOE–ECE Synergy", icon: "users", tone: "teal",
      items: [
        "Camera mounting and geometry set the bounds for gate calibration.",
        "Vision annotations, event traces and runtime ABI requirements guided packaging.",
        "Transit dwell and stop semantics shaped telemetry timestamps and capacity contracts."
      ]
    }
  ];

  columns.forEach(({ title, icon, tone, items }, index) => {
    const x = 0.55 + index * 4.16;
    const y = 1.81;
    ds.addCard(pres, slide, { x, y, w: 3.91, h: 4.88, border: HEX[`${tone}Border`] });
    ds.addIconBadge(pres, slide, {
      x: x + 0.22, y: y + 0.24, size: 0.58,
      iconName: icon, iconColor: HEX[tone], bgColor: HEX[`${tone}Tint`]
    });
    addText(slide, title, {
      x: x + 0.96, y: y + 0.16, w: 2.73, h: 0.75,
      fontSize: 20, bold: true, color: HEX.navy
    });
    const bullets = items.map((item, itemIndex) => ({
      text: item,
      options: { bullet: true, breakLine: itemIndex < items.length - 1 }
    }));
    addText(slide, bullets, {
      x: x + 0.23, y: y + 1.06, w: 3.44, h: 3.55,
      fontSize: index === 0 ? 14 : 15, color: HEX.slateDark, paraSpaceAfter: 9, valign: "top"
    });
  });

  slide.addNotes("0:30. Camera placement shaped the doorway gate, and the model comparison taught us to check how the data was split. We removed exact duplicates in v7. Related frames from the same source videos still appear across splits, so validation on separate source videos is future work.\n\nFor questions: see report §§7.1–7.3 for the ARM64 wheelhouse, React dependencies, ETA provenance and the occupancy contract.");
}

function addTeam(pres, ds) {
  const { HEX } = ds;
  const slide = pres.addSlide({ masterName: "CONTENT_LIGHT", sectionTitle: SECTION });
  ds.addSlideHeader(pres, slide, "15 · TEAM ROLES", "Individual Roles & Learning Outcomes",
    "Individual Contributions & Learning Outcomes (CPG 2026-50)");

  const members = [
    {
      name: "Yash Agarwal", id: "102306045", initials: "YA", tone: "teal",
      role: "Edge Computer Vision & Density Research",
      contribution: "Audited labels, compared models and handed over the locked v6 checkpoint, gate profile and event reference.",
      outcome: "Annotation design, controlled replay and evidence-driven release selection."
    },
    {
      name: "Rohan Nijhawan", id: "102303203", initials: "RN", tone: "blue",
      role: "Raspberry Pi ARM64 Packaging & GNSS/MQTT",
      contribution: "Maintained the offline release and camera checks, and defined the device handoff for GNSS fixes and count deltas.",
      outcome: "ABI-compatible packaging, camera calibration and timestamped telemetry."
    },
    {
      name: "Manthan Jain", id: "102353005", initials: "MJ", tone: "amber",
      role: "Backend/ETA Architecture & Delhi OTD Integration",
      contribution: "Coordinated the team and specified feed ingestion, route matching and ETA states.",
      outcome: "GTFS-RT/static integration, metric matching, Kalman pace and ETA provenance."
    },
    {
      name: "Piyush Raj", id: "102303618", initials: "PR", tone: "emerald",
      role: "BusFlow React/Leaflet Frontend, Testing & Documentation",
      contribution: "Maintained Passenger, Driver and Authority UIs, verified the Vite build and consolidated test and report evidence.",
      outcome: "Role-scoped portal engineering, build verification and validation reporting."
    }
  ];

  members.forEach(({ name, id, initials, tone, role, contribution, outcome }, index) => {
    const x = 0.55 + (index % 2) * 6.24;
    const y = 1.81 + Math.floor(index / 2) * 2.57;
    const w = 5.99;
    slide.addShape(pres.ShapeType.roundRect, {
      x, y, w, h: 2.31, rectRadius: 0.08,
      fill: { color: HEX.navyMid }, line: { color: HEX.navyMid, width: 0 },
      shadow: ds.freshShadow(0.12)
    });
    slide.addShape(pres.ShapeType.ellipse, {
      x: x + 0.21, y: y + 0.20, w: 0.58, h: 0.58,
      fill: { color: HEX[`${tone}Border`] }, line: { color: HEX[`${tone}Border`], width: 0 }
    });
    addText(slide, initials, {
      x: x + 0.21, y: y + 0.20, w: 0.58, h: 0.58, align: "center",
      fontSize: 15, bold: true, color: HEX.navy
    });
    addText(slide, [
      { text: name, options: { fontSize: 20, bold: true, color: HEX.white } },
      { text: `  (${id})`, options: { fontSize: 13, color: HEX.border } }
    ], {
      x: x + 0.94, y: y + 0.16, w: 4.83, h: 0.33, fontSize: 20
    });
    addText(slide, role, {
      x: x + 0.94, y: y + 0.52, w: 4.83, h: 0.44, valign: "top",
      fontSize: 13.5, bold: true, color: HEX[`${tone}Border`]
    });
    addText(slide, contribution, {
      x: x + 0.21, y: y + 1.00, w: w - 0.42, h: 0.49, valign: "top",
      fontSize: 14, color: HEX.white
    });
    addText(slide, [
      { text: "Learning outcome:  ", options: { bold: true, color: HEX[`${tone}Border`] } },
      { text: outcome }
    ], {
      x: x + 0.21, y: y + 1.60, w: w - 0.42, h: 0.50, valign: "top",
      fontSize: 14, color: HEX.white
    });
  });

  slide.addNotes("0:40. Yash selected the v6 release using replay evidence and handed over the gate profile. Rohan packaged the offline ARM64 release and defined device telemetry. Manthan specified how Delhi OTD feeds become route matches and ETA states. Piyush maintained the three role-specific portals and consolidated the build and validation evidence. Thank the panel and invite questions.\n\nFor questions: Table 15 in §7.5 records the individual contributions.");
}

function buildSlides(pres, assetsByRel, ds) {
  pres.addSection({ title: SECTION });
  addDeliverables(pres, assetsByRel, ds);
  addLearnings(pres, ds);
  addTeam(pres, ds);
}

module.exports = { buildSlides };
