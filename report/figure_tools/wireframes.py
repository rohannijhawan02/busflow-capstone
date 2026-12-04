"""Figure 10: structural wireframes derived from the BusFlow page components."""

from drawing import (
    AMBER, BLUE, CREAM, GRID, ICE, INK, MINT, MUTED, NAVY, PINK,
    ROSE, SLATE, TEAL, WHITE, Figure,
)


def frame(f, x, y, w, h, title, right):
    f.rect(x, y, w, h, WHITE, GRID, 8)
    f.rect(x + 1, y + 1, w - 2, 36, SLATE, None, 7)
    f.line([(x + 1, y + 37), (x + w - 1, y + 37)], GRID, 1)
    f.text(x + 13, y + 24, title, 16, NAVY, 700)
    f.text(x + w - 13, y + 24, right, 14, MUTED, 600, "end")


def field(f, x, y, w, label, value):
    f.text(x, y + 14, label, 15, INK, 600)
    f.rect(x, y + 23, w, 31, WHITE, GRID, 5)
    f.text(x + 10, y + 44, value, 14, MUTED)


def button(f, x, y, w, h, label, color=BLUE, fill=ICE, size=15):
    f.rect(x, y, w, h, fill, color, 5, 1.1)
    f.centered(x + w / 2, y + h / 2, label, size, color)


def map_view(f, x, y, w, h, legend, marker_count=1, endpoints=False):
    f.rect(x, y, w, h, "#eef4f4", GRID, 5)
    def map_points(points):
        return [(x + a * w, y + b * h) for a, b in points]
    for road in (
        [(0.03, 0.33), (0.2, 0.41), (0.51, 0.18), (0.76, 0.28), (0.98, 0.13)],
        [(0.04, 0.61), (0.37, 0.48), (0.51, 0.18), (0.58, 0.05)],
        [(0.15, 0.96), (0.25, 0.71), (0.53, 0.66), (0.75, 0.82), (0.96, 0.72)],
        [(0.39, 0.95), (0.37, 0.48), (0.35, 0.35), (0.23, 0.06)],
        [(0.96, 0.49), (0.72, 0.55), (0.61, 0.92)],
        [(0.74, 0.08), (0.76, 0.28), (0.72, 0.55), (0.75, 0.82)],
    ):
        f.line(map_points(road), WHITE, 5)
    route = [(0.17, 0.74), (0.29, 0.54), (0.47, 0.54), (0.56, 0.26), (0.81, 0.35)]
    points = map_points(route)
    f.line(points, BLUE, 3)
    for i, (a, b) in enumerate(points):
        color = (TEAL if i == 0 else ROSE) if endpoints and i in (0, 4) else BLUE
        f.circle(a, b, 4, WHITE, color, 2)
    for i in range(marker_count):
        centers = ((0.51, 0.42), (0.72, 0.55), (0.65, 0.72))
        a, b = centers[i]
        bx, by = x + a * w, y + b * h
        f.circle(bx, by, 8, TEAL, WHITE, 2)
        f.rect(bx - 3, by - 3, 6, 5, WHITE, None, 1)
    f.rect(x + 7, y + 7, 24, 43, WHITE, GRID, 3)
    f.centered(x + 19, y + 17, "+", 16)
    f.centered(x + 19, y + 37, "−", 16)
    if legend:
        f.rect(x + w - 137, y + h - 25, 129, 19, WHITE, None, 4)
        f.text(x + w - 13, y + h - 11, legend, 13, MUTED, 600, "end")


def wireframes():
    f = Figure(10, "BusFlow portal wireframes",
               "Section 4.3  •  Layout and components of the three role-based dashboards", 1280, 1475)

    f.panel(30, 149, 1220, 407, "4.3.1  Passenger search & tracking", BLUE, ICE)
    frame(f, 47, 198, 526, 335, "Find Your Bus", "← Home   ·   Theme   ·   Sign out")
    field(f, 62, 244, 238, "Source Stop (OTD)", "Type and select suggestion")
    field(f, 319, 244, 238, "Destination Stop (OTD)", "Type and select suggestion")
    button(f, 62, 309, 495, 32, "Search Live OTD Buses")
    f.text(63, 374, "Available Buses", 18, NAVY, 700)
    f.rect(345, 352, 211, 31, WHITE, GRID, 5)
    f.text(355, 373, "Filter by bus number", 14, MUTED)
    for y in (394, 454):
        f.rect(62, y, 495, 51, SLATE, GRID, 5)
        f.text(74, y + 21, "Bus ID / route →", 16, INK, 600)
        f.text(74, y + 41, "Last update   ·   ETA (min)   ·   Occupancy (%)", 14, MUTED)
    frame(f, 594, 198, 638, 335, "← Buses   ·   Bus ID / route", "Live / Syncing   ·   Theme   ·   Sign out")
    map_view(f, 605, 243, 615, 140, "Following map", endpoints=True)
    for i, label in enumerate(("ETA", "Next stop", "Occupancy")):
        x = 605 + i * 205
        button(f, x, 393, 197, 34, label, BLUE, ICE, 16)
    f.text(607, 452, "Last update   ·   Movement status   ·   Moved (m)   ·   Route ends", 15, MUTED)
    f.rect(605, 466, 615, 51, SLATE, GRID, 5)
    f.text(617, 489, "Live Tracking Notes", 16, NAVY, 700)
    f.text(617, 508, "Scrollable notes in the fixed bottom panel", 14, MUTED)

    f.panel(30, 574, 1220, 379, "4.3.2  Driver map & controls", TEAL, MINT)
    frame(f, 47, 623, 1185, 310, "BusFlow Driver", "Live / Syncing   ·   Theme   ·   Sign out")
    map_view(f, 58, 669, 782, 252, "Leaflet map")
    f.rect(853, 669, 367, 252, WHITE, GRID, 5)
    field(f, 864, 673, 344, "Select bus", "Bus ID / route")
    f.text(864, 748, "Route and numbered stops", 16, NAVY, 700)
    f.text(864, 771, "Passenger Count / 50   ·   Status", 16, TEAL, 700)
    button(f, 864, 783, 166, 31, "Remove", TEAL, MINT)
    button(f, 1042, 783, 166, 31, "Add", TEAL, MINT)
    button(f, 864, 824, 344, 31, "Emergency Alert", ROSE, PINK)
    button(f, 864, 866, 166, 31, "Call primary", ROSE, WHITE)
    button(f, 1042, 866, 166, 31, "Call 100", ROSE, WHITE)

    f.panel(30, 971, 1220, 445, "4.3.3  Authority overview, live map, buses & alerts", TEAL, MINT)
    f.rect(47, 1023, 189, 371, WHITE, GRID, 7)
    f.text(59, 1050, "← Back to Home", 15, MUTED)
    f.words(59, 1082, ["BusFlow", "Authority Portal"], 18, NAVY, 700)
    f.text(59, 1133, "Live / Syncing", 15, TEAL, 700)
    for i, label in enumerate(("Overview", "Live Map", "Buses", "Alerts")):
        button(f, 58, 1151 + i * 39, 165, 31, label, TEAL, MINT)
    f.text(59, 1375, "Theme   ·   Logout", 15, MUTED, 600)

    for x, y, title in ((252, 1023, "Overview"), (746, 1023, "Live Map"),
                         (252, 1214, "Buses"), (746, 1214, "Alerts")):
        frame(f, x, y, 486, 180, title, "")
    for i, text in enumerate(("Fleet", "Recent", "Routes", "Open alerts")):
        button(f, 263 + 116 * i, 1067, 109, 28, text, TEAL, MINT, 14)
    f.text(263, 1119, "Peak hours · average occupancy", 15, NAVY, 700)
    f.text(263, 1140, "IST · last 14 days", 14, MUTED)
    f.line([(466, 1178), (716, 1178)], GRID, 1.3)
    for i, h in enumerate((17, 29, 44, 58, 37, 22)):
        f.rect(476 + i * 38, 1177 - h, 22, h, "#9ac9bd", None, 2)
    f.text(758, 1084, "Fleet counts · Route filter · Route overlay", 15, MUTED)
    f.text(758, 1104, "☑ Show last-known", 15, MUTED)
    button(f, 1120, 1070, 98, 30, "Fit fleet", TEAL, MINT, 14)
    map_view(f, 757, 1111, 462, 82, "", marker_count=3)

    f.text(264, 1275, "Latest-updated-first fleet table", 15, NAVY, 700)
    f.rect(263, 1288, 462, 71, SLATE, GRID, 5)
    f.text(273, 1311, "Bus / route   ·   Next stop + ETA   ·   Active / stale", 14, INK, 600)
    f.text(273, 1336, "OTD update age   ·   Occupancy bar and count / 50", 14, MUTED)
    f.rect(757, 1268, 462, 104, PINK, GRID, 5)
    f.text(769, 1293, "Bus / route  ·  Severity  ·  Status", 15, ROSE, 700)
    f.text(769, 1319, "Emergency alert message", 15, INK)
    f.text(769, 1345, "Relative alert time", 14, MUTED)
    f.text(32, 1444,
           "Schematic maps and chart. Passenger views append % to the incoming value. Staff views show counts against 50.",
           16, MUTED)
    return f
