"""Create the calibrated doorway overlay and two archival screenshot figures."""

import json
import tomllib

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont, PngImagePlugin
from matplotlib import font_manager, patheffects
from matplotlib.patches import FancyArrowPatch, PathPatch, Rectangle
from matplotlib.path import Path as DrawingPath

from figure_style import (
    DPI, GRID, INK, MUTED, ORANGE, OUTPUT, REVIEW, ROOT, SCRATCH, TEAL,
    footnote, heading, plt, save,
)


FRAME_VIDEO = ROOT / "CameraModule" / "video5.mp4"
SNAPSHOT = ROOT / "review" / "video5_snapshot_420.jpg"
CONFIG = ROOT / "configs" / "raspberry_pi.toml"
TRACK_AUDIT = REVIEW / "v6_final_bus_count_audit.json"
PALE_TEAL = "#C4FFF1"
PALE_BLUE = "#D9F3FF"
PALE_GOLD = "#FFDF88"


def doorway_source():
    """Recover the snapshot's source frame before its prototype HUD was drawn."""
    snapshot = cv2.imread(str(SNAPSHOT))
    capture = cv2.VideoCapture(str(FRAME_VIDEO))
    capture.set(cv2.CAP_PROP_POS_FRAMES, 418)
    candidates = []
    try:
        # Compare an unannotated region below the gate around the snapshot index.
        region = np.s_[520:690, 580:960]
        for index in range(418, 424):
            ok, frame = capture.read()
            if not ok:
                raise ValueError(f"Cannot decode source frame {index}")
            error = np.abs(snapshot[region].astype(np.float32) - frame[region]).mean()
            candidates.append((error, index, frame))
    finally:
        capture.release()
    error, index, frame = min(candidates, key=lambda candidate: candidate[0])
    assert index == 420 and error < 3.0, (index, error)
    return index, cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)


def image_tag(ax, x, y, label, color="white", label_size=11):
    ax.text(x, y, label, color=color, size=label_size, weight="bold", va="center", zorder=9,
            bbox={"boxstyle": "round,pad=.32", "facecolor": INK, "edgecolor": color,
                  "linewidth": .8, "alpha": .96})


def schematic_axes(fig, bounds):
    ax = fig.add_axes(bounds)
    ax.set(xlim=(0, 10), ylim=(0, 6), xticks=[], yticks=[])
    ax.set_facecolor("#F5F8FB")
    for spine in ax.spines.values():
        spine.set_visible(True)
    ax.axhspan(2.02, 3.79, color="#DFEEF7", zorder=0)
    ax.axhline(2.91, color="#7CACC3", linewidth=1, linestyle=(0, (3, 3)))
    ax.text(.32, 4.88, "B · interior", color=MUTED, va="center", fontsize=8.8)
    ax.text(.32, 3.33, "Buffer", color=MUTED, va="center", fontsize=8.8)
    ax.text(.32, 1.04, "A · exterior", color=MUTED, va="center", fontsize=8.8)
    return ax


def doorway_geometry():
    with CONFIG.open("rb") as source:
        geometry = tomllib.load(source)["geometry"]
    width, height = geometry["frame_width"], geometry["frame_height"]
    x1, x2 = geometry["zone_x1"], geometry["zone_x2"]
    y1, y2 = geometry["zone_y1"], geometry["zone_y2"]
    mid = (y1 + y2) / 2
    assert geometry["interior_side"] == "above" and geometry["zone_angle"] == 0
    index, frame = doorway_source()
    assert frame.shape[:2] == (height, width)

    audit = json.loads(TRACK_AUDIT.read_text(encoding="utf-8-sig"))
    crossing = next(event for event in audit["controls"][0]["events"] if event["source_frame"] == index + 1)
    track = crossing["track_id"]
    first, second = crossing["recent_observed_centroids"][-2:]
    assert crossing["observed"] and crossing["direction"] == "entered" and first[1] < y1 and second[1] < y1

    fig = plt.figure(figsize=(15.5, 7.65))
    heading(fig, "Doorway geometry and crossing confirmation",
            f"Raspberry Pi profile  ·  {width} × {height} source pixels  ·  x = {x1}–{x2}  ·  "
            f"y = {y1}–{y2}  ·  {geometry['zone_angle']:g}° rotation  ·  Interior above")
    ax = fig.add_axes([.045, .157, .651, .714])
    ax.imshow(frame, extent=(0, width, height, 0))
    ax.set(xlim=(0, width), ylim=(height, 0))
    ax.set_axis_off()
    ax.add_patch(Rectangle((x1, y1), x2 - x1, y2 - y1, facecolor="#54C7FF", edgecolor="none", alpha=.27))
    ax.add_patch(Rectangle((x1, y1), x2 - x1, y2 - y1, facecolor="none", edgecolor=PALE_BLUE,
                           linewidth=2.0, path_effects=[patheffects.withStroke(linewidth=4.1, foreground=INK)]))
    guide = [patheffects.withStroke(linewidth=3.7, foreground=INK)]
    ax.plot([x1, x2], [mid, mid], color="white", linewidth=1.65, linestyle=(0, (7, 4)), path_effects=guide)
    ax.vlines([x1, x2], mid - 19, mid + 19, color="white", linewidth=2, path_effects=guide, zorder=5)

    image_tag(ax, 335, 244, "Interior Zone B  ·  above", PALE_TEAL)
    image_tag(ax, 335, 345, "Registration buffer", PALE_BLUE)
    image_tag(ax, 335, 567, "Exterior Zone A  ·  below", PALE_GOLD)
    ax.annotate("Finite centerline", xy=(692, mid), xytext=(735, 458), color="white", fontsize=10.4,
                weight="bold", ha="left", va="center", zorder=9,
                bbox={"boxstyle": "round,pad=.30", "facecolor": INK, "edgecolor": "white", "linewidth": .7},
                arrowprops={"arrowstyle": "-", "color": "white", "linewidth": 1.2})
    ax.annotate("Observed head centroid", xy=first, xytext=(1475, 115), color=PALE_GOLD, fontsize=10.5,
                weight="bold", ha="right", va="center", zorder=9,
                bbox={"boxstyle": "round,pad=.32", "facecolor": INK, "edgecolor": PALE_GOLD, "linewidth": .8},
                arrowprops={"arrowstyle": "-", "color": PALE_GOLD, "linewidth": 1.4,
                            "path_effects": [patheffects.withStroke(linewidth=3.0, foreground=INK)]})
    ax.scatter(*first, s=85, marker="o", facecolor=PALE_GOLD, edgecolor=INK, linewidth=1.8, zorder=10)
    arrow = FancyArrowPatch((1075, 623), (1075, 241), arrowstyle="-|>", mutation_scale=24,
                            linewidth=3, color=PALE_TEAL,
                            path_effects=[patheffects.withStroke(linewidth=6, foreground=INK)], zorder=8)
    ax.add_patch(arrow)
    image_tag(ax, 1109, 553, "IN", PALE_TEAL)

    fig.text(.719, .868, "Two-frame confirmation", weight="bold", fontsize=14, va="top")
    fig.text(.719, .828, f"Track {track} enters after two observed B frames.", color=MUTED, fontsize=9.8, va="top")
    confirmed = schematic_axes(fig, [.720, .531, .238, .264])
    points = np.array([(4.15, 1.00), (4.56, 2.91), (5.22, 4.39), (6.40, 5.16)])
    confirmed.plot(*points.T, linewidth=2.0, color=TEAL, zorder=3)
    confirmed.scatter(*points.T, s=45, color=TEAL, edgecolor="white", linewidth=.75, zorder=4)
    confirmed.text(4.47, .95, "Origin", color=TEAL, va="center", fontsize=9)
    confirmed.text(5.54, 4.25, f"{index} · first B", color=TEAL, va="center", fontsize=9)
    confirmed.text(6.70, 5.15, f"{index + 1} · IN", color=TEAL, va="center", fontsize=9, weight="bold")

    fig.text(.719, .475, "U-turn hesitation cancellation", weight="bold", fontsize=14, va="top")
    fig.text(.719, .435, "Example return to A before a second B frame.", color=MUTED, fontsize=9.8, va="top")
    cancelled = schematic_axes(fig, [.720, .157, .238, .245])
    trajectory = DrawingPath([(3.60, .75), (4.02, 2.35), (4.47, 4.35), (5.30, 4.42),
                              (6.22, 4.50), (6.80, 2.85), (7.17, 1.1)],
                             [DrawingPath.MOVETO] + [DrawingPath.CURVE4] * 6)
    cancelled.add_patch(PathPatch(trajectory, facecolor="none", edgecolor=ORANGE,
                                  linewidth=2, linestyle=(0, (4, 2))))
    cancelled.scatter([3.60, 5.30], [.75, 4.42], s=44, facecolor=ORANGE, edgecolor="white", linewidth=.75, zorder=4)
    cancelled.scatter(7.17, 1.1, marker="x", s=58, linewidth=2.0, color=ORANGE, zorder=4)
    cancelled.text(5.65, 4.61, "First B", color=ORANGE, va="center", fontsize=9)
    cancelled.text(7.47, 1.10, "Cancel", color=ORANGE, va="center", fontsize=9, weight="bold")

    fig.text(.045, .100, f"Source frame {index}, with the camera’s burned-in timestamp and counter retained.",
             fontsize=10.5, color=MUTED)
    footnote(fig, "Sources  ·  CameraModule/video5.mp4  ·  configs/raspberry_pi.toml  ·  Final v6 cached crossing audit")
    save(fig, "fig_13_doorway_geometry_overlay", "Doorway geometry and crossing confirmation",
         "CameraModule/video5.mp4 frame 420, matched to review/video5_snapshot_420.jpg; "
         "configs/raspberry_pi.toml; review/investigation/v6_final_bus_count_audit.json, track 27")


def screenshot_font(size, bold=False):
    font = font_manager.FontProperties(family="DejaVu Sans", weight="bold" if bold else "normal")
    return ImageFont.truetype(font_manager.findfont(font), size)


def composite(name, title, detail, panels, columns):
    captures = [(Image.open(path).convert("RGB"), label, description) for path, label, description in panels]
    cell_width = captures[0][0].width
    assert all(img.width == cell_width for img, _, _ in captures)
    frame, gap, header_height = 54, 46, 153
    card_label_height, pad = 112, 15
    rows = [captures[i:i + columns] for i in range(0, len(captures), columns)]
    row_heights = [max(img.height for img, _, _ in row) + card_label_height + 2 * pad for row in rows]
    width = 2 * frame + columns * (cell_width + 2 * pad) + (columns - 1) * gap
    height = header_height + sum(row_heights) + (len(rows) - 1) * gap + frame
    canvas = Image.new("RGB", (width, height), "white")
    draw = ImageDraw.Draw(canvas)
    title_font, panel_font = screenshot_font(55, True), screenshot_font(39, True)
    detail_font, card_detail_font = screenshot_font(32), screenshot_font(30)
    draw.text((frame, 33), title, font=title_font, fill=INK)
    draw.text((frame, 103), detail, font=detail_font, fill=MUTED)
    y = header_height
    for row, row_height in zip(rows, row_heights):
        for column, (img, label, description) in enumerate(row):
            x = frame + column * (cell_width + 2 * pad + gap)
            right, bottom = x + cell_width + 2 * pad, y + row_height
            draw.rectangle((x, y, right, bottom), fill="#F5F8FB", outline=GRID, width=3)
            draw.line((x, y, right, y), fill=TEAL, width=5)
            draw.text((x + pad + 8, y + 14), label, font=panel_font, fill=INK)
            draw.text((x + pad + 8, y + 64), description, font=card_detail_font, fill=MUTED)
            photo_y = y + pad + card_label_height + (row_height - card_label_height - 2 * pad - img.height) // 2
            canvas.paste(img, (x + pad, photo_y))
            draw.rectangle((x + pad - 1, photo_y - 1, right - pad, photo_y + img.height), outline="#A7BAC9", width=1)
        y += row_height + gap
    metadata = PngImagePlugin.PngInfo()
    metadata.add_text("Title", title)
    metadata.add_text("Description", "; ".join(path.relative_to(ROOT).as_posix() for path, _, _ in panels))
    OUTPUT.mkdir(parents=True, exist_ok=True)
    path = OUTPUT / f"{name}.png"
    canvas.save(path, dpi=(DPI, DPI), pnginfo=metadata)
    print(path)


def prototype_screenshots():
    composite("fig_19_prototype_vision_screenshots", "Doorway counting prototype",
              "Research UI captures with the source camera’s burned-in timestamp and U/D counts", (
        (REVIEW / "temporal_ui_rgb.jpg", "(a) RGB head tracking and doorway HUD",
         "Observed head boxes, track trails, registration buffer and boarding totals"),
        (REVIEW / "temporal_ui_density.jpg", "(b) Head-density diagnostic overlay",
         "Diagnostic view of image-plane head mass in the same doorway"),
    ), columns=1)

    archive = SCRATCH / "old_pdf_images"
    composite("fig_20_prototype_frontend_screenshots", "BusFlow frontend prototype",
              "Archived passenger, driver and authority interface captures", (
        (archive / "p49_img1.jpeg", "(a) Passenger stop search", "Origin and destination search with available buses"),
        (archive / "p49_img2.jpeg", "(b) Passenger live map tracking", "Bus DL51EV4391 · Route 264"),
        (archive / "p50_img1.jpeg", "(c) Driver dashboard", "Bus DL51EV3847 · Route 1616"),
        (archive / "p50_img2.jpeg", "(d) Authority live fleet map", "Delhi NCR · 5,716 live markers at capture"),
    ), columns=2)


if __name__ == "__main__":
    doorway_geometry()
    prototype_screenshots()
