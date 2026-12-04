"""Figures 1–4: schedule, architecture and structural UML."""

from drawing import (
    AMBER, BLUE, CREAM, GRID, ICE, INK, LINE, MINT, MONO, MUTED, NAVY,
    SLATE, TEAL, WHITE, Figure,
)


def gantt():
    f = Figure(1, "Project development schedule & progress",
               "March–December 2026  •  Work breakdown and documented checkpoints", 1290, 840)
    x, y, label_w, month_w, rh = 30, 156, 398, 81, 39
    modules = [
        ("Requirement Analysis", [0, 2, 4], [], []),
        ("System Architecture", [], [0, 1, 2], [9]),
        ("GPS Module", [], [3, 5], [9]),
        ("Occupancy Module", [1, 2, 3, 4, 5, 7], [], [8, 9]),
        ("Networking", [], [3, 4, 5], [9]),
        ("Backend", [2, 4], [5], [9]),
        ("Database", [], [3, 4, 5], [9]),
        ("Passenger Interface", [2, 3], [5, 6], [9]),
        ("Conductor Interface", [2, 3], [5, 6], [9]),
        ("Operator Interface", [2, 3], [5, 6], [9]),
        ("Integration", [], [4, 6, 7], [9]),
        ("Testing, Deployment & Final Evaluation", [0, 1, 2, 3, 7], [8], [9]),
    ]
    f.rect(x, y, label_w + 10 * month_w, 43, NAVY, None, 8)
    f.text(x + 15, y + 28, "WORK PACKAGE", 16, WHITE, 700)
    for i, month in enumerate("Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split()):
        f.centered(x + label_w + (i + .5) * month_w, y + 21, month, 16, WHITE)
    for row, (name, actual, plan, review) in enumerate(modules):
        ty = y + 43 + row * rh
        f.rect(x, ty, label_w + month_w * 10, rh, WHITE if row % 2 else SLATE, None, 0)
        f.line([(x, ty + rh), (x + label_w + month_w * 10, ty + rh)], GRID, width=1)
        f.text(x + 15, ty + 25, f"M{row + 1}", 15, TEAL, 700)
        f.text(x + 68, ty + 25, name, 17, NAVY, 600)
        for i in range(11):
            vx = x + label_w + i * month_w
            f.line([(vx, ty), (vx, ty + rh)], GRID, width=1)
        for months, status in ((plan, "plan"), (actual, "actual"), (review, "review")):
            for i in months:
                vx = x + label_w + i * month_w + 6
                if status == "plan":
                    f.rect(vx, ty + 9, month_w - 12, 21, ICE, BLUE, 4, dash=True)
                elif status == "actual":
                    f.rect(vx, ty + 9, month_w - 12, 21, TEAL, None, 4)
                else:
                    f.diamond(vx + (month_w - 12) / 2, ty + 19.5, 20, 20)
    f.legend(33, 698, [(TEAL, "Documented progress", 256), ("planned", "Planned work", 194),
                       ("checkpoint", "Package, verification or design checkpoint", 390)])
    for x, w, title, details in [
        (30, 389, "OCT · Detector validation", "Locked v6 reference and v7 research training"),
        (441, 387, "NOV · Raspberry Pi package", "ARM64 offline bundle for v6 ONNX"),
        (850, 388, "DEC · Capstone evidence", "OTD/ETA design, host checks & frontend build"),
    ]:
        f.card(x, 720, w, 68, title, [details], SLATE, TEAL, size=17)
    f.text(33, 812,
           "Work-package alignment is approximate. Mounted Pi commissioning and live backend/provider trials remain open.",
           16, MUTED)
    return f


def architecture():
    f = Figure(2, "Four-layer system architecture",
               "Independent onboard workloads feed separate position and occupancy contracts.", 1280, 1005)
    f.panel(30, 150, 574, 192, "Onboard bus edge · Raspberry Pi", TEAL, MINT)
    f.card(50, 200, 254, 105, "Overhead camera", ["YOLOv8n → tracks → gate", "1 s JSON via MQTT / stdout"])
    f.card(328, 200, 253, 105, "GNSS receiver", ["UART / USB · WGS-84 fixes", "Queue + authenticated upload"])
    f.panel(625, 150, 625, 192, "External data & identity", BLUE, ICE)
    f.card(645, 200, 328, 105, "Delhi Open Transit Data",
           ["VehiclePositions.pb via HTTPS", "Static GTFS schedule and route catalog"])
    f.card(995, 200, 233, 105, "Setu", ["Hosted DigiLocker / eKYC", "Start + complete exchange"])
    f.panel(30, 407, 1220, 290, "Central server · NestJS and ETA engine", NAVY, SLATE, title_offset=244)
    f.card(50, 458, 229, 77, "Normalize GPS / OTD", ["Resolve trip and pattern"], ICE, BLUE)
    f.card(298, 458, 213, 77, "Metric map-matcher", ["Directed shape and anchors"], ICE, BLUE)
    f.card(530, 458, 209, 77, "Time-domain KF", ["Progress and speed"], ICE, BLUE)
    f.card(758, 458, 226, 77, "Spatial pace KF", ["Ordered stops + link pace"], ICE, BLUE)
    f.card(1003, 458, 225, 77, "Authentication", ["Provider / local session"], WHITE)
    f.card(50, 580, 229, 76, "Occupancy endpoint", ["Separate bus-keyed state"], CREAM, AMBER)
    f.card(298, 580, 213, 76, "Redis / cache", ["Latest state and expiry"])
    f.card(530, 580, 209, 76, "PostgreSQL", ["Catalog, fixes and events"])
    f.card(758, 580, 470, 76, "Versioned bus snapshot → REST + Socket.IO",
           ["Position / ETA provenance plus independently timed occupancy"], MINT, TEAL, size=17)
    for x in (279, 511, 739):
        f.arrow((x, 495), (x + 19, 495), style="blue")
    f.arrow((871, 535), (871, 580), style="blue")
    f.arrow((195, 656), (195, 681), (1070, 681), (1070, 656), style="amber", dash=True)
    f.line([(164, 535), (164, 555), (634, 555), (634, 580)], LINE)
    f.line([(402, 656), (402, 669), (955, 669), (955, 656)], LINE)
    f.arrow((455, 342), (455, 372), (180, 372), (180, 458), style="blue")
    f.label(313, 364, "POST /telemetry/gps", 15, BLUE)
    f.arrow((809, 342), (809, 392), (251, 392), (251, 458), style="blue")
    f.label(682, 383, "Positions + static catalog", 15, BLUE)
    f.arrow((1111, 342), (1111, 458))
    f.label(1124, 379, "Auth flow", 15, MUTED, "start")
    f.arrow((93, 342), (93, 382), (40, 382), (40, 617), (50, 617), style="amber", dash=True)
    f.label(100, 367, "Edge bridge", 15, AMBER, "start")
    f.label(100, 386, "unverified", 15, AMBER, "start")
    f.panel(30, 764, 1220, 140, "BusFlow client · React 18 / Vite 6 / Leaflet", TEAL, MINT)
    f.node(247, 851, 343, 54, "Passenger · Search & track")
    f.node(623, 851, 343, 54, "Driver · Count controls & alerts")
    f.node(1000, 851, 343, 54, "Authority · Fleet, analytics & alerts")
    f.arrow((1170, 656), (1170, 764), style="teal")
    f.label(1157, 736, "REST reads / bus:update", 16, TEAL, "end")
    f.arrow((650, 764), (650, 743), (130, 743), (130, 656), style="amber", dash=True)
    f.label(378, 735, "Driver POST /telemetry/occupancy", 15, AMBER)
    f.legend(32, 937, [("blue", "Position, feed and ETA", 250), ("data", "Auth or persistence", 220),
                       ("teal", "Snapshot delivery", 215), ("dashed", "Independent occupancy path", 330)])
    f.text(32, 967, "Server ETA filters and GNSS upload are design contracts. Camera telemetry and driver input have separate producers.",
           16, MUTED)
    return f


def actor(f, cx, cy, caption, color=NAVY):
    f.circle(cx, cy - 18, 9, WHITE, color, 2)
    f.line([(cx, cy - 9), (cx, cy + 13), (cx - 12, cy + 29)], color, 2)
    f.line([(cx + 12, cy + 29), (cx, cy + 13)], color, 2)
    f.line([(cx - 17, cy + 1), (cx + 17, cy + 1)], color, 2)
    f.centered(cx, cy + 53, caption, 17, color)


def use_cases():
    f = Figure(3, "BusFlow use case diagram",
               "Portal interactions and the designed integrations that supply data and identity.", 1270, 803)
    f.panel(212, 150, 842, 566, "BusFlow monitoring system", NAVY, SLATE)
    actor(f, 105, 231, "Passenger", BLUE)
    actor(f, 105, 402, "Driver", TEAL)
    actor(f, 105, 557, "Authority", TEAL)
    actor(f, 1161, 246, "Delhi OTD", BLUE)
    actor(f, 1161, 429, "Onboard Edge\nNode (Pi)", AMBER)
    actor(f, 1161, 611, "Setu eKYC", BLUE)
    for yy, caption in [
        (225, "Search stops / buses"), (285, "Track live bus & ETA"), (345, "View occupancy"),
        (405, "Manual occupancy + / −"), (465, "Trigger emergency alert"),
        (555, "Monitor live fleet & analytics"), (646, "Sign in / Authenticate"),
    ]:
        f.ellipse(442, yy, 162, 25 if yy != 646 else 32,
                  MINT if yy in (405, 465, 555) else WHITE)
        f.centered(442, yy, caption, 17)
    f.ellipse(845, 246, 155, 41, ICE, BLUE, True)
    f.centered(845, 246, "Supply live positions\nand static route data", 17)
    f.ellipse(845, 429, 155, 41, CREAM, AMBER, True)
    f.centered(845, 429, "Stream GPS\nand head counts", 17)
    for yy in (225, 285, 345):
        f.line([(123, 232), (175, 232), (190, yy), (280, yy)], BLUE, 1.6)
    for yy in (345, 405, 465):
        f.line([(124, 402), (177, 402), (203, yy), (280, yy)], TEAL, 1.6)
    f.line([(124, 557), (280, 555)], TEAL, 1.6)
    f.arrow((467, 530), (467, 511), (635, 511), (635, 345), (604, 345), style="teal", dash=True)
    f.label(638, 503, "«include»", 14, TEAL, "start")
    # Each association has its own approach and contact point on the ellipse.
    f.line([(88, 232), (28, 232), (28, 664), (308, 664)], BLUE, 1.6)
    f.line([(88, 403), (46, 403), (46, 646), (280, 646)], TEAL, 1.6)
    f.line([(88, 558), (64, 558), (64, 628), (308, 628)], TEAL, 1.6)
    f.line([(1000, 246), (1143, 246)], BLUE, 1.6)
    f.line([(1000, 429), (1143, 429)], AMBER, 1.6)
    f.line([(604, 646), (1102, 646), (1102, 611), (1143, 611)], BLUE, 1.6)
    f.label(845, 636, "Hosted Aadhaar / DigiLocker sign-in", 15, BLUE)
    f.legend(30, 755, [("data", "Actor association", 229), ("teal-dashed", "Included use case", 220),
                       ("dashed", "Designed device / feed integration (oval outline)", 415)])
    return f


def uml_class(f, x, y, w, title, fields, fill=SLATE, accent=NAVY, aspect="", designed_fields=()):
    sections = [(aspect, fields)]
    if designed_fields:
        sections.append(("Designed v2 fields", designed_fields))
    header = 36 + 21 * title.count("\n")
    rows = sum(len(members) + bool(heading) for heading, members in sections)
    h = header + 7 + 21 * rows
    f.rect(x, y, w, h, WHITE, GRID, 7)
    f.rect(x + 1, y + 1, w - 2, header, fill, None, 6)
    f.centered(x + w / 2, y + 1 + header / 2, title, 18, accent, 700)
    f.line([(x + 1, y + header + 1), (x + w - 1, y + header + 1)], GRID, 1)
    baseline = y + header + 20
    for heading, members in sections:
        if heading:
            f.text(x + 11, baseline - 1, heading, 15, accent, 600)
            baseline += 21
        for field in members:
            f.text(x + 11, baseline, field, 15, INK, family=MONO)
            baseline += 21
    return h


def classes():
    f = Figure(4, "Domain model and data contracts",
               "UML classes for the frontend exchange, ETA design and Python edge runtime.", 1300, 1250)
    f.panel(30, 152, 1240, 103, "Portal roles", TEAL, MINT)
    f.label(1248, 183, "Role variants of the same authenticated user", 15, TEAL, "end")
    for cx, label in ((258, "Passenger"), (650, "Driver"), (1042, "Authority")):
        f.node(cx, 213, 196, 40, label)
        f.line([(cx, 233), (cx, 267), (230, 267)], TEAL, 1.5)
    f.arrow((230, 267), (230, 289), style="uml")

    uml_class(f, 30, 289, 400, "User",
              ["id: string", "role: string", "aadhaarMasked: string", "digilockerId?: string | null"],
              MINT, TEAL, "«client contract»")
    snapshot_height = uml_class(
        f, 450, 289, 400, "BusSnapshot\n(current client + designed v2 fields)",
        ["id, routeId, lastUpdated: string", "lat, lng, eta, occupancy: number",
         "speed?: number", "nextStopName?: string | null"], ICE, BLUE, "Current client fields",
        designed_fields=[
            "revision: number", "tripInstanceId: string | null", "routePatternId, geometryRevision: string",
            "observedAt, generatedAt, validUntil: UTC", "positionSource, positionStatus, etaMode: enum",
            "etaReason: string | null", "alongM, nextStopSequence: number | null",
            "upcomingStops: StopArrival[]", "speedMps?, bearingDeg?: number",
        ],
    )
    uml_class(f, 870, 289, 400, "EmergencyAlertRow",
              ["id, busId, routeId: string", "message, severity, status: string",
               "lat, lng: number", "createdAt: string"],
              MINT, TEAL, "«client contract»")
    f.line([(850, 391), (870, 391)], LINE)

    uml_class(f, 30, 472, 400, "RouteStopPoint",
              ["id, name, routeCode: string", "lat, lng, sequence: number"],
              MINT, TEAL, "«client contract»")
    uml_class(f, 30, 607, 400, "RoutePattern",
              ["feedVersion, agency, route: identifier",
               "direction: identifier", "ordered stop occurrences: sequence",
               "geometryRevision: identifier"],
              ICE, BLUE, "«design identity»")
    uml_class(f, 30, 784, 400, "TripInstance",
              ["agencyKey, feedKey, tripId: identifier",
               "service date: date", "start time: time when needed"],
              ICE, BLUE, "«design identity»")

    uml_class(f, 450, 700, 400, "GpsObservation",
              ["agencyKey, feedKey, vehicleKey: string", "source: onboard | delhi_otd",
               "sourceVehicleId, eventId: string", "lat, lon: number",
               "speedMps, bearingDeg, accuracyM: number?",
               "observedAt, receivedAt, feedGeneratedAt: UTC",
               "tripId, routeId, directionId: identifier?",
               "startDate, startTime: date / time?",
               "scheduleRelationship: enum?",
               "stopIdHint: identifier?",
               "stopSequenceHint: number?",
               "stopStatusHint: enum?",
               "timeQuality: trusted | feed_proxy"],
              ICE, BLUE, "«normalized design observation»")

    uml_class(f, 870, 472, 400, "OccupancyPayload",
              ["entered, exited, net_delta: int", "entered_total, exited_total: int",
               "occupancy, active_tracks: int", "mode: str", "doorway_mass, estimated_people: float",
               "vertical_flow_pixels: float", "density_visible_people: float",
               "density_inward_flow_pixels: float", "density_inflow, density_outflow: float",
               "density_flow_available: bool", "density_entered_estimate: float",
               "density_exited_estimate: float"],
              CREAM, AMBER, "«edge JSON»")
    uml_class(f, 870, 805, 400, "TrackState",
              ["origin, spawn_hint, observations: int", "origin_point: tuple[float, float] | None",
               "spawn_point: tuple[float, float] | None", "saw_zone: bool",
               "candidate, candidate_frames, last_seen: int"],
              CREAM, AMBER, "«runtime _TrackCountState»")
    uml_class(f, 30, 940, 400, "SpatialPaceState",
              ["rᵢ: residual (s/m)", "Pᵢ: variance ((s/m)²)", "mᵢ: reference pace (s/m)"],
              ICE, BLUE, "«design filter variables»")
    uml_class(f, 870, 1004, 400, "StopArrival",
              ["stopId, stopName: string", "stopSequence: number",
               "arrivalAt: UTC | null", "etaSeconds: integer | null", "stopStatus: enum"],
              ICE, BLUE, "«entry in BusSnapshot.upcomingStops»")
    f.arrow((230, 607), (230, 578), style="blue")
    f.arrow((230, 784), (230, 755), style="blue")
    f.arrow((230, 940), (230, 912), style="blue")
    f.arrow((430, 656), (440, 656), (440, 623), (450, 623), style="blue")
    f.arrow((634, 700), (634, 289 + snapshot_height), style="blue")
    f.arrow((870, 496), (850, 496), style="amber", dash=True)
    f.arrow((1068, 805), (1068, 788), style="amber")
    f.legend(30, 1195, [(MINT, "Browser contract", 208), (ICE, "ETA design", 162),
                        (CREAM, "Python runtime", 195)])
    f.text(30, 1225, "Design field types are conceptual. UTC denotes a timestamp.", 16, MUTED)
    f.words(450, 1063, ["Edge JSON reaches the bus snapshot through",
                       "the proposed occupancy adapter."], 16, MUTED)
    return f
