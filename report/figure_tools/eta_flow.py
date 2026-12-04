"""Figure 14: Algorithm 3, following Figure B of the ETA architecture brief."""

from drawing import AMBER, BLUE, CREAM, ICE, MINT, MUTED, NAVY, SLATE, TEAL, WHITE, Figure


def eta_algorithm():
    f = Figure(13, "GPS map-matching & spatial Kalman filter",
               "Algorithm 3 • Proposed route-constrained inference from a trusted fix to per-stop ETAs", 1220, 1550)
    c = 434
    f.node(c, 175, 526, 52, "Canonical GPS fix and route / trip hints", ICE, BLUE, 19)
    f.diamond(c, 284, 526, 86, "Unique route pattern\nand trusted fix time?", size=19)
    f.node(c, 386, 526, 53, "Query directed shape edges in metric coordinates")
    f.node(c, 475, 526, 55, "Predict time-domain state [s, v] and covariance")
    f.node(c, 567, 526, 56, "Score projection, lateral error, heading and progress")
    f.diamond(c, 673, 526, 86, "Unambiguous match\nand plausible innovation?", size=19)
    f.node(c, 776, 526, 55, "Correct time-domain Kalman position and speed", ICE, BLUE)
    f.node(c, 873, 526, 59, "Ordered stop tracker\nCheck entry, dwell, departure or pass")
    f.diamond(c, 985, 526, 84, "Credible pace window\nor stop-boundary event?", size=19)
    f.node(c, 1091, 526, 59, "Record pace windows, completed links and dwell")
    f.node(c, 1240, 526, 60, "Correct active pace residual and predict downstream links", ICE, BLUE)
    f.node(c, 1341, 526, 63, "Sum remaining running time, intermediate dwell\nand downstream link times")
    f.node(c, 1454, 526, 64, "Publish arrivals, freshness, ETA mode and reason", MINT, TEAL, 18)

    f.card(831, 444, 354, 111, "Degraded / fallback branch",
           ["Keep raw or last trusted marker", "Coast only within policy bounds",
            "Use schedule if valid, else unavailable"], CREAM, AMBER, size=17)
    f.node(1080, 760, 200, 48, "Stale fix / expired ETA", CREAM, AMBER, 17)
    f.node(1060, 933, 229, 48, "Reuse link evidence\non next fix", ICE, BLUE, 17)
    f.card(831, 1017, 354, 79, "Pattern-specific statistics",
           ["Credible running and dwell samples (s)"], ICE, BLUE, size=17)
    f.card(831, 1129, 354, 86, "Select link references",
           ["Route defaults, past link pace and", "recent same-pattern peer pace"], ICE, BLUE, size=17)

    def down(y1, y2, label="", style="blue"):
        f.arrow((c, y1), (c, y2), style=style)
        if label:
            f.label(c + 12, (y1 + y2) / 2 + 5, label, 17,
                    TEAL if style == "teal" else BLUE, "start")

    down(201, 241, "Lat/lon, UTC fix time, speed (m/s), bearing and quality")
    down(327, 359.5, "Yes · shape + ordered stops")
    down(412.5, 447.5, "Local metric-edge candidates")
    down(502.5, 539, "Predicted s (m), covariance and step Δt (s)")
    down(595, 630, "Top match + runner-up margin")
    down(716, 748.5, "Accept · s (m), optional speed (m/s)")
    down(803.5, 843.5, "Filtered s (m), v (m/s) and UTC fix time")
    down(902.5, 943, "Stop state and observed boundaries")
    down(1027, 1061.5, "Yes · accepted windows or events")
    down(1120.5, 1210, "Own partial-link pace Δt / Δs (s/m)")
    down(1270, 1309.5, "Current and forecast link pace (s/m)")
    down(1372.5, 1422, "Travel and dwell (s)", "teal")

    f.arrow((697, 284), (1008, 284), (1008, 444), style="amber")
    f.label(842, 273, "No reliable route / time", 17, AMBER)
    f.arrow((697, 673), (796, 673), (796, 504), (831, 504), style="amber")
    f.label(809, 648, "Off-route, ambiguous", 17, AMBER, "start")
    f.label(809, 670, "or innovation rejected", 17, AMBER, "start")
    f.arrow((1185, 501), (1193, 501), (1193, 1454), (697, 1454), style="amber")
    f.arrow((1080, 736), (1080, 555), style="amber")

    f.arrow((171, 776), (75, 776), (75, 475), (171, 475), style="blue", dash=True)
    f.words(83, 576, ["Posterior", "for next fix"], 16, BLUE, 600, leading=20)
    f.arrow((171, 985), (122, 985), (122, 1240), (171, 1240), style="blue")
    f.label(136, 1177, "No · predict only", 17, BLUE, "start")
    f.arrow((171, 873), (48, 873), (48, 1341), (171, 1341))
    f.words(60, 1275, ["Link progress", "and residual", "dwell (s)"], 16, MUTED, 600, leading=20)

    f.arrow((697, 1091), (801, 1091), (801, 1055), (831, 1055), style="blue")
    f.label(768, 1043, "Seconds", 17, BLUE)
    f.arrow((1008, 1096), (1008, 1129), style="blue")
    f.arrow((1008, 1215), (1008, 1240), (697, 1240), style="blue")
    f.label(862, 1232, "Reference pace (s/m) and dwell (s)", 17, BLUE)
    f.arrow((1060, 1017), (1060, 957), style="blue", dash=True)

    f.legend(32, 1512, [("blue", "Accepted processing", 243), ("amber", "Degraded / fallback output", 303),
                        ("blue-dashed", "State and evidence carried forward", 350)])
    return f
