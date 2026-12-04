"""Generate the four quantitative report figures from workspace evidence."""

import csv
import json
import re

import cv2
import numpy as np
from matplotlib.lines import Line2D
from matplotlib.patches import Rectangle
from matplotlib.ticker import MultipleLocator

from figure_style import (
    BLUE, BRIEFS, GRID, INK, MUTED, ORANGE, PURPLE, REVIEW, ROOT, SCRATCH,
    SLATE, TEAL, footnote, grid, heading, panel, plt, save,
)


VISION_BRIEF = BRIEFS / "vision_pi_brief.md"
ETA_BRIEF = BRIEFS / "eta_architecture_brief.md"
RESULTS = ROOT / "runs" / "detect" / "head_research_v7" / "results.csv"
METRICS = ("Precision", "Recall", "mAP50", "mAP50–95")


def csv_rows(path):
    with path.open(encoding="utf-8-sig", newline="") as source:
        return list(csv.DictReader(source))


def read_json(name):
    return json.loads((REVIEW / f"{name}.json").read_text(encoding="utf-8-sig"))


def detector_test_rows():
    """Preserve the brief's precision beyond the rounded Ultralytics logs."""
    lines = VISION_BRIEF.read_text(encoding="utf-8").splitlines()
    tests = {}
    for line in lines:
        cells = [cell.strip() for cell in line.strip("|").split("|")]
        if len(cells) == 7 and ("public" in cells[0].lower() or "SCUT-HEAD" in cells[0]):
            test = "SCUT" if "SCUT-HEAD" in cells[0] else "public"
            checkpoint = cells[1].removesuffix(" head")
            tests.setdefault(test, {})[checkpoint] = cells[2:6]
    assert list(tests["public"]) == ["Original", "v2", "v4", "v6", "v7"]
    assert list(tests["SCUT"]) == ["v6", "v7"]
    return tests


def detector_benchmarks():
    tests = detector_test_rows()
    fig = plt.figure(figsize=(13.6, 9.0))
    heading(fig, "Head detector benchmarks",
            "Held-out image tests (shared source-video groups noted in §5.2.1) and v7 validation curves")
    panel(fig, .045, .850, "(a) Public held-out test", "216 images / 2,827 heads  ·  640 px model input")
    panel(fig, .613, .850, "(b) Official SCUT-HEAD Part B test", "500 images / 9,446 heads  ·  416 px model input")
    panel(fig, .045, .417, "(c) v7 performance by training epoch", "Clean, expanded v7 validation set  ·  6 epochs")

    colors = dict(zip(tests["public"], (SLATE, BLUE, PURPLE, TEAL, ORANGE)))
    for test, bounds in (("public", [.072, .490, .484, .282]), ("SCUT", [.635, .490, .325, .282])):
        ax = fig.add_axes(bounds)
        labels = tests[test]
        x = np.arange(len(METRICS))
        width = (.78 if test == "public" else .86) / len(labels)
        for index, (name, values) in enumerate(labels.items()):
            bars = ax.bar(x + (index - (len(labels) - 1) / 2) * width,
                          [float(value) for value in values], width * (.94 if test == "public" else .84),
                          color=colors[name], label=name)
            ax.bar_label(bars, labels=values, padding=3, rotation=90 if test == "public" else 0,
                         fontsize=10, color=INK)
        ax.set_xticks(x, METRICS)
        ax.set(ylim=(0, 1.06), xlim=(-.48, len(METRICS) - .52))
        ax.set_yticks(np.arange(0, 1.01, .2))
        if test == "public":
            ax.set_ylabel("Score")
        grid(ax)
        ax.legend(ncols=len(labels), loc="upper center", bbox_to_anchor=(.5, 1.125),
                  frameon=False, fontsize=9.5, columnspacing=1.2, handlelength=1.1)

    rows = csv_rows(RESULTS)
    epochs = [int(row["epoch"]) for row in rows]
    assert epochs == [1, 2, 3, 4, 5, 6]
    ax = fig.add_axes([.072, .105, .888, .235])
    for label, field, color, marker in zip(METRICS, ("precision", "recall", "mAP50", "mAP50-95"),
                                            (BLUE, PURPLE, TEAL, ORANGE), ("o", "s", "^", "D")):
        ax.plot(epochs, [float(row[f"metrics/{field}(B)"]) for row in rows],
                linewidth=2, marker=marker, markersize=5, color=color, label=label)
    ax.set(xticks=epochs, xlim=(.85, 6.15), ylim=(.27, .85), xlabel="Training epoch", ylabel="Validation score")
    ax.yaxis.set_major_locator(MultipleLocator(.1))
    grid(ax)
    ax.legend(ncols=4, loc="upper right", bbox_to_anchor=(1.0, 1.21), frameon=False, fontsize=9.5)
    footnote(fig, "Sources  ·  Vision/Pi brief §5 (image tests)  ·  head_research_v7/results.csv (validation curves)")
    save(fig, "fig_15_detector_benchmarks", "Head detector benchmarks",
         "scratch/report_briefs/vision_pi_brief.md §5; runs/detect/head_research_v7/results.csv")


def clip_duration(path):
    capture = cv2.VideoCapture(str(path))
    try:
        assert capture.isOpened(), path
        return capture.get(cv2.CAP_PROP_FRAME_COUNT) / capture.get(cv2.CAP_PROP_FPS)
    finally:
        capture.release()


def draw_steps(ax, rows, total, duration, **style):
    seconds = [float(row["seconds"]) for row in rows]
    counts = [int(row[total]) for row in rows]
    ax.step([0, *seconds, duration], [0, *counts, counts[-1]], where="post", **style)
    return seconds, counts


def reference_timeline():
    final_path = REVIEW / "v6_final_bus_events.csv"
    host_path = SCRATCH / "pi_release_host_events.csv"
    early_path = REVIEW / "v6_early_bus_events.csv"
    reverse_path = REVIEW / "video5_reverse_live_events.csv"
    final, host, early, reverse = map(csv_rows, (final_path, host_path, early_path, reverse_path))
    parity_fields = ("frame", "seconds", "direction", "entered_total", "exited_total", "occupancy")
    assert [[row[field] for field in parity_fields] for row in final] == [
        [row[field] for field in parity_fields] for row in host
    ]
    assert [int(row["frame"]) for row in final] == [344, 362, 421, 539, 646, 709]
    assert len(final) == len(reverse) == 6 and len(early) == 7
    assert all(row["direction"] == "entered" for row in final + early)
    assert all(row["direction"] == "exited" for row in reverse)
    strap = next(row for row in early if int(row["frame"]) == 366)
    forward_end = clip_duration(ROOT / "CameraModule" / "video5.mp4")
    reverse_end = clip_duration(REVIEW / "video5_reverse.mp4")

    fig = plt.figure(figsize=(12.8, 8.3))
    heading(fig, "Reference crossing timeline", "Forward and reverse controls for the same overhead recording")
    panel(fig, .045, .842, "(a) Forward playback", "Final v6 PyTorch & Packaged ONNX identical at all 6 events")
    panel(fig, .045, .447, "(b) Fresh reverse playback control", "Six OUT events on the reversed clip, with its own playback clock")
    ax = fig.add_axes([.092, .517, .863, .234])
    draw_steps(ax, early, "entered_total", forward_end, color=SLATE, linewidth=1.65,
               linestyle=(0, (5, 3)), label="Early v6 PyTorch IN")
    times, counts = draw_steps(ax, final, "entered_total", forward_end, color=INK, linewidth=4.1,
                               marker="o", markersize=4, markevery=slice(1, -1),
                               label="Final v6 PyTorch IN")
    draw_steps(ax, host, "entered_total", forward_end, color="#76DFCB", linewidth=1.8,
               linestyle=(0, (3, 3)), marker="s", markersize=8, markerfacecolor="none",
               markeredgecolor=TEAL, markeredgewidth=1.25, markevery=slice(1, -1), label="Packaged ONNX IN")
    ax.hlines(0, 0, forward_end, color=INK, alpha=.40, linewidth=.9)
    ax.text(59.3, .29, "0 OUT (all forward runs)", ha="right", color=MUTED, fontsize=9.5)
    for time, count, row in zip(times, counts, final):
        first = count == 1
        ax.annotate(row["frame"], (time, count), xytext=(-6 if first else 6, -12),
                    ha="right" if first else "left", textcoords="offset points", fontsize=10, color=INK)
    strap_time, strap_count = float(strap["seconds"]), int(strap["entered_total"])
    ax.axvline(strap_time, color=ORANGE, linestyle=(0, (3, 3)), linewidth=1, alpha=.85, zorder=1)
    ax.scatter([strap_time], [strap_count], marker="x", color=ORANGE, s=58, linewidth=1.7, zorder=6)
    ax.annotate(f"Early v6 false strap crossing · Frame {strap['frame']} ({strap_time:.3f} s) · absent in final v6",
                (strap_time, strap_count), xytext=(1.2, 6.8), color=ORANGE, fontsize=9.4,
                bbox={"facecolor": "white", "edgecolor": "none", "pad": 2.5},
                arrowprops={"arrowstyle": "-", "color": ORANGE, "linewidth": 1.1})
    ax.legend(loc="lower right", bbox_to_anchor=(1, 1.01), ncols=3, frameon=False,
              fontsize=9, columnspacing=1.05, handlelength=2.4)
    ax.set(xlabel="Forward source time (s)", ylabel="Cumulative IN", ylim=(-.23, 7.65))

    rev_ax = fig.add_axes([.092, .125, .863, .238])
    reverse_times, reverse_counts = draw_steps(rev_ax, reverse, "exited_total", reverse_end,
                                               color=PURPLE, linewidth=2.7)
    rev_ax.scatter(reverse_times, reverse_counts, color=PURPLE, edgecolors="white", linewidths=.8, s=36, zorder=5)
    for time, count, row in zip(reverse_times, reverse_counts, reverse):
        rev_ax.annotate(row["frame"], (time, count), xytext=(5, -12), textcoords="offset points",
                        fontsize=10, color=PURPLE)
    rev_ax.set(xlabel="Reverse playback time (s)", ylabel="Cumulative OUT", ylim=(-.23, 6.65))
    for axis in (ax, rev_ax):
        axis.set_xlim(0, 60)
        axis.xaxis.set_major_locator(MultipleLocator(10))
        axis.yaxis.set_major_locator(MultipleLocator(1))
        grid(axis)
    footnote(fig, "Marker labels give frame indices in the respective playback order. Reverse playback tests direction on the same trajectories.")
    save(fig, "fig_16_reference_count_timeline", "Reference crossing timeline",
         "; ".join(str(path.relative_to(ROOT)) for path in (final_path, host_path, early_path, reverse_path)))


def density_summaries():
    variants = (
        ("density_neck_final", ("video5_frames", "external_front", "external_empty")),
        ("density_bayesian_early", ("video5_frames", "external_front", "external_empty")),
        ("density_bayesian_final", ("main", "front", "empty")),
    )
    records = []
    for (prefix, suffixes), epoch in zip(variants, (17, 3, 7)):
        main, frontal, empty = [read_json(f"{prefix}_{suffix}")["summary"] for suffix in suffixes]
        assert [item["frames"] for item in (main, frontal, empty)] == [9, 4, 5]
        assert all(item["checkpoint_epoch"] == epoch for item in (main, frontal, empty))
        records.append((main["count_mae"], main["spatial_l1"], frontal["count_mae"],
                        empty["bias"], main["uniform_same_count_spatial_l1"]))
    return np.array(records)


def control_triplet(controls, raw=False):
    by_mode = {row["mode"]: row for row in controls}
    prefix = "raw_" if raw else ""
    empty = by_mode["empty"]
    return (by_mode["forward"][prefix + "entered"], empty[prefix + "entered"] + empty[prefix + "exited"],
            by_mode["reverse"][prefix + "exited"])


def temporal_triplets(stem):
    controls = read_json(stem)["controls"]
    empty = {row["mode"]: len(row["events"]) for row in controls if row["cache"] is None}
    assert empty["forward_empty"] == empty["reverse_empty"] == 0
    results = []
    for cache in ("final", "early"):
        rows = {row["mode"]: row for row in controls if row["cache"] and f"v6_{cache}_bus" in row["cache"]}
        if cache == "early":
            assert [event["source_frame"] for event in rows["forward"]["rejected_events"]] == [366]
        results.append((rows["forward"]["entered"], empty["forward_empty"], rows["reverse"]["exited"]))
    return results


def density_validation():
    metrics = density_summaries()
    final_spatial = read_json("v6_final_density_crossing_audit")["controls"]
    early_spatial = read_json("v6_early_density_crossing_audit")["controls"]
    modes = (
        ("Raw final v6", (control_triplet(read_json("v6_final_bus_count_audit")["controls"]), None)),
        ("Raw early v6", (None, control_triplet(early_spatial, raw=True))),
        ("Spatial neck", (control_triplet(final_spatial), control_triplet(early_spatial))),
        ("Strict temporal · Neck", temporal_triplets("v6_temporal_neck_audit")),
        ("Strict temporal · Bayesian", temporal_triplets("v6_temporal_bayesian_audit")),
        ("Temporal + one-frame gap · Neck", temporal_triplets("v6_temporal_gap1_neck_audit")),
        ("Temporal + one-frame gap · Bayesian", temporal_triplets("v6_temporal_gap1_bayesian_audit")),
    )
    fig = plt.figure(figsize=(13.8, 8.6))
    heading(fig, "Density validation trade-offs", "Head-count and localization errors on sampled frames, and crossing outcomes on cached controls")
    panel(fig, .045, .848, "(a) Small frame benchmark", "Lower values indicate smaller errors or less predicted head mass on empty frames")
    panel(fig, .045, .485, "(b) Counting validator control matrix", "Event totals from forward, empty and reversed cache replays")

    palette = (BLUE, PURPLE, TEAL)
    models = ("Neck Ep17", "Bayesian Ep3", "Bayesian Ep7")
    fig.legend([Line2D([0], [0], marker="s", markersize=8, color=color, linestyle="none") for color in palette],
               models, ncols=3, loc="upper right", bbox_to_anchor=(.964, .849), frameon=False,
               fontsize=10, handletextpad=.3)
    for column, (title, ylabel, limit, step) in enumerate((
        ("Main, 9 frames", "Count MAE (heads)", .75, .20),
        ("Main, 9 frames", "Spatial L1", 4.2, 1),
        ("Unseen frontal, 4 frames", "Count MAE (heads)", 1.46, .4),
        ("Unseen empty, 5 frames", "False mean head count", .20, .05),
    )):
        ax = fig.add_axes([.085 + .232 * column, .591, .175, .159])
        ax.set(title=title, ylabel=ylabel, ylim=(0, limit), xlim=(-.56, 2.56))
        ax.title.set_fontsize(10.5)
        ax.yaxis.label.set_size(9.5)
        ax.yaxis.set_major_locator(MultipleLocator(step))
        x = np.arange(3)
        bars = ax.bar(x, metrics[:, column], color=palette, width=.65)
        labels = [f"{value:.3f}" for value in metrics[:, column]]
        if column == 3:
            labels[-1] = f"{metrics[-1, column]:.4f}"
        ax.bar_label(bars, labels=labels, padding=3, fontsize=9.5)
        ax.set_xticks([])
        grid(ax)
        ax.tick_params(labelsize=8.9)
    fig.text(.317, .565, "Same-count uniform L1, off scale (model order)", fontsize=8.4, color=MUTED)
    fig.text(.317, .543, "  /  ".join(f"{value:.2f}" for value in metrics[:, 4]), fontsize=9.2, weight="bold")

    matrix = fig.add_axes([.045, .126, .910, .290], frameon=False)
    row_count = len(modes)
    matrix.set(xlim=(0, 11.2), ylim=(0, row_count + 2.07))
    matrix.axis("off")
    start = 4.23
    width = (11.2 - start) / 6
    for index, group in enumerate(("Final v6 cache", "Early v6 cache")):
        x = start + index * 3 * width
        matrix.add_patch(Rectangle((x, row_count + 1.14), 3 * width, .91, facecolor=INK, edgecolor="white"))
        matrix.text(x + 1.5 * width, row_count + 1.59, group, ha="center", va="center", color="white", weight="bold")
    for index, label in enumerate(("Forward IN", "Empty events", "Reverse OUT") * 2):
        matrix.text(start + (index + .5) * width, row_count + .61, label, ha="center", va="center", fontsize=10, weight="bold")
    for row, (label, (final, early)) in enumerate(modes):
        y = row_count - 1 - row
        matrix.add_patch(Rectangle((0, y), start, 1, facecolor="#F0F4F8", edgecolor="white"))
        matrix.text(.125, y + .5, label, va="center", fontsize=11)
        for group, values in enumerate((final, early)):
            left = start + group * 3 * width
            if values is None:
                matrix.text(left + 1.5 * width, y + .5, "—", ha="center", va="center", color=MUTED)
                continue
            highlight = group == 1 and label.startswith("Temporal + one-frame gap")
            for column, value in enumerate(values):
                x = left + column * width
                fill = "#C9EAE4" if highlight else ("#F9E4D8" if value != (6, 0, 6)[column] else "#F0F5F8")
                matrix.add_patch(Rectangle((x, y), width, 1, facecolor=fill, edgecolor="white"))
                matrix.text(x + width / 2, y + .5, value, ha="center", va="center", fontsize=11,
                            weight="bold" if highlight else "normal", color=TEAL if highlight else INK)
    fig.text(.045, .094, "On Early v6, both one-frame-gap validators reject the frame-366 strap and recover all six reverse exits.",
             fontsize=9.4, color=MUTED)
    footnote(fig, "Sources  ·  Density evaluation JSON and cached crossing audits in review/investigation  ·  Vision/Pi brief §6")
    save(fig, "fig_17_density_validation_tradeoffs", "Density validation trade-offs",
         "scratch/report_briefs/vision_pi_brief.md §6; review/investigation/density_* evaluation summaries; "
         "v6_final_bus_count_audit.json, v6_{early,final}_density_crossing_audit.json, v6_temporal_*_audit.json")


def runtime_fps(path):
    log = path.read_text(encoding="utf-8-sig")
    summary = next(line for line in reversed(log.splitlines()) if line.startswith("Processed "))
    fields = dict(re.findall(r"(processing_fps|end_to_end_fps)=([0-9.]+)", summary))
    return float(fields["processing_fps"]), float(fields["end_to_end_fps"]) if "end_to_end_fps" in fields else None


def transfer_throughput():
    eta_studies = (
        ("Petersen et al. (2019)", "Copenhagen 4A · 32-link total\n15 min prediction horizon",
         ("Historical avg.", "LSTM", "ConvLSTM"), (3.23, 2.48, 1.99), "min", 4, 1),
        ("Kam et al. (2024)", "Johor Bahru · two bus services\nStudy test set, horizon unspecified in brief",
         ("XGBoost", "LightGBM"), (37.81, 30.07), "s", 50, 10),
        ("Paliwal & Biyani (2019)", "Delhi Route 1 · route-specific ETA\nStudy target, horizon unspecified in brief",
         ("LSTM", "Masked CNN"), (38.59, 30.40), "s", 50, 10),
    )
    brief = ETA_BRIEF.read_text(encoding="utf-8")
    assert all(f"{value:.2f} {unit} MAE" in brief
               for _, _, _, values, unit, _, _ in eta_studies for value in values)
    runtime_logs = (SCRATCH / "pi_release_host_run.log", SCRATCH / "pi_packaged_run.log",
                    REVIEW / "v6_temporal_locked_run.log")
    measured = [runtime_fps(path) for path in runtime_logs]
    assert measured == [(10.71, 9.22), (10.18, 9.04), (2.39, None)]

    fig = plt.figure(figsize=(13.6, 9.1))
    heading(fig, "ETA literature and counting throughput", "Published ETA error by study, alongside measured runtime on the Windows host")
    panel(fig, .045, .849, "(a) Published ETA MAE by study", "Each benchmark uses its own dataset, prediction target and axis")
    panel(fig, .045, .434, "(b) Measured runtime throughput", "Windows host logs  ·  Mounted Raspberry Pi field run pending")
    for index, (study, context, models, values, unit, limit, step) in enumerate(eta_studies):
        left = .056 + .305 * index
        ax = fig.add_axes([left, .539, .269, .158])
        fig.text(left, .772, study, fontsize=11.5, weight="bold", va="top")
        fig.text(left, .748, context, fontsize=9.1, color=MUTED, va="top", linespacing=1.28)
        labels = np.arange(len(models))
        bars = ax.bar(labels, values, color=[SLATE] * (len(models) - 1) + [TEAL], width=.62)
        ax.bar_label(bars, labels=[f"{value:.2f} {unit}" for value in values], padding=3, fontsize=9.5)
        ax.set(ylim=(0, limit), ylabel=f"MAE ({unit})", xlim=(-.5, len(models) - .5))
        ax.set_xticks(labels, models, fontsize=9.4)
        ax.yaxis.label.set_size(9.2)
        ax.yaxis.set_major_locator(MultipleLocator(step))
        grid(ax)
        ax.tick_params(labelsize=9)

    ax = fig.add_axes([.309, .131, .650, .224])
    labels = ("Packaged ONNX\nRelease verification", "Packaged ONNX\nRun 2",
              "Locked temporal fresh run\nPyTorch + neck density", "Mounted Raspberry Pi 4/5")
    x_limit = 12
    ax.set(xlim=(0, x_limit), ylim=(3.55, -.52), xlabel="Frames per second (FPS)")
    ax.set_yticks(range(4), labels, fontsize=10.2, color=INK)
    ax.xaxis.set_major_locator(MultipleLocator(2))
    grid(ax, axis="x")
    for row, (processing, end_to_end) in enumerate(measured):
        for value, color, offset in ((processing, BLUE, -.15), (end_to_end, TEAL, .15)):
            if value is None:
                continue
            bar = ax.barh(row + offset, value, height=.251, color=color)
            ax.bar_label(bar, fmt="%.2f", padding=4, fontsize=9.5)
    ax.text(.13, 2.17, "End-to-end FPS unreported", va="center", color=MUTED, fontsize=9.3)
    ax.text(.24, 3, "Pending field run", va="center", weight="bold", color=MUTED, fontsize=9.6,
            bbox={"boxstyle": "round,pad=.27", "facecolor": "white", "edgecolor": SLATE, "linestyle": "--"})
    ax.legend(handles=[Rectangle((0, 0), 1, 1, color=color, label=label)
                       for color, label in ((BLUE, "Processing FPS"), (TEAL, "End-to-end FPS"))],
              ncols=2, loc="lower right", bbox_to_anchor=(1, 1), frameon=False, fontsize=9.5)
    fig.text(.045, .055, "Processing FPS excludes decoding, rendering, export and playback waits.",
             fontsize=10, color=MUTED)
    fig.text(.045, .031, "Sources: Petersen et al. (2019), Kam et al. (2024), Paliwal & Biyani (2019), and Windows host logs",
             fontsize=10, color=MUTED)
    save(fig, "fig_18_transfer_and_fps_summary", "ETA literature and counting throughput",
         "scratch/report_briefs/eta_architecture_brief.md §5; " + "; ".join(str(path.relative_to(ROOT)) for path in runtime_logs))


if __name__ == "__main__":
    detector_benchmarks()
    reference_timeline()
    density_validation()
    transfer_throughput()
