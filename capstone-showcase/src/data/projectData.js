/**
 * Verified project data strictly audited from S:\Bus_new codebase and final report (CPG 2026-50).
 * ZERO FABRICATION: Any unmeasured field metric is explicitly marked '[TODO: VERIFY]'.
 */

export const architectureDetails = [
  {
    title: 'Onboard edge',
    subtitle: 'Raspberry Pi 4/5 target · Onboard vision and independent GNSS',
    summary: 'Count intervals and GNSS fixes have independent measurement times.',
    sections: [
      ['Edge privacy boundary', 'Overhead camera frames stay on the bus. The Pi target runs the head-only YOLOv8n detector with ONNX Runtime.'],
      ['Doorway events', 'A ByteTrack-style tracker follows heads. The calibrated gate confirms entries and exits and updates the local count.'],
      ['Count telemetry', 'The counter emits 1 Hz JSON with entries, exits, net delta, and occupancy. MQTT uses bus/door/counts at QoS 0, unretained. Broker setup failure falls back to stdout.'],
      ['Separate GNSS uplink', 'Timestamped fixes use authenticated HTTPS at /telemetry/gps. The GNSS design buffers fixes during outages, independently of camera inference.'],
    ],
  },
  {
    title: 'Central design',
    subtitle: 'NestJS · PostgreSQL for durable records · Redis cache optional',
    summary: 'Location and route evidence drive ETA. Counts join the snapshot through the occupancy path.',
    sections: [
      ['Occupancy bridge', 'The specified MQTT-to-HTTP bridge posts the count interval to /telemetry/occupancy with bus identity and measurement time.'],
      ['Position and route inputs', 'Onboard GNSS and Delhi OTD VehiclePositions are separate sources. Static GTFS provides routes, trips, and ordered stops.'],
      ['Route-constrained ETA', 'Metric map matching feeds temporal Kalman for progress and speed. Spatial Kalman estimates link pace. The stop tracker separates dwell from running time.'],
      ['Versioned bus snapshot', 'REST and Socket.IO share one revision. Occupancy, position, and ETA retain independent timestamps. ETA can be live, degraded live, schedule, or unavailable.'],
    ],
  },
  {
    title: 'BusFlow portals',
    subtitle: 'Built web app · React, TypeScript, Vite, Leaflet, and Socket.IO',
    summary: 'Driver count adjustments use a separate HTTP call.',
    sections: [
      ['Passenger', 'Search by stop pair or bus number. Follow the map, ETA, next stop, occupancy, and update age. The tracking view polls and listens for live updates.'],
      ['Driver', 'Select a bus, check its stop order and occupancy, submit manual count adjustments, or trigger an emergency alert.'],
      ['Authority', 'Monitor fleet positions, stale buses, hourly activity, and emergency alerts from the fleet dashboard.'],
      ['Separate identity flow', 'Role-based sign-in supports local credentials and hosted Setu DigiLocker or Aadhaar eKYC. The browser redirects and completes sign-in through the callback.'],
    ],
  },
];

export const projectData = {
  meta: {
    title: "Smart Bus Monitoring and Camera-Based Occupancy Intelligence System",
    shortTitle: "BusFlow",
    subtitle: "Edge Vision • Route-Constrained Kalman ETA • 3-Role Live Transit Platform",
    cpgGroup: "CPG 2026-50",
    teamCode: "GU9WR5G6",
    course: "UCS794 Capstone Project (BE Fourth Year — COE/ECE)",
    department: "Computer Science and Engineering Department",
    university: "Thapar Institute of Engineering and Technology, Patiala",
    date: "December 2026",
    mentor: "Dr. Sumit Kumar Aggarwal",
    mentorTitle: "Assistant Professor, CSED",
    coMentor: "Dr. Jyoti Maggu",
    coMentorTitle: "Assistant Professor, CSED",
    repoUrl: null,
    demoVideoUrl: null,
    liveFeedUrl: "", // Optional MJPEG/WebRTC Pi stream for Slide 17 Live Demo mode
  },

  team: [
    {
      id: "yash",
      name: "Yash Agarwal",
      rollNo: "102306045",
      role: "Raspberry Pi Hardware & Connectivity",
      subsystem: "vision",
      color: "#00B4D8",
      ownedModules: [
        "Pi deployment, camera, GNSS and MQTT connectivity",
        "Driver portal",
      ],
      learningOutcomes: [
        "Match the ARM64 release to the Pi OS and Python ABI.",
        "Set up camera capture and keep count and GNSS uplinks separate.",
      ],
      literatureRows: "1–3, 5, 15",
    },
    {
      id: "rohan",
      name: "Rohan Nijhawan",
      rollNo: "102303203",
      role: "Person Detection & Doorway Counting",
      subsystem: "vision",
      color: "#16A34A",
      ownedModules: [
        "Head data, model training, tracking and crossing logic",
        "Passenger portal",
      ],
      learningOutcomes: [
        "Audit head labels against source frames and train for the overhead view.",
        "Use observed tracks and the calibrated gate to confirm crossings.",
      ],
      literatureRows: "11–14, 20",
    },
    {
      id: "manthan",
      name: "Manthan Jain",
      rollNo: "102353005",
      role: "ETA & Route Matching",
      subsystem: "eta",
      color: "#F4C430",
      ownedModules: [
        "Delhi OTD feeds, map matching and Kalman ETA",
        "Database design",
      ],
      learningOutcomes: [
        "Constrain position fixes to approved route geometry.",
        "Estimate running pace and stop dwell separately.",
      ],
      literatureRows: "4, 6–8, 10",
    },
    {
      id: "piyush",
      name: "Piyush Raj",
      rollNo: "102303618",
      role: "Testing & Evaluation",
      subsystem: "validate",
      color: "#E63946",
      ownedModules: [
        "Automated tests, replay parity and benchmarks",
        "Authority portal",
      ],
      learningOutcomes: [
        "Compare model and runtime results against reviewed crossings.",
        "Verify the production build and record field acceptance gaps.",
      ],
      literatureRows: "9, 16–19",
    },
  ],

  assets: {
    tietLogo: "/showcase-assets/tiet_logo.png",
    doorwayClean: "/showcase-assets/fig_13_camera_frame_clean.png",
    doorwayGeometry: "/showcase-assets/fig_13_doorway_geometry_overlay.png",
    debugCountFrame: "/showcase-assets/debug_count_frame.jpg",
    visionTracking: "/showcase-assets/panel_vision_tracking.png",
    visionDensity: "/showcase-assets/panel_vision_density.png",
    passengerSearch: "/showcase-assets/panel_passenger_search.png",
    passengerTracking: "/showcase-assets/panel_passenger_tracking.png",
    driverDashboard: "/showcase-assets/panel_driver_dashboard.png",
    authorityMap: "/showcase-assets/panel_authority_map.png",
    detectorBenchmarks: "/showcase-assets/fig_15_detector_benchmarks.png",
    countTimeline: "/showcase-assets/fig_16_reference_count_timeline.png",
    densityTradeoffs: "/showcase-assets/fig_17_density_validation_tradeoffs.png",
    etaAndFpsSummary: "/showcase-assets/fig_18_transfer_and_fps_summary.png",
    systemArchitecture: "/showcase-assets/fig_02_system_architecture.png",
    deploymentDiagram: "/showcase-assets/fig_12_deployment_diagram.png",
    etaFlow: "/showcase-assets/fig_14_eta_map_matching_flow.png",
  },

  problemContext: {
    transitReality: [
      "Indian urban routes face mixed traffic, variable stop dwell, and unannounced bunching.",
      "Waiting riders face double uncertainty: when the bus arrives AND whether space exists to board.",
      "Delhi OTD omits shapes.txt and serves constant-speed stop schedules without onboard load.",
    ],
    actors: [
      { id: "passenger", label: "Passenger Blindspot", detail: "Sees only raw map pins or static timetables — no headway crowding context." },
      { id: "crew", label: "Driver / Conductor Blindspot", detail: "Manual tally fails during peak doorway surges; needs zero-distraction HMI & reconciliation." },
      { id: "authority", label: "Authority Blindspot", detail: "5,716+ Delhi OTD markers lack onboard load, dwell breakdown, and freshness telemetry." },
    ],
    scope: {
      inScope: [
        "Onboard RGB overhead head detection (YOLOv8n ONNX) + ByteTrack + finite doorway gate",
        "Privacy-safe JSON/MQTT count deltas + independent GNSS/Delhi OTD GTFS-RT ingestion",
        "Route-constrained metric map-matching + Time & Spatial Pace Kalman ETA with fallback modes",
        "Role-scoped BusFlow React 18 / Leaflet / Socket.IO portals (Passenger, Driver, Authority)",
      ],
      outOfScope: [
        "Automated fare collection / ticketing gates",
        "Continuous cloud video streaming or biometric passenger identification",
        "Automated physical fleet dispatch override",
      ],
      card: {
        privacyFlow: "ONBOARD VIDEO PROCESSING → JSON COUNT UPDATES VIA MQTT",
        inScope: [
          "YOLOv8n ONNX +\nByteTrack doorway counting",
          "GNSS + Delhi OTD\nGTFS-RT ingestion",
          "Map-matching +\nTime & Spatial Kalman ETA",
          "3-role BusFlow\nPassenger / Driver / Authority UI",
        ],
        outOfScope: [
          "Automated fare /\nticketing gates",
          "Continuous cloud video\nor biometrics",
          "Automated physical\nfleet override",
        ],
        utilityBadge: "₹0/req Map API Cost · Offline-First",
        deploymentTiers: ["Campus Shuttle", "City Fleet · 5,716 OTD", "National GTFS-RT"],
        phoneDisplay: "SIMULATED · ETA: 3m | 19 SEATS OK",
        busDisplay: "SIMULATED · 31/50",
        telemetryPill: "JSON COUNTS / MQTT",
      },
    },
  },

  objectives: [
    { id: "O1", short: "GNSS & OTD INGEST", title: "O1 · Dual-Source Location Ingestion", measure: "Architecture defined; Leaflet portals render normalized onboard GNSS & Delhi OTD positions." },
    { id: "O2", short: "KALMAN ETA ENGINE", title: "O2 · Route-Constrained Spatial Kalman ETA", measure: "Metric map-matching + [s,v] temporal KF + spatial pace KF + dwell/schedule fallback specified." },
    { id: "O3", short: "OVERHEAD EDGE CV", title: "O3 · Head-Only YOLOv8n + Doorway Counter", measure: "6/6 IN on video5.mp4 (frames 344–709), 0 empty events, 6/6 OUT reversed; v6 public mAP50 0.7665." },
    { id: "O4", short: "PI ARM64 PACKAGE", title: "O4 · Offline Pi Bundle & Parity", measure: "36-file SHA-256 manifest, 11 ARM64 wheels, 12.14 MB ONNX; PyTorch/ONNX parity + smoke test OK." },
    { id: "O5", short: "SERVER & BRIDGE", title: "O5 · NestJS / PG / Redis & MQTT Bridge", measure: "Contracts documented for /telemetry/gps, /telemetry/occupancy & versioned bus snapshots." },
    { id: "O6", short: "3-ROLE BUSFLOW", title: "O6 · Passenger, Driver & Authority UI", measure: "React 18 + Leaflet portals built cleanly with Vite 6.3.5 (8.31 s, 272.62 kB gzip JS)." },
    { id: "O7", short: "BENCHMARK & QA", title: "O7 · Audits, Replays & Automated Tests", measure: "83/83 automated pytest cases passed in 4.67 s; 10.71 proc / 9.22 end-to-end host FPS." },
  ],

  literatureCitations: [
    { lane: 1, key: "Redmon et al. 2016; Jocher 2023", focus: "YOLO / YOLOv8n", limitation: "Generic person detectors confuse torsos/bags at overhead doorways; requires head-only supervision." },
    { lane: 1, key: "Peng et al. 2018 (SCUT-HEAD)", focus: "Multiscale Head Detection", limitation: "Static surveillance benchmarks lack bus doorway straps, headwear & moving-vehicle domain shift (PMOF 2026)." },
    { lane: 1, key: "Zhang et al. 2022 (ByteTrack)", focus: "Two-Stage Tracking", limitation: "Maintains tracks via low-score boxes, but needs a finite doorway state machine to prevent U-turn false counts." },
    { lane: 1, key: "Ma et al. 2019; Li et al. 2018", focus: "Bayesian Loss / CSRNet Density", limitation: "Estimates crowd mass without directional IDs; strict density checks dropped 2/6 reversed exits." },
    { lane: 1, key: "Arthurs et al. 2022", focus: "Edge vs Cloud ITS", limitation: "Cloud video streaming fails under cellular drops and high airtime; pushes inference onto onboard Pi." },
    { lane: 2, key: "Vanajakshi 2009; Achar 2020", focus: "Spatial Kalman ETA", limitation: "Generic car Map APIs ignore stop dwell; Indian mixed traffic needs link pace + spatial residual decay." },
    { lane: 2, key: "Paliwal 2019; Petersen 2019; Kam 2024", focus: "CNN/LSTM/LightGBM ETA", limitation: "Deep sequence models need historical route archives (cold-start gap on newly instrumented buses)." },
    { lane: 2, key: "Newson & Krumm 2009", focus: "Map-Matching", limitation: "Raw nearest-point matching picks wrong branches without heading & along-route continuity." },
    { lane: 3, key: "OneBusAway; TransitClock; Chartr", focus: "Transit Platforms", limitation: "Separate rider, crew, and agency silos risk unit mismatches (25% vs 25/50) & stale-timestamp blindness." },
  ],

  architectureTiers: [
    {
      id: "edge",
      index: "01",
      name: "Edge vision",
      status: "Built doorway counter",
      chosen: "Head-only YOLOv8n ONNX · ByteTrack-style tracks · finite doorway gate",
      rejected: "Cloud video streaming · IR beam · full-body detector",
      why: "Onboard vision keeps raw frames local. Head tracks connect observed crossings to a directional count.",
      specs: ["416 × 416 model input", "CPU ONNX Runtime · 3 inference threads", "Two opposite-side confirmations", "MQTT count JSON at QoS 0"],
    },
    {
      id: "eta",
      index: "02",
      name: "Route-constrained ETA",
      status: "Documented ETA design",
      chosen: "Metric map matching · temporal Kalman · spatial pace Kalman",
      rejected: "Paid car-directions API / Route-history sequence model",
      why: "The design models stop dwell separately from link pace. A valid schedule supplies a fallback when live evidence is insufficient.",
      specs: ["Along-route distance and speed state", "Up to 10 s of coasting", "800 m spatial correlation length", "Live, degraded, schedule, unavailable"],
    },
    {
      id: "server",
      index: "03",
      name: "Core sync and storage",
      status: "Documented backend design",
      chosen: "NestJS · PostgreSQL · optional Redis · versioned bus snapshot",
      rejected: "Unversioned polling · one shared telemetry timestamp",
      why: "A revision lets the client reconcile REST and Socket.IO. Independent timestamps preserve the age of each measurement.",
      specs: ["MQTT-to-HTTP count bridge", "Independent GNSS and occupancy inputs", "Device session and sequence deduplication", "BusSnapshot v2 serving contract"],
    },
    {
      id: "ui",
      index: "04",
      name: "Three-role web app",
      status: "Built Passenger, Driver and Authority views",
      chosen: "React · TypeScript · Vite · Leaflet · Socket.IO",
      rejected: "Separate portal codebases · polling-only tracking",
      why: "Role-specific screens reuse one web app. Selected-bus tracking combines live messages with regular REST refreshes.",
      specs: ["Passenger tracking polls every 5 s", "Driver count adjustments and alerts", "Authority fleet map and stale status", "Setu DigiLocker and Aadhaar eKYC"],
    },
  ],

  snapshots: [
    {
      id: "passenger",
      title: "Passenger tracking",
      route: "/passenger & /passenger/track/:busId",
      image: "/showcase-assets/panel_passenger_tracking.png",
      caption: "DL51EV4391 · Route 264 · ETA unavailable in this capture",
      annotations: [
        { x: 0.49, y: 0.37, rx: 0.034, ry: 0.056, label: "Bus marker on the route map" },
        { x: 0.038, y: 0.77, rx: 0.032, ry: 0.050, label: "ETA shown as N/A" },
        { x: 0.688, y: 0.77, rx: 0.032, ry: 0.049, label: "Occupancy percentage" },
      ],
    },
    {
      id: "driver",
      title: "Driver dashboard",
      route: "/driver",
      image: "/showcase-assets/panel_driver_dashboard.png",
      caption: "DL51EV3847 · Route 1616 · Stop order and count controls",
      annotations: [
        { x: 0.88, y: 0.305, rx: 0.084, ry: 0.053, label: "First stop in the ordered list" },
        { x: 0.886, y: 0.762, rx: 0.052, ry: 0.055, label: "Occupancy count and capacity" },
        { x: 0.888, y: 0.946, rx: 0.092, ry: 0.030, label: "Emergency alert button" },
      ],
    },
    {
      id: "authority",
      title: "Authority fleet map",
      route: "/authority",
      image: "/showcase-assets/panel_authority_map.png",
      caption: "Delhi NCR fleet view · 5,716 live markers in this capture",
      annotations: [
        { x: 0.447, y: 0.073, rx: 0.091, ry: 0.029, label: "5,716 live and 0 stale at capture" },
        { x: 0.508, y: 0.613, rx: 0.072, ry: 0.121, label: "Vehicle markers around Delhi" },
        { x: 0.057, y: 0.269, rx: 0.049, ry: 0.038, label: "Live Map navigation" },
      ],
    },
    {
      id: "vision",
      title: "Edge vision and doorway gate",
      route: "bus_counter.cli · Pi ARM64",
      image: "/showcase-assets/panel_vision_tracking.png",
      caption: "Reviewed doorway clip · Head tracks and directional gate overlay",
      annotations: [
        { x: 0.550, y: 0.364, rx: 0.026, ry: 0.041, label: "Inward direction on the doorway gate" },
        { x: 0.660, y: 0.576, rx: 0.043, ry: 0.104, label: "Head track and trail for ID 42" },
        { x: 0.941, y: 0.077, rx: 0.049, ry: 0.056, label: "Research density overlay" },
      ],
    },
  ],

  piDeploymentReference: {
    id: "vision",
    title: "Raspberry Pi deployment plan",
    image: "/showcase-assets/fig_12_deployment_diagram.png",
    caption: "Project report diagram · Mounted Pi camera tests remain unverified",
  },

  visionBenchmarks: {
    publicSharedSourceGroups: 66,
    public216_640px: [
      { model: "Orig Head", precision: 0.708, recall: 0.623, mAP50: 0.677, mAP5095: 0.243 },
      { model: "v2", precision: 0.756, recall: 0.668, mAP50: 0.732, mAP5095: 0.286 },
      { model: "v4", precision: 0.7752, recall: 0.6904, mAP50: 0.7549, mAP5095: 0.2991 },
      { model: "v6 (Pilot)", precision: 0.7878, recall: 0.7064, mAP50: 0.7665, mAP5095: 0.3129 },
      { model: "v7 (Research)", precision: 0.7572, recall: 0.6917, mAP50: 0.753, mAP5095: 0.3034 },
    ],
    partB500_416px: [
      { model: "v6 (Pilot)", precision: 0.6683, recall: 0.5417, mAP50: 0.5729, mAP5095: 0.2093 },
      { model: "v7 (Research)", precision: 0.8137, recall: 0.7001, mAP50: 0.7874, mAP5095: 0.3904 },
    ],
    video5Crossing: {
      totalFrames: 1499,
      sourceFps: 25.02,
      manualTruthIn: 6,
      manualTruthOut: 0,
      narrowGateIn: 2,
      v5In: 5,
      earlyV6In: 7,
      finalV6PyTorchIn: 6,
      finalV6OnnxIn: 6,
      finalV6Frames: [344, 362, 421, 539, 646, 709],
      emptyControlEvents: 0,
      reversedControlOut: 6,
      v7In: 7,
    },
    densityMetrics: {
      main9FrameMAE: { neckEp17: 0.545, bayesianEp3: 0.589, bayesianEp7: 0.504 },
      empty5FrameFalseMass: { neckEp17: 0.159, bayesianEp3: 0.022, bayesianEp7: 0.0124 },
      frontal4FrameMAE: { neckEp17: 0.998, bayesianEp7: 1.104 },
    },
    throughputAndTests: {
      pytestPassed: 83,
      pytestTotal: 83,
      pytestDurationSec: 4.67,
      hostCpu: "Intel Core i7-12700H (Windows 11, ONNX Runtime 1.23.2, 3 threads)",
      onnxProcessingFps: 10.71,
      onnxEndToEndFps: 9.22,
      pytorchDensityFps: 2.39,
      cachedRecountFps: 1702.56,
      piArm64Wheels: 11,
      piHardwareFps: "[TODO: VERIFY]",
      viteBuildSec: 8.31,
      jsBundleGzipKb: 272.62,
    },
  },

  etaBenchmarks: {
    literatureComparison: [
      { study: "Petersen et al. (2019) · Hist Avg", metric: "MAE", valueSec: 193.8, display: "3.23 min" },
      { id: "copenhagen-lstm", study: "Petersen et al. (2019) · LSTM (15m)", metric: "MAE", valueSec: 148.8, display: "2.48 min" },
      { id: "copenhagen-convlstm", study: "Petersen et al. (2019) · ConvLSTM (15m)", metric: "MAE", valueSec: 119.4, display: "1.99 min" },
      { id: "delhi-lstm", study: "Paliwal & Biyani (2019) · Delhi R1 LSTM", metric: "MAE", valueSec: 38.59, display: "38.59 s" },
      { study: "Kam et al. (2024) · XGBoost", metric: "MAE", valueSec: 37.81, display: "37.81 s" },
      { id: "delhi-masked-cnn", study: "Paliwal & Biyani (2019) · Delhi R1 CNN", metric: "MAE", valueSec: 30.40, display: "30.40 s" },
      { study: "Kam et al. (2024) · LightGBM", metric: "MAE", valueSec: 30.07, display: "30.07 s" },
    ],
    busFlowFieldMae: "[TODO: VERIFY]",
    apiCostPerRequest: "₹0 / req (Zero Maps API)",
    kalmanSpecs: {
      stopArrivalRadiusM: 25,
      stopExitRadiusM: 40,
      spatialCorrelationM: 800,
      maxCoastSec: 10,
      gnssExpirySec: 15,
      otdExpirySec: 30,
    },
  },

  learnings: {
    technical: [
      {
        id: "T1",
        myth: "The detector and a narrow gate should work out of the box",
        lesson: "Audit what the boxes mark and verify directional events. The team corrected a bag label, widened the gate, and checked six reference boardings.",
      },
      {
        id: "T2",
        myth: "Route distance and speed are enough to predict arrivals",
        lesson: "Separate running pace from stop dwell. Constrain GPS to approved geometry and carry live or fallback provenance.",
      },
      {
        id: "T3",
        myth: "Different image files guarantee an independent test",
        lesson: "Hold out whole recordings for transfer tests. Byte-clean v6/v7 still shared 66 train/test source-video groups. Verify doorway events with replay controls.",
      },
    ],
    professional: [
      {
        id: "P1",
        myth: "Every view can interpret the occupancy field on its own",
        lesson: "Agree on count, optional capacity, and measurement time. The current portals showed one count as 25% for passengers and 25/50 for staff. The shared contract records those fields explicitly.",
      },
      {
        id: "P2",
        myth: "Teams can define the handoff after their modules are built",
        lesson: "Specify what crosses interfaces together. Transit informed trip and stop order. Telemetry and the portals needed observation time and ETA source.",
      },
      {
        id: "P3",
        myth: "A desktop pass guarantees a portable release",
        lesson: "Build for the target OS and Python ABI. The 11-wheel ARM64 bundle used checksum verification, then packaged ONNX matched the PyTorch event frames on Windows. Mounted acceptance remains pending.",
      },
    ],
  },

  hardwareRunbook: {
    wiring: [
      "Raspberry Pi 4/5 (ARM64 OS Lite Trixie, Python 3.13) + regulated 5V vehicle buck supply + cooling.",
      "Overhead USB RGB camera (index 0) or CSI ribbon camera (csi:0 via Picamera2) mounted above doorway.",
      "UART/USB GNSS receiver (WGS-84 via gpsd) + cellular/Wi-Fi uplink for HTTPS /telemetry/gps & MQTT.",
    ],
    commands: {
      install: "unzip bus-counter-raspberry-pi.zip && cd bus-counter-raspberry-pi && bash setup.sh",
      calibrate: "bash run.sh --source 0 --camera-size 1280 720 --camera-fps 15 --self-test --snapshot output/doorway.jpg",
      runLive: "bash run.sh --source 0 --camera-size 1280 720 --camera-fps 15 --config configs/camera.toml --events-csv output/first-run.csv",
      desktopReview: ".\\tools\\review_bus.ps1",
      stop: "Ctrl-C (gracefully flushes pending doorway count deltas to stdout/MQTT & finalizes CSV)",
    },
    troubleshooting: [
      "Camera mode mismatch -> require_frame_size=true fails loudly instead of shifting the calibrated door zone.",
      "MQTT broker unreachable -> MqttPublisher automatically falls back to StdoutPublisher JSON without losing counts.",
      "Pi CPU lag -> run --max-frames 300 to inspect end_to_end_fps and adjust inference_threads or capture FPS.",
    ],
  },
};
