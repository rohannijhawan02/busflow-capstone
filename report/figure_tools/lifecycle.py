"""Figures 9, 11 and 12: states, end-to-end workflow and deployment."""

from drawing import (
    AMBER, BLUE, CREAM, GRID, ICE, INK, LINE, MINT, MUTED, NAVY, PINK,
    ROSE, SLATE, TEAL, WHITE, Figure,
)


def states():
    f = Figure(9, "Trip, ETA and doorway states",
               "ETA provenance, stop service and crossing detection each maintain their own state.", 1280, 1076)
    f.panel(30, 151, 1220, 430, "(a) Bus / trip and ETA source lifecycle", BLUE, SLATE)
    f.text(53, 220, "ETA SOURCE", 15, BLUE, 700)
    eta_x = (184, 479, 780, 1080)
    for x, title, fill in zip(eta_x, ("live", "degraded_live", "schedule", "unavailable"),
                              (MINT, ICE, CREAM, WHITE)):
        f.node(x, 287, 180, 57, title, fill)
    labels = ["Less certain", "Live unusable", "No valid timetable"]
    for i, label in enumerate(labels):
        x, b = eta_x[i:i + 2]
        f.arrow((x + 90, 287), (b - 90, 287), style="blue")
        f.label((x + b) / 2, 271, label, 14, BLUE)
    f.arrow((1080, 316), (1080, 345), (184, 345), (184, 316), style="teal")
    f.line([(479, 316), (479, 345)], TEAL, 2)
    f.line([(780, 316), (780, 345)], TEAL, 2)
    f.label(632, 367, "Fresh, uniquely matched fix with usable pace references", 15, TEAL)
    f.arrow((184, 258.5), (184, 235), (780, 235), (780, 258.5), style="amber")
    f.label(484, 228, "Off-route / stale with applicable schedule", 14, AMBER)
    f.arrow((479, 316), (479, 332), (1080, 332), (1080, 316), style="amber")
    f.rect(768, 319, 197, 21, SLATE, None, 4)
    f.label(866, 334, "No usable live or schedule", 14, AMBER)
    f.arrow((1080, 258.5), (1080, 235), (780, 235), (780, 258.5), style="amber")
    f.label(939, 228, "Valid timetable resolves", 14, AMBER)

    f.line([(51, 384), (1229, 384)], GRID, width=1.3)
    f.text(53, 417, "ORDERED STOP OCCURRENCE", 15, BLUE, 700)
    for x, title in zip(eta_x, ("upcoming", "at_stop", "passed", "skipped")):
        f.node(x, 484, 180, 54, title, WHITE)
    f.arrow((274, 484), (389, 484), style="blue")
    f.label(331, 468, "Confirm service", 14, BLUE)
    f.arrow((569, 484), (690, 484), style="blue")
    f.label(629, 468, "Confirm departure", 14, BLUE)
    f.arrow((184, 457), (184, 441), (780, 441), (780, 457), style="blue")
    f.label(484, 434, "Credible pass-through", 14, BLUE)
    f.arrow((184, 511), (184, 538), (1080, 538), (1080, 511), style="amber")
    f.label(634, 558, "Verified skip · trip change resets the cursor to the new run", 15, AMBER)

    f.panel(30, 605, 1220, 392, "(b) Per-track doorway crossing state machine", TEAL, MINT)
    xs = (150, 382, 614, 849, 1110)
    labels = ("Origin unset", "Exterior A\norigin observed", "Buffer strip\ntraversed",
              "Interior B\ntwo observations", "Propose IN\nre-arm at B")
    for x, label in zip(xs, labels):
        f.node(x, 748, 174, 66, label, WHITE, TEAL)
    for x, b in zip(xs, xs[1:]):
        f.arrow((x + 87, 748), (b - 87, 748), style="teal")
    f.label(501, 703, "Observed strip entry or intersecting finite centerline", 15, TEAL)
    f.arrow((614, 781), (614, 804), (382, 804), (382, 781), style="amber")
    f.label(498, 827, "Same-side return cancels", 15, AMBER)
    for x, label in zip(xs, ("Propose OUT\nre-arm at A", "Exterior A\ntwo observations",
                            "Buffer strip\ntraversed", "Interior B\nnew origin", "")):
        if label:
            f.node(x, 882, 174, 62, label, WHITE, TEAL)
    for a, b in zip(xs[1:4], xs[:3]):
        f.arrow((a - 87, 882), (b + 87, 882), style="teal", dash=True)
    f.arrow((1110, 781), (1110, 882), (936, 882), style="teal", dash=True)
    f.label(1023, 867, "Reverse crossing", 15, TEAL)
    f.text(52, 969, "Only observed tracks advance. The same-side return rule applies in either direction. Optional density checks follow spatial proposals.",
           16, MUTED)
    f.legend(32, 1034, [("blue", "Trip or stop evidence", 245), ("teal", "Confident live / crossing", 268),
                       ("amber", "Fallback or cancelled crossing", 325),
                       ("teal-dashed", "Re-armed reverse path", 240)])
    return f


def procedural():
    f = Figure(11, "End-to-end procedural workflow",
               "Section 5.3.1  •  Acquisition, inference, publication and dashboard updates", 1270, 1030)
    f.panel(30, 150, 1210, 194, "Acquire the three input streams", NAVY, SLATE)
    f.card(53, 203, 360, 111, "Onboard camera",
           ["Preprocess → YOLOv8n ONNX → tracks", "Finite doorway gate → accepted IN / OUT",
            "1 s JSON to stdout or configured MQTT"], MINT, TEAL)
    f.card(455, 203, 360, 111, "Onboard GNSS",
           ["Read UART / USB fixes at about 1 Hz", "Timestamp, buffer and upload latest fix",
            "Authenticated HTTPS · every 3–5 s (design)"], ICE, BLUE)
    f.card(856, 203, 360, 111, "Delhi OTD and static GTFS",
           ["Fetch authorized VehiclePositions.pb", "Decode vehicle positions and fix times",
            "Activate the versioned GTFS catalog"], ICE, BLUE)
    f.panel(30, 415, 1210, 311, "Process inputs", NAVY, SLATE)
    f.card(53, 467, 360, 87, "Occupancy adapter",
           ["Separate POST /telemetry/occupancy", "Associate by bus and measurement time"], CREAM, AMBER, dash=True)
    f.card(53, 600, 360, 87, "Latest count by bus",
           ["Driver manual add / remove also writes here", "Join for display with its own freshness"], CREAM, AMBER)
    f.card(455, 467, 360, 87, "Normalize and arbitrate",
           ["Check event time, deduplicate and resolve", "vehicle, trip and directed route pattern"], ICE, BLUE)
    f.card(856, 467, 360, 87, "Metric map-match and time KF",
           ["Score candidates and correct the time filter", "Preserve trusted progress on rejection"], ICE, BLUE)
    f.card(455, 600, 360, 87, "Spatial pace KF and stop ETAs",
           ["Apply pace (s/m) to remaining distances", "Add observed / configured stop dwell"], ICE, BLUE)
    f.card(856, 600, 360, 87, "Ordered stop and link evidence",
           ["Confirm arrivals, dwell, departures or passes", "Publish credible link and dwell observations"], ICE, BLUE)
    f.arrow((233, 344), (233, 467), style="amber", dash=True)
    f.label(245, 389, "Unverified edge bridge", 15, AMBER, "start")
    f.arrow((635, 344), (635, 467), style="blue")
    f.arrow((1036, 344), (1036, 377), (737, 377), (737, 467), style="blue")
    f.label(883, 369, "Feed positions and catalog", 15, BLUE)
    f.arrow((233, 554), (233, 600), style="amber", dash=True)
    f.arrow((815, 510), (856, 510), style="blue")
    f.arrow((1036, 554), (1036, 600), style="blue")
    f.arrow((856, 643), (815, 643), style="blue")
    f.panel(30, 786, 1210, 144, "Publish & render", TEAL, MINT)
    f.card(53, 837, 360, 70, "Persist the bus snapshot",
           ["Revision, GPS age, ETA mode and occupancy"], WHITE, TEAL)
    f.card(455, 837, 360, 70, "Serve REST and Socket.IO",
           ["REST reads + bus:update snapshots"], WHITE, TEAL)
    f.card(856, 837, 360, 70, "Update the BusFlow dashboards",
           ["MovementEngine → Leaflet · role-specific UI"], WHITE, TEAL)
    f.arrow((233, 687), (233, 837), style="amber", dash=True)
    f.arrow((635, 687), (635, 752), (345, 752), (345, 837), style="blue")
    f.label(487, 743, "Live, degraded, schedule or unavailable", 15, BLUE)
    f.arrow((413, 872), (455, 872), style="teal")
    f.arrow((815, 872), (856, 872), style="teal")
    f.legend(32, 964, [("blue", "Position and ETA path", 255), ("dashed", "Independent occupancy path", 332),
                       ("teal", "Snapshot and UI delivery", 290)])
    f.text(32, 991, "GNSS transport and ETA worker describe the proposed server workflow. The edge count and camera telemetry run locally.",
           16, MUTED)
    return f


def component(f, x, y, w, h, title, details, fill=WHITE, accent=NAVY, dash=False):
    f.card(x, y, w, h, title, details, fill, accent, dash, 17)
    f.rect(x + w - 28, y + 11, 15, 15, fill, accent, 1, 1.2)
    for i in (14, 20):
        f.rect(x + w - 31, y + i, 6, 3, fill, accent, 0.5, 1.0)


def deployment():
    f = Figure(14, "Component and deployment model",
               "Section 5.3.3  •  Onboard ARM64 target, central services and browser runtime", 1320, 1040)
    f.panel(30, 153, 599, 458, "«device» Raspberry Pi 4 / 5", TEAL, MINT)
    f.text(54, 213, "Raspberry Pi OS Lite Trixie · ARM64 (aarch64) · Python 3.13", 17, TEAL, 600)
    component(f, 51, 236, 272, 87, "USB / CSI camera",
              ["OpenCV USB or Picamera2", "Calibrated overhead view"])
    component(f, 340, 236, 267, 87, "GNSS receiver",
              ["UART or USB", "Timestamped WGS-84 fixes"])
    component(f, 51, 350, 272, 102, "Edge door counter",
              ["YOLOv8n v6 · 416 px ONNX", "ONNX Runtime 1.23.2 · CPU",
               "Track, count and emit JSON"], WHITE, TEAL)
    component(f, 340, 350, 267, 102, "GNSS capture process",
              ["Fix validation and queue", "Authenticated HTTPS uplink"], WHITE, BLUE, True)
    f.arrow((187, 323), (187, 350), style="teal")
    f.arrow((472, 323), (472, 350), style="blue")
    f.card(51, 480, 556, 108, "«artifact» bus-counter-raspberry-pi.zip",
           ["Headless app and Pi profile · v6 ONNX weights", "Hash-locked setup scripts + 11 offline wheels",
            "Optional CSI support uses OS python3-picamera2"], WHITE, TEAL, size=17)
    f.arrow((187, 480), (187, 452), style="teal", dash=True)
    f.panel(688, 153, 601, 458, "«execution environment» Central server", NAVY, SLATE)
    f.text(712, 213, "NestJS deployment · REST + Socket.IO", 17, NAVY, 600)
    component(f, 709, 236, 257, 101, "GPS and OTD ingest",
              ["Telemetry endpoint", "Delhi collector + GTFS import"])
    component(f, 1001, 236, 266, 101, "ETA worker",
              ["Metric map-match and stop tracker", "Time-domain / spatial Kalman"])
    component(f, 709, 362, 257, 88, "Occupancy ingestion",
              ["POST /telemetry/occupancy", "Driver or proposed adapter"], WHITE, AMBER)
    component(f, 1001, 362, 266, 88, "Serving and auth",
              ["Versioned bus snapshot", "REST, Socket.IO and Setu"])
    component(f, 709, 474, 257, 87, "PostgreSQL",
              ["Feed versions and observations"])
    component(f, 1001, 474, 266, 87, "Redis or process cache",
              ["Shared or local latest state"])
    f.arrow((966, 282), (1001, 282), style="blue")
    f.arrow((1134, 337), (1134, 362), style="blue")
    f.arrow((966, 405), (1001, 405), style="amber", dash=True)
    f.line([(970, 431), (985, 431), (985, 519), (966, 519)], LINE)
    f.line([(1134, 450), (1134, 474)], LINE)
    f.arrow((607, 370), (656, 370), (656, 282), (709, 282), style="blue")
    f.label(662, 258, "HTTPS", 14, BLUE)
    f.arrow((323, 436), (330, 436), (330, 464), (670, 464), (670, 411), (709, 411),
            style="amber", dash=True)
    f.label(474, 477, "MQTT / stdout → adapter", 14, AMBER)
    f.panel(30, 693, 599, 205, "«external services» Data and identity", BLUE, ICE)
    component(f, 51, 746, 272, 97, "Delhi OTD",
              ["Authorized VehiclePositions.pb", "Static GTFS catalog"])
    component(f, 340, 746, 267, 97, "Setu",
              ["DigiLocker / hosted eKYC", "Backend start / complete"])
    f.panel(688, 693, 601, 205, "«execution environment» Client browser", TEAL, MINT)
    component(f, 709, 746, 257, 97, "BusFlow web client",
              ["React 18 · Vite 6 build", "Passenger / Driver / Authority"])
    component(f, 1001, 746, 266, 97, "Leaflet renderer",
              ["MovementEngine for markers", "CARTO tiles / OSM fallback"])
    f.arrow((966, 793), (1001, 793), style="teal")
    f.arrow((988, 611), (988, 693), style="teal")
    f.label(1002, 657, "REST / Socket.IO", 16, TEAL, "start")
    f.arrow((187, 693), (187, 659), (735, 659), (735, 611), style="blue")
    f.label(306, 650, "HTTPS feed and static import", 15, BLUE)
    f.arrow((473, 693), (473, 677), (858, 677), (858, 611))
    f.label(641, 691, "Identity provider flow", 15)
    f.legend(32, 938, [("blue", "Feed and location", 230), ("teal", "Deployment / delivery", 240),
                       ("dashed", "Proposed camera-to-HTTP adapter", 370)])
    f.text(32, 975, "The release ZIP was checked on a Windows host. Mounted Pi camera tests and live central deployment remain unverified.",
           16, MUTED)
    return f
