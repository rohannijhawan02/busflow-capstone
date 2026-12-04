"""Figures 5–8: sequence diagrams and role-based activity flows."""

from drawing import (
    AMBER, BLUE, CREAM, GRID, ICE, LIFELINE, MINT, MUTED, NAVY, SLATE, TEAL, WHITE, Figure,
)


class Sequence:
    def __init__(self, f, headers, end, step=47, start=263):
        self.f = f
        self.step = step
        self.start = start
        self.x = [93 + i * (f.width - 186) / (len(headers) - 1) for i in range(len(headers))]
        self.width = (f.width - 186) / (len(headers) - 1) - 12
        for x, (label, fill) in zip(self.x, headers):
            f.line([(x, 210), (x, end)], LIFELINE, 1.6, True)
            f.node(x, 182, self.width, 57, label, fill, NAVY, 16)

    def msg(self, row, source, target, label, style="data", dashed=False, self_left=False):
        f = self.f
        y = self.start + row * self.step
        a, b = self.x[source], self.x[target]
        if source == target:
            loop_x = a - 27 if self_left else a + 27
            f.arrow((a, y), (loop_x, y), (loop_x, y + 16), (a, y + 16), style=style, dash=dashed)
            lines = label.split("\n")
            width = 7.9 * max(map(len, lines)) + 10
            top = y - 8 - 9 * (len(lines) - 1)
            f.rect(a - 32 - width if self_left else a + 32, top, width, 21 + 18 * (len(lines) - 1), WHITE, None, 3)
            f.words(a - 36 if self_left else a + 36, top + 17, lines, 15, MUTED, 600,
                    "end" if self_left else "start", leading=18)
        else:
            f.arrow((a, y), (b, y), style=style, dash=dashed)
            # Neighboring participants leave little width between guides.
            # Label rows may span guides, so give the text a clean white backing.
            width = 8.2 * len(label) + 13
            center = (a + b) / 2
            f.rect(center - width / 2, y - 26, width, 22, WHITE, None, 3)
            f.label(center, y - 10, label, 15)


def tracking_sequence():
    f = Figure(5, "Live bus tracking & spatial Kalman ETA",
               "Proposed position-to-ETA sequence and implemented browser rendering path", 1550, 1010)
    s = Sequence(f, [("Pi GNSS /\nDelhi OTD", ICE), ("Ingest &\nnormalize", ICE),
                     ("Metric\nmap-match", ICE), ("Time-domain\nKalman", ICE),
                     ("Ordered\nstop tracker", ICE), ("Spatial\npace Kalman", ICE),
                     ("Versioned\nsnapshot", MINT), ("REST /\nSocket.IO", MINT),
                     ("MovementEngine", MINT), ("Leaflet", MINT)], 886, step=51)
    s.msg(0, 0, 1, "Fix / VehiclePositions")
    s.msg(1, 1, 1, "Validate, deduplicate and arbitrate by vehicle")
    s.msg(2, 1, 2, "Trusted fix + route pattern", "blue")
    s.msg(3, 3, 2, "Predicted progress + covariance", "blue", True)
    s.msg(4, 2, 3, "Matched progress (m) + optional speed (m/s)", "blue")
    s.msg(5, 3, 4, "Filtered progress, speed and fix time", "blue")
    s.msg(6, 4, 5, "Current link, pace windows and dwell", "blue")
    s.msg(7, 5, 5, "Correct active residual and predict next links")
    s.msg(8, 5, 6, "Stop arrivals, ETA mode and freshness", "blue")
    s.msg(9, 6, 7, "Commit one revision", "teal")
    s.msg(10, 7, 8, "REST response or bus:update", "teal")
    s.msg(11, 8, 9, "Interpolate and render marker", "teal")
    f.rect(1240, 854, 280, 22, WHITE, None, 3)
    f.label(1514, 871, "ETA comes from the bus snapshot", 15, TEAL, "end")
    f.rect(31, 905, f.width - 62, 49, CREAM, GRID, 7)
    f.text(45, 935, "For a stale, ambiguous or off-route fix, show a raw or last trusted marker and serve bounded coast, schedule, or unavailable.",
           16, AMBER, 600)
    f.legend(32, 980, [("blue", "Designed ETA inference", 260), ("teal", "Snapshot delivery", 230),
                       ("blue-dashed", "Prior used for candidate scoring", 330)])
    return f


def occupancy_sequence():
    f = Figure(6, "Onboard occupancy detection",
               "The edge counter publishes interval deltas. Backend integration uses a separate occupancy contract.", 1390, 943)
    s = Sequence(f, [("Overhead\ncamera", MINT), ("Frame\npreprocess", MINT),
                     ("YOLOv8n\nONNX", MINT), ("ByteTrack-style\nassociation", MINT),
                     ("Doorway state\nmachine", MINT), ("Temporal\ndensity gate", CREAM),
                     ("Telemetry\npublisher", MINT), ("Backend /\ndashboards", ICE)], 839, step=50)
    s.msg(0, 0, 1, "Decoded frame")
    s.msg(1, 1, 2, "Letterbox + RGB tensor")
    s.msg(2, 2, 3, "Class-0 head boxes")
    s.msg(3, 3, 4, "Observed IDs + centroids")
    s.msg(4, 4, 4, "Finite gate crossing + two opposite-side observations")
    s.msg(5, 4, 5, "Candidate IN / OUT", "amber", True)
    s.msg(6, 5, 4, "Optional event approval", "amber", True)
    s.msg(7, 4, 6, "Accepted counts (spatial gate by default)", "teal")
    s.msg(8, 6, 6, "Accumulate 1 s\nJSON interval", self_left=True)
    s.msg(9, 6, 7, "MQTT / stdout → bridge → HTTP", "amber", True)
    for y, label, color in ((757, "POST /telemetry/occupancy", AMBER),
                            (783, "Bus snapshots → dashboards", TEAL)):
        f.rect(s.x[7] - 220, y - 16, 214, 20, WHITE, None, 3)
        f.label(s.x[7] - 10, y, label, 15, color, "end")
    f.text(33, 869,
           "Optional gate uses ≥0.25 current head mass or ≥2 supporting observed boxes for the same valid ID in the last 12 source frames.",
           16, MUTED)
    f.legend(33, 902, [("data", "Frame processing", 215), ("teal", "Accepted count path", 230),
                       ("dashed", "Optional density check / unverified edge-to-HTTP handoff", 500)])
    return f


def activity_lanes(f, titles, height):
    x0 = 30
    w = (f.width - x0 * 2) / len(titles)
    fills = [SLATE, ICE, MINT, CREAM]
    accents = [NAVY, BLUE, TEAL, AMBER]
    for i, (title, fill, accent) in enumerate(zip(titles, fills, accents)):
        x = x0 + w * i
        f.rect(x, 147, w, height, fill, GRID, 0)
        f.rect(x, 147, w, 46, NAVY, GRID, 0)
        f.centered(x + w / 2, 170, title, 17, WHITE)
    return [x0 + (i + .5) * w for i in range(len(titles))]


def activity_terminal(f, x, y, end=False):
    if end:
        f.circle(x, y, 11, WHITE, NAVY, 2)
        f.circle(x, y, 6, NAVY)
    else:
        f.circle(x, y, 8, NAVY)


def passenger_activity():
    f = Figure(7, "Passenger journey",
               "Authenticate, select an OTD stop pair, then follow a bus with live position and ETA.", 1250, 1080)
    p, cli, api, svc = activity_lanes(
        f, ["Passenger", "BusFlow frontend", "NestJS backend", "External services · OTD / Setu"], 859
    )
    activity_terminal(f, p, 218)
    f.node(p, 270, 230, 48, "Choose Passenger")
    f.node(cli, 270, 230, 52, "Open role sign-in", WHITE)
    f.diamond(api, 270, 230, 69, "Hosted identity?")
    f.node(svc, 270, 235, 52, "Setu consent / OTP", WHITE)
    f.node(api, 366, 232, 62, "Return passenger\nsession", WHITE)
    f.node(cli, 366, 230, 53, "Open /passenger", WHITE)
    f.node(p, 451, 230, 60, "Type source and\n destination (≥2 chars)")
    f.node(cli, 451, 238, 59, "Request matching\nstop suggestions")
    f.node(api, 451, 235, 53, "GET /route/stops")
    f.node(svc, 451, 233, 60, "Static GTFS\nstop catalog")
    f.node(p, 550, 230, 57, "Choose both stops\nand search")
    f.node(cli, 550, 238, 57, "Send selected\nstop IDs")
    f.node(api, 550, 235, 56, "GET /route/buses")
    f.node(svc, 550, 233, 56, "Delhi vehicle\nposition feed")
    f.diamond(cli, 647, 236, 77, "Matching buses?")
    f.node(cli, 739, 227, 52, "Show empty state")
    f.node(p, 647, 228, 54, "Filter by ID / select bus")
    f.node(cli, 830, 242, 63, "Open tracking\nfor the selected ID")
    f.node(api, 830, 239, 64, "GET /buses/:id · 5 s poll\nand Socket.IO bus:update")
    f.node(cli, 935, 246, 65, "Render map, ETA,\nnext stop and occupancy", MINT, TEAL)
    f.node(p, 935, 229, 62, "Follow bus and\ncheck arrival")
    activity_terminal(f, p, 990, True)
    f.arrow((p, 226), (p, 246))
    f.arrow((p + 115, 270), (cli - 115, 270))
    f.arrow((cli + 115, 270), (api - 115, 270))
    f.arrow((api + 115, 270), (svc - 117.5, 270))
    f.label((api + svc) / 2, 252, "Yes", 15, AMBER)
    f.arrow((api, 304.5), (api, 335))
    f.label(api - 10, 325, "Local login", 15, AMBER, "end")
    f.arrow((svc, 296), (svc, 366), (api + 116, 366))
    f.label((api + svc) / 2, 355, "Callback exchange", 15)
    f.arrow((api - 116, 366), (cli + 115, 366))
    f.arrow((cli - 115, 366), (p, 366), (p, 421))
    f.arrow((p + 115, 451), (cli - 119, 451))
    f.arrow((cli + 119, 451), (api - 117.5, 451))
    f.arrow((svc - 116.5, 451), (api + 117.5, 451), style="blue")
    f.arrow((api, 477.5), (api, 501), (p, 501), (p, 521.5))
    f.label(cli, 494, "Suggestions with route codes", 15)
    f.arrow((p + 115, 550), (cli - 119, 550))
    f.arrow((cli + 119, 550), (api - 117.5, 550))
    f.arrow((svc - 116.5, 550), (api + 117.5, 550), style="blue")
    f.arrow((api, 578), (api, 647), (cli + 118, 647))
    f.arrow((cli - 118, 647), (p + 114, 647), style="teal")
    f.label((cli + p) / 2, 630, "Yes", 15, TEAL)
    f.arrow((cli, 685.5), (cli, 713), style="amber")
    f.label(cli + 10, 704, "No", 15, AMBER, "start")
    f.arrow((cli - 113.5, 739), (p - 128, 739), (p - 128, 550), (p - 115, 550),
            style="amber", dash=True)
    f.label(p, 729, "Revise stop pair", 15, AMBER)
    f.arrow((p, 674), (p, 830), (cli - 121, 830))
    f.arrow((cli + 121, 830), (api - 119.5, 830))
    f.arrow((api, 862), (api, 935), (cli + 123, 935), style="teal")
    f.label(api - 12, 909, "Bus snapshots", 15, TEAL, "end")
    f.arrow((cli - 123, 935), (p + 114.5, 935), style="teal")
    f.arrow((p, 966), (p, 978), style="teal")
    f.legend(33, 1023, [("data", "User / application control", 278), ("blue", "External data input", 225),
                        ("teal", "Results and tracking", 223), ("dashed", "Search retry", 190)])
    return f


def occupancy_activity():
    f = Figure(8, "Edge occupancy processing",
               "Frame-time tracking and counting feed a wall-clock telemetry loop.", 1280, 1090)
    cam, det, sm, pub = activity_lanes(
        f, ["Camera & preprocess", "YOLOv8n & ByteTrack",
            "Spatial state machine & density gate", "Telemetry publisher"], 879
    )
    activity_terminal(f, cam, 220)
    f.node(cam, 272, 237, 63, "Capture frame and check\ncalibrated geometry")
    f.node(cam, 378, 238, 64, "Apply optional CLAHE /\ngamma and prepare input")
    f.node(det, 378, 240, 65, "Infer and unproject\nYOLOv8n head boxes")
    f.node(det, 474, 240, 63, "Match high then low scores\nand maintain track IDs")
    f.node(sm, 474, 240, 63, "Classify observed centroid\nrelative to the finite gate")
    f.diamond(sm, 581, 278, 96, "Opposite side confirmed\nand gate traversed?")
    f.node(sm, 693, 241, 63, "Propose IN / OUT and\nre-arm on destination", MINT, TEAL)
    f.diamond(sm, 803, 278, 96, "Gate off or density\nsupport sufficient?")
    f.node(pub, 803, 244, 62, "Accumulate accepted deltas\nand update occupancy", MINT, TEAL)
    f.diamond(pub, 901, 260, 72, "≥1 s elapsed?")
    f.node(pub - 2, 985, 254, 61, "Publish JSON interval\nto stdout / MQTT", MINT, TEAL)
    f.node(cam, 914, 237, 57, "Advance to next frame")
    f.arrow((cam, 228), (cam, 240.5))
    f.arrow((cam, 303.5), (cam, 346))
    f.arrow((cam + 119, 378), (det - 120, 378))
    f.arrow((det, 410.5), (det, 442.5))
    f.arrow((det + 120, 474), (sm - 120, 474))
    f.arrow((sm, 505.5), (sm, 533))
    f.arrow((sm, 629), (sm, 661.5), style="teal")
    f.label(sm + 10, 650, "Yes", 15, TEAL, "start")
    f.arrow((sm + 139, 581), (pub + 140, 581), (pub + 140, 901), (pub + 130, 901))
    f.label(sm + 150, 571, "No crossing", 15, MUTED, "start")
    f.arrow((sm, 724.5), (sm, 755))
    f.arrow((sm + 139, 803), (pub - 122, 803), style="teal")
    f.label((sm + 139 + pub - 122) / 2, 793, "Yes", 15, TEAL)
    f.arrow((sm, 851), (sm, 873), (pub - 65, 873), (pub - 65, 883), style="amber")
    f.label(sm - 10, 868, "No · rejected candidate", 15, AMBER, "end")
    f.arrow((pub, 834), (pub, 865))
    f.arrow((pub, 937), (pub, 954.5), style="teal")
    f.label(pub + 11, 949, "Yes", 15, TEAL, "start")
    f.arrow((pub - 130, 901), (pub - 143, 901), (pub - 143, 933), (cam + 118.5, 933))
    f.label(pub - 153, 911, "No · keep interval open", 15, MUTED, "end")
    f.arrow((pub - 129, 985), (cam, 985), (cam, 942.5))
    f.arrow((cam - 118.5, 914), (cam - 132, 914), (cam - 132, 272), (cam - 118.5, 272), dash=True)
    f.label(cam, 870, "Per-frame loop", 15)
    f.text(32, 1053, "Occupancy = max(0, prior occupancy + entered − exited). On shutdown the publisher flushes pending deltas.",
           16, MUTED)
    return f
