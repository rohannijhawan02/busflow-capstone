export const speakerNotes = [
  {
    slide: 1,
    title: "Title Slide — The Fake-Out & Paper-Tear Breakthrough",
    timing: "0:00 – 0:40",
    paragraphs: [
      "Welcome to CPG 2026-50's capstone presentation: BusFlow — Smart Bus Monitoring and Camera-Based Occupancy Intelligence System.",
      "Just like urban bus commuters stuck staring at static 2009 timetables, we broke out of static slides into an interactive 3D transit world built purely with Three.js, GLSL shaders, Rough.js, and Web Audio.",
      "Our team — Yash Agarwal, Rohan Nijhawan, Manthan Jain, and Piyush Raj — under Dr. Sumit Kumar Aggarwal and Dr. Jyoti Maggu at TIET Patiala, solved three linked problems: onboard occupancy, bus-specific ETA, and 3-role sync."
    ]
  },
  {
    slide: 2,
    title: "Table of Contents — The Unfolding Crayon Transit Map",
    timing: "0:40 – 1:15",
    paragraphs: [
      "Our journey unfolds across 6 transit stops covering all 17 slides: Stop 01 covers commute chaos, scope & objectives; Stop 02 examines existing roadblocks & literature gaps.",
      "Stop 03 opens the 4-layer architecture & technology decisions; Stop 04 peels open the roof for our overhead RGB doorway vision sandbox.",
      "Stop 05 races our route-constrained dual Kalman ETA and 3-role BusFlow sync; Stop 06 inspects verified benchmarks, deliverables, post-mortem lessons, and our live Raspberry Pi launchpad."
    ]
  },
  {
    slide: 3,
    title: "Background — The Domino Effect of Blind Transit",
    timing: "1:15 – 2:00",
    paragraphs: [
      "On Indian urban corridors, riders at a stop face two blind questions: when will the next bus actually reach me, and is there space to board?",
      "As rush-hour dwell grows, an overloaded lead bus slows down while the following bus catches up — creating propagating bus bunching and long empty headways.",
      "Drivers cannot tally doorway surges manually, and Authorities monitoring 5,700+ Delhi OTD markers have location pins without load or dwell context."
    ]
  },
  {
    slide: 4,
    title: "Scope & Utility — The Cyan Telemetry Awakening",
    timing: "2:00 – 2:45",
    paragraphs: [
      "BusFlow connects all three actors with one privacy-safe edge camera and GPS stream. Only compact ~200-byte JSON count deltas leave the bus; raw video never touches the uplink.",
      "In Scope: YOLOv8n + ByteTrack doorway counting, GNSS + Delhi OTD ingestion, metric map-matching + dual Kalman ETA, and our 3-role React/Leaflet portals.",
      "Out of Scope: fare gates, continuous cloud video streaming, biometric passenger tracking, and automated dispatch override."
    ]
  },
  {
    slide: 5,
    title: "Objectives — The Four Origami Checkpoint Gates",
    timing: "2:45 – 3:30",
    paragraphs: [
      "Our seven project objectives map into four core engineering gates: Gate 1 (O3) trains a head-only YOLOv8n + ByteTrack + finite doorway state machine.",
      "Gate 2 (O1–O2) normalizes GNSS & Delhi OTD fixes into a route-constrained Time + Spatial Kalman ETA with explicit fallback provenance.",
      "Gate 3 (O5–O6) unifies NestJS contracts and the 3-role BusFlow portals; Gate 4 (O4 & O7) packages offline ARM64 ONNX for Raspberry Pi and passes 83 automated tests."
    ]
  },
  {
    slide: 6,
    title: "Literature Survey (Part 1) — Three Roadblocks",
    timing: "3:30 – 4:15",
    paragraphs: [
      "Lane 1 (Counting Sensors): IR beams miss side-by-side boarding, cloud video chokes on mobile drops, and generic person YOLO confuses bags with covered heads.",
      "Lane 2 (Generic ETA): Car Maps APIs ignore bus stop dwell; deep sequence models like ConvLSTM (Petersen 2019) or Delhi CNN/LSTM (Paliwal 2019) require deep route history that cold-start fleets lack.",
      "Lane 3 (Silos): Existing tools like OneBusAway or Chartr separate rider views, crew tools, and agency freshness — causing unit mismatches like 25% vs 25/50."
    ]
  },
  {
    slide: 7,
    title: "Literature Survey (Part 2) — Gap Matrix & Bridge",
    timing: "4:15 – 4:50",
    paragraphs: [
      "Follow the five rows for retrofit, crowding and occlusion, dwell-aware ETA, external services, and access across all three roles.",
      "The six boardings came from one reviewed clip. The report specifies the route-constrained dual-Kalman ETA and versioned snapshots. All three portals built."
    ]
  },
  {
    slide: 8,
    title: "System Architecture — Living 3-Tier Paper Circuit",
    timing: "4:50 – 5:45",
    paragraphs: [
      "On the bus, the camera feeds the head detector, tracker, and doorway gate. Frames stay onboard. The counter publishes directional counts and occupancy as numeric JSON over configured MQTT or stdout.",
      "In the backend design, onboard GNSS and authorized Delhi OTD fixes supply the route matcher and two Kalman filters. The MQTT bridge feeds the occupancy field of the shared snapshot.",
      "The snapshot design keeps independent position and occupancy timestamps over REST and Socket.IO. Passenger, Driver, and Authority portals are built. Setu handles identity on a separate path."
    ]
  },
  {
    slide: 9,
    title: "Techniques & Tools — Stencil X-Ray Loupe (ADRs)",
    timing: "5:45 – 6:30",
    paragraphs: [
      "Sweep the lens over the four layers. The built doorway counter uses a 416-pixel head detector in ONNX Runtime, ByteTrack-style association and a calibrated finite gate. The raw frames stay on the bus.",
      "The ETA design uses a temporal Kalman filter for along-route progress and speed and a spatial filter for link pace. Ordered stop tracking handles dwell. Schedule fallback preserves the source of an estimate.",
      "The documented NestJS and PostgreSQL design shares a versioned snapshot between REST and Socket.IO. The built React and TypeScript app provides Passenger, Driver and Authority views, with Setu for hosted identity flows."
    ]
  },
  {
    slide: 10,
    title: "Most Relevant Snapshots — Crayon-to-Reality",
    timing: "6:30 – 7:15",
    paragraphs: [
      "Passenger tracking shows bus DL51EV4391 on Route 264. The ETA reads N/A in this capture. The driver view shows the ordered stops, capacity and count adjustment, and the emergency button.",
      "The authority map reports 5,716 live vehicle markers and zero stale at the time of capture. That figure describes the saved screen.",
      "The overhead doorway example shows the inward arrow, the cyan gate and the trail for track 42. The inset is the optional research density overlay. Press H for the Pi deployment diagram and hold Z to inspect details in the print."
    ]
  },
  {
    slide: 11,
    title: "Methodology: Edge Vision & Occlusions",
    timing: "7:15 – 8:20",
    paragraphs: [
      "The overhead camera looks at a calibrated finite doorway strip. The pilot requires an observed origin, evidence of gate traversal, and two observed far-side confirmations. Predicted track positions can preserve continuity during an occlusion.",
      "The three scenarios are scripted illustrations. On Windows, the packaged v6 ONNX replay matched the six reviewed boardings on the reference clip. The annotation audit corrected a bag-versus-head label near the passenger wearing a red dupatta.",
      "F shows the optional research density overlay. The Raspberry Pi profile uses discrete v6 ONNX head tracks and the doorway rule for directional counts. C pauses or steps one simulated frame for discussion."
    ]
  },
  {
    slide: 12,
    title: "Methodology: Route-Constrained Dual Kalman ETA",
    timing: "8:20 – 9:15",
    paragraphs: [
      "The illustrated race compares two arithmetic examples. A motion-only estimate skips the intermediate stop dwell. The time-distance wall shows that dwell as a horizontal section at Stop B.",
      "Algorithm 3 maps GNSS fixes onto directed route edges and estimates progress and speed with a time-domain Kalman filter. An ordered stop tracker separates arrival, dwell, and departure. A spatial pace Kalman filter then estimates running time across links.",
      "The forecast adds remaining running time and intervening stop dwell, with live, degraded_live, schedule, or unavailable provenance. Field arrival error remains to be measured."
    ]
  },
  {
    slide: 13,
    title: "Interface & 3-Role Workflow Sync",
    timing: "9:15 – 10:00",
    paragraphs: [
      "The local walkthrough shows a driver adjusting the occupancy count. The Driver page posts a one-person delta. The portals use the returned row, bus:update, or REST refresh according to their implemented views.",
      "Passenger tracking polls every five seconds and prints the raw occupancy value with a percent sign. Driver displays the count against 50. The report defines a shared count-and-capacity contract to resolve the mismatch.",
      "The Driver emergency control opens the dialer and separately posts an alert. Authority subscribes to alert:emergency and can inspect alerts alongside its fleet and freshness views."
    ]
  },
  {
    slide: 14,
    title: "Working, Results & Performance Analysis",
    timing: "10:00 – 10:50",
    paragraphs: [
      "Manual review identified six boardings on the reference clip. The final v6 PyTorch and packaged ONNX runs both counted six IN and agreed on all six event frames. The empty control gave zero events and the reversed clip gave six OUT. Image mAP50 compares v6 and v7 within each test set.",
      "One Windows i7-12700H run of packaged ONNX recorded 10.71 processing FPS and 9.22 end-to-end FPS. The report records 83 tests passed in 4.67 seconds. Mounted Pi throughput and thermals, and camera-to-UI latency, remain unmeasured.",
      "The ETA panels compare methods within each published study. The stylus traces the same illustrative run and stop-dwell example as Slide 12. BusFlow field arrival MAE and RMSE remain unmeasured."
    ]
  },
  {
    slide: 15,
    title: "Key Highlights & Deliverables",
    timing: "10:50 – 11:20",
    paragraphs: [
      "These kits follow the four showcase gates from Slide 5. The report has seven objectives under those gates. Gate 1 (O3) is the doorway counter with head detection, tracking and a calibrated crossing rule.",
      "Gate 2 (O1–O2) is the dual-source location contract and specified Kalman ETA pipeline. Gate 3 (O5–O6) is the build-verified three-role client and the documented central service contracts.",
      "Gate 4 (O4 and O7) is the offline ARM64 release, calibration runbook and 83-test verification suite. The handover card's QR contains offline repository paths. The mounted acceptance run remains pending."
    ]
  },
  {
    slide: 16,
    title: "Professional & Technical Learning",
    timing: "11:20 – 11:45",
    paragraphs: [
      "The annotation audit corrected a bag labeled as a head. Doorway replay helped validate crossing behavior. Even after exact deduplication, 66 train/test source-video groups remained shared, which is why future transfer checks should hold out entire recordings.",
      "In the ETA design, ordered stop events separate dwell from running pace. The handoff needs trip and stop identity, observation time and ETA source. The occupancy field discrepancy shaped the proposed count and capacity contract.",
      "The ARM64 wheelhouse was built for the Pi's OS and Python ABI. The packaged ONNX export matched the PyTorch crossing frames in the Windows host replay. Mounted field acceptance remains pending."
    ]
  },
  {
    slide: 17,
    title: "Individual Roles & Live Demo Launchpad",
    timing: "11:45 – 12:15",
    paragraphs: [
      "Yash owns Raspberry Pi deployment, camera and device connectivity, plus the Driver portal. Rohan owns the full person-detection and doorway-counting module, plus the Passenger portal. Manthan owns ETA and route matching, plus the database design. Piyush owns testing and evaluation, plus the Authority portal.",
      "Each member reviewed five papers listed in Table 2 of the report. The four members share requirements, architecture, integration, report, slides and demonstration work equally.",
      "The final pass opens Q&A. Press L to toggle the launchpad and jump to the architecture, doorway replay, ETA or results. A local camera preview is optional. The Pi setup guide is available through the handover paths."
    ]
  }
];
