from __future__ import annotations

import time

from bus_counter.config import GeometryConfig
from bus_counter.schemas import FusionOutput, Track


def _draw_zone_box(
    frame,
    zx1: int,
    zy1: int,
    zx2: int,
    zy2: int,
    angle: float,
    interior_side: str,
    width: int,
    height: int,
) -> None:
    cv2 = _cv2()
    import math
    import numpy as np

    x1, x2 = min(zx1, zx2), max(zx1, zx2)
    y1, y2 = min(zy1, zy2), max(zy1, zy2)
    cx = (x1 + x2) / 2.0
    cy = (y1 + y2) / 2.0
    w = max(10.0, float(x2 - x1))
    h = max(10.0, float(y2 - y1))
    half_w = w / 2.0
    half_h = h / 2.0

    rad = math.radians(angle)
    cos_a = math.cos(rad)
    sin_a = math.sin(rad)

    local_corners = [
        (-half_w, -half_h),
        (half_w, -half_h),
        (half_w, half_h),
        (-half_w, half_h),
    ]

    corners = [
        (int(round(cx + lx * cos_a - ly * sin_a)), int(round(cy + lx * sin_a + ly * cos_a)))
        for lx, ly in local_corners
    ]
    poly_pts = np.array(corners, dtype=np.int32).reshape((-1, 1, 2))

    # 1. Semi-transparent fill inside rotated polygon
    overlay = frame.copy()
    cv2.fillPoly(overlay, [poly_pts], (255, 190, 0))
    cv2.addWeighted(overlay, 0.14, frame, 0.86, 0, frame)

    # 2. Zone outline
    cv2.polylines(frame, [poly_pts], isClosed=True, color=(255, 210, 0), thickness=2, lineType=cv2.LINE_AA)

    # 3. Corner accents
    corner_len = min(18, int(w // 3), int(h // 3))
    if corner_len > 4:
        for i in range(4):
            p_curr = np.array(corners[i], dtype=np.float32)
            p_next = np.array(corners[(i + 1) % 4], dtype=np.float32)
            p_prev = np.array(corners[(i - 1) % 4], dtype=np.float32)

            v_next = p_next - p_curr
            len_next = np.linalg.norm(v_next)
            if len_next > 1e-3:
                v_next_unit = v_next / len_next
                p_accent1 = (p_curr + v_next_unit * corner_len).astype(np.int32)
                cv2.line(frame, tuple(corners[i]), tuple(p_accent1), (0, 255, 255), 3, cv2.LINE_AA)

            v_prev = p_prev - p_curr
            len_prev = np.linalg.norm(v_prev)
            if len_prev > 1e-3:
                v_prev_unit = v_prev / len_prev
                p_accent2 = (p_curr + v_prev_unit * corner_len).astype(np.int32)
                cv2.line(frame, tuple(corners[i]), tuple(p_accent2), (0, 255, 255), 3, cv2.LINE_AA)

    # 4. Zone header badge
    rot_str = f" | {angle:+.0f}°" if abs(angle) > 0.5 else ""
    badge_text = f"ENTRY/EXIT ZONE{rot_str}"

    top_mid_x = (corners[0][0] + corners[1][0]) // 2
    top_mid_y = (corners[0][1] + corners[1][1]) // 2
    label_x = max(8, min(width - 320, top_mid_x - 130))
    label_y = max(20, min(height - 10, top_mid_y - 10))
    label_w = 280
    label_h = 20

    badge_overlay = frame.copy()
    cv2.rectangle(badge_overlay, (label_x - 4, label_y - 14), (label_x + label_w, label_y + 6), (20, 24, 30), -1)
    cv2.addWeighted(badge_overlay, 0.8, frame, 0.2, 0, frame)
    cv2.rectangle(frame, (label_x - 4, label_y - 14), (label_x + label_w, label_y + 6), (255, 210, 0), 1)
    cv2.putText(frame, badge_text, (label_x, label_y), cv2.FONT_HERSHEY_SIMPLEX, 0.42, (0, 255, 255), 1, cv2.LINE_AA)

    # 5. Direction indicator arrows aligned with rotated box
    side_mode = interior_side.lower()
    # Local unit vectors:
    # "above" -> (0, -1) in local -> (lx*cos - ly*sin, lx*sin + ly*cos) = (sin_a, -cos_a)
    if side_mode == "above":
        dir_x, dir_y = sin_a, -cos_a
        tag = "IN (UP)"
    elif side_mode == "below":
        dir_x, dir_y = -sin_a, cos_a
        tag = "IN (DOWN)"
    elif side_mode == "left":
        dir_x, dir_y = -cos_a, -sin_a
        tag = "IN (LEFT)"
    else:  # "right"
        dir_x, dir_y = cos_a, sin_a
        tag = "IN (RIGHT)"

    arrow_len = 35.0
    arr_start_x = int(round(cx - dir_x * 10))
    arr_start_y = int(round(cy - dir_y * 10))
    arr_end_x = int(round(cx + dir_x * arrow_len))
    arr_end_y = int(round(cy + dir_y * arrow_len))
    cv2.arrowedLine(frame, (arr_start_x, arr_start_y), (arr_end_x, arr_end_y), (0, 255, 120), 3, tipLength=0.35)
    cv2.putText(frame, tag, (arr_end_x + 6, arr_end_y + 4), cv2.FONT_HERSHEY_SIMPLEX, 0.44, (0, 255, 120), 2, cv2.LINE_AA)


def draw_rgb_stream_overlay(
    frame,
    geometry: GeometryConfig,
    tracks: list[Track],
    output: FusionOutput,
    occupancy: int,
    entered_total: int,
    exited_total: int,
    draw_hint: str = "",
    boundary_segment_start: tuple[int, int] | None = None,
    boundary_segment_end: tuple[int, int] | None = None,
    preview_start: tuple[int, int] | None = None,
    preview_end: tuple[int, int] | None = None,
    highlight_tracks: set[int] | None = None,
    density_heatmap: np.ndarray | None = None,
    show_pip: bool = True,
    event_label: str = "",
    initial_occupancy: int = 0,
):
    """Draw the dedicated RGB video stream with bounding boxes, ByteTrack IDs, rotated zone box, and HUD."""
    cv2 = _cv2()
    import math
    import numpy as np

    height, width = frame.shape[:2]

    # --- Zone Bounding Box ---
    if boundary_segment_start is not None and boundary_segment_end is not None:
        zx1, zy1 = boundary_segment_start
        zx2, zy2 = boundary_segment_end
    else:
        zx1, zy1, zx2, zy2 = geometry.zone_box

    zone_angle = getattr(geometry, "zone_angle", 0.0)
    _draw_zone_box(frame, zx1, zy1, zx2, zy2, zone_angle, geometry.interior_side, width, height)

    # --- Live Drawing Preview (when dragging mouse) ---
    if preview_start is not None and preview_end is not None:
        px1, py1 = preview_start
        px2, py2 = preview_end
        p_xmin, p_xmax = min(px1, px2), max(px1, px2)
        p_ymin, p_ymax = min(py1, py2), max(py1, py2)

        prev_overlay = frame.copy()
        cv2.rectangle(prev_overlay, (p_xmin, p_ymin), (p_xmax, p_ymax), (0, 200, 255), -1)
        cv2.addWeighted(prev_overlay, 0.25, frame, 0.75, 0, frame)
        cv2.rectangle(frame, (p_xmin, p_ymin), (p_xmax, p_ymax), (0, 255, 255), 2, cv2.LINE_AA)
        cv2.circle(frame, (px1, py1), 5, (0, 255, 255), -1, cv2.LINE_AA)
        cv2.circle(frame, (px2, py2), 5, (0, 255, 255), -1, cv2.LINE_AA)
        cv2.putText(
            frame,
            f"Drawing Zone: {p_xmax - p_xmin}x{p_ymax - p_ymin} px",
            (p_xmin, max(18, p_ymin - 8)),
            cv2.FONT_HERSHEY_SIMPLEX,
            0.50,
            (0, 255, 255),
            1,
            cv2.LINE_AA,
        )

    # --- Track boxes & trails ---
    if highlight_tracks is None:
        highlight_tracks = set()

    # Calculate rotated box parameters for track testing
    zone_cx = (zx1 + zx2) / 2.0
    zone_cy = (zy1 + zy2) / 2.0
    zone_hw = abs(zx2 - zx1) / 2.0
    zone_hh = abs(zy2 - zy1) / 2.0
    rad = math.radians(zone_angle)
    cos_a = math.cos(rad)
    sin_a = math.sin(rad)

    for track in tracks:
        if getattr(track, "lost_frames", 0) > 0:
            continue
        if len(track.history) < 2:
            continue

        x1, y1, x2, y2 = [int(round(v)) for v in track.bbox]
        cx, cy = [int(round(v)) for v in track.centroid]

        # Check if inside rotated zone
        dx = cx - zone_cx
        dy = cy - zone_cy
        lx = dx * cos_a + dy * sin_a
        ly = -dx * sin_a + dy * cos_a
        is_inside = (abs(lx) <= zone_hw) and (abs(ly) <= zone_hh)

        is_highlighted = track.track_id in highlight_tracks

        if is_highlighted:
            box_color = (0, 255, 120)
            thickness = 3
            status_tag = " [COUNTED]"
        elif is_inside:
            box_color = (0, 220, 255)
            thickness = 2
            status_tag = " [IN ZONE]"
        else:
            box_color = (60, 200, 255)
            thickness = 2
            status_tag = ""

        cv2.rectangle(frame, (x1, y1), (x2, y2), box_color, thickness)
        cv2.circle(frame, (cx, cy), 4, (0, 0, 255), -1)
        cv2.putText(
            frame,
            f"ID {track.track_id}{status_tag}",
            (x1, max(14, y1 - 6)),
            cv2.FONT_HERSHEY_SIMPLEX,
            0.46,
            box_color,
            1,
            cv2.LINE_AA,
        )

        if len(track.history) > 1:
            recent_pts = track.history[-15:]
            for idx in range(1, len(recent_pts)):
                p1 = (int(round(recent_pts[idx - 1][0])), int(round(recent_pts[idx - 1][1])))
                p2 = (int(round(recent_pts[idx][0])), int(round(recent_pts[idx][1])))
                cv2.line(frame, p1, p2, (0, 200, 255), 2, cv2.LINE_AA)

    # --- RGB HUD panel ---
    compact = width < 900
    panel_w = min(width - 16, 300 if compact else 620)
    panel_h = 100 if compact else 130
    panel_y = 32 if not show_pip else 8
    panel_overlay = frame.copy()
    cv2.rectangle(panel_overlay, (8, panel_y), (8 + panel_w, panel_y + panel_h), (18, 18, 22), -1)
    cv2.addWeighted(panel_overlay, 0.75, frame, 0.25, 0, frame)
    cv2.rectangle(frame, (8, panel_y), (8 + panel_w, panel_y + panel_h), (70, 70, 85), 1)

    mode_color = (0, 255, 200) if "density" not in output.mode else (0, 190, 255)
    if compact:
        text1 = f"IN  {entered_total}    OUT  {exited_total}"
        text2 = f"NET  {entered_total - exited_total:+d}    TRACKS  {sum(t.lost_frames == 0 for t in tracks)}"
    else:
        text1 = f"BOARDING  {entered_total}    ALIGHTING  {exited_total}"
        text2 = f"EST. ONBOARD  {occupancy} (start {initial_occupancy})   |   TRACKS  {sum(t.lost_frames == 0 for t in tracks)}"
    title_y = panel_y + (24 if compact else 35)
    title_size = 0.52 if compact else 0.84
    cv2.putText(frame, text1, (16, title_y), cv2.FONT_HERSHEY_SIMPLEX, title_size, (0, 0, 0), 3, cv2.LINE_AA)
    cv2.putText(frame, text1, (16, title_y), cv2.FONT_HERSHEY_SIMPLEX, title_size, (255, 255, 255), 2, cv2.LINE_AA)

    second_y = panel_y + (48 if compact else 67)
    second_size = 0.46 if compact else 0.58
    cv2.putText(frame, text2, (16, second_y), cv2.FONT_HERSHEY_SIMPLEX, second_size, (0, 0, 0), 2, cv2.LINE_AA)
    cv2.putText(frame, text2, (16, second_y), cv2.FONT_HERSHEY_SIMPLEX, second_size, mode_color, 1, cv2.LINE_AA)

    density_info = ("RECENT DENSITY VALIDATES CROSSINGS" if output.mode=='discrete_tracking_density_temporal'
                    else "DENSITY VALIDATES CROSSINGS" if output.mode=='discrete_tracking_density_supported'
                    else "DENSITY MONITOR ON" if output.mode != "discrete_tracking" else "TRACKING")
    info_y = panel_y + (70 if compact else 94)
    cv2.putText(frame, density_info, (16, info_y), cv2.FONT_HERSHEY_SIMPLEX, 0.42, (0, 0, 0), 2, cv2.LINE_AA)
    cv2.putText(frame, density_info, (16, info_y), cv2.FONT_HERSHEY_SIMPLEX, 0.42, (190, 225, 255), 1, cv2.LINE_AA)

    hint = ("SPACE pause | H density | Q quit" if compact and draw_hint.startswith("Drag:")
            else draw_hint or "Drag: draw | [/]: rotate 5° | F: flip | H: density | R: reset | S: save | Q: quit")
    hint_y = panel_y + (94 if compact else 118)
    cv2.putText(frame, hint, (16, hint_y), cv2.FONT_HERSHEY_SIMPLEX, 0.36, (0, 0, 0), 2, cv2.LINE_AA)
    cv2.putText(frame, hint, (16, hint_y), cv2.FONT_HERSHEY_SIMPLEX, 0.36, (215, 215, 215), 1, cv2.LINE_AA)
    if event_label:
        event_y = height - 14 if compact else panel_y + panel_h + 28
        cv2.putText(frame, event_label, (16, event_y),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.75, (0, 0, 0), 3, cv2.LINE_AA)
        cv2.putText(frame, event_label, (16, event_y),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.75, (0, 255, 120), 2, cv2.LINE_AA)


    # PIP thumbnail
    if show_pip and density_heatmap is not None and density_heatmap.size > 0 and np.max(density_heatmap) > 0:
        h_map = np.asarray(density_heatmap, dtype=np.float32)
        if h_map.shape[:2] != (height, width):
            h_map = cv2.resize(h_map, (width, height), interpolation=cv2.INTER_LINEAR)
        max_val = max(1e-9, float(np.percentile(h_map, 99.2)))
        norm_map = np.clip((h_map / max_val) * 255.0, 0, 255).astype(np.uint8)
        color_heatmap = cv2.applyColorMap(norm_map, cv2.COLORMAP_TURBO)
        pip_w = 200
        pip_h = int(pip_w * (height / width))
        pip_x = width - pip_w - 12
        pip_y = 12
        pip_thumb = cv2.resize(color_heatmap, (pip_w, pip_h), interpolation=cv2.INTER_AREA)
        frame[pip_y : pip_y + pip_h, pip_x : pip_x + pip_w] = pip_thumb
        cv2.rectangle(frame, (pip_x, pip_y), (pip_x + pip_w, pip_y + pip_h), (0, 200, 255), 1)
        cv2.putText(frame, "DENSITY LIVE (H: dual)", (pip_x + 6, pip_y + 16), cv2.FONT_HERSHEY_SIMPLEX, 0.38, (255, 255, 255), 1, cv2.LINE_AA)

    return frame


def draw_density_stream_overlay(
    frame,
    geometry: GeometryConfig,
    output: FusionOutput,
    density_heatmap: np.ndarray | None = None,
    is_side_by_side: bool = True,
):
    """Draw the dedicated Density & Optical Flow Heatmap stream with Zone overlay."""
    cv2 = _cv2()
    import numpy as np

    height, width = frame.shape[:2]

    # 1. Colorize Density Heatmap
    if density_heatmap is not None and density_heatmap.size > 0 and np.max(density_heatmap) > 0:
        h_map = np.asarray(density_heatmap, dtype=np.float32)
        if h_map.shape[:2] != (height, width):
            h_map = cv2.resize(h_map, (width, height), interpolation=cv2.INTER_LINEAR)
        max_val = max(1.0, float(np.percentile(h_map, 99.2)))
        norm_map = np.clip((h_map / max_val) * 255.0, 0, 255).astype(np.uint8)
        color_heatmap = cv2.applyColorMap(norm_map, cv2.COLORMAP_TURBO)
        density_view = cv2.addWeighted(frame, 0.40, color_heatmap, 0.60, 0)
    else:
        density_view = frame.copy()

    # 2. Doorway Zone Box
    zx1, zy1, zx2, zy2 = geometry.zone_box
    zone_angle = getattr(geometry, "zone_angle", 0.0)
    _draw_zone_box(density_view, zx1, zy1, zx2, zy2, zone_angle, geometry.interior_side, width, height)


    # 3. Optical Flow Motion Vector Quiver Grid
    if getattr(output, "flow_grid", None) is not None and output.flow_grid.size > 0:
        flow = output.flow_grid
        flow_h, flow_w = flow.shape[:2]
        step = 32
        top_y = 0
        for gy in range(0, flow_h, step):
            for gx in range(step // 2, min(width, flow_w), step):
                fx = float(flow[gy, gx, 0])
                fy = float(flow[gy, gx, 1])
                mag = (fx**2 + fy**2)**0.5
                if mag > 0.4:
                    pt1 = (gx, top_y + gy)
                    pt2 = (int(round(gx + fx * 4.0)), int(round(top_y + gy + fy * 4.0)))
                    arrow_col = (0, 255, 255) if mag < 2.0 else (0, 100, 255)
                    cv2.arrowedLine(density_view, pt1, pt2, arrow_col, 2, tipLength=0.35)

    # 4. Dedicated Density HUD panel
    panel_w = min(width - 16, 440)
    panel_h = 105
    panel_y = 32 if is_side_by_side else 8
    panel_overlay = density_view.copy()
    cv2.rectangle(panel_overlay, (8, panel_y), (8 + panel_w, panel_y + panel_h), (18, 18, 22), -1)
    cv2.addWeighted(panel_overlay, 0.78, density_view, 0.22, 0, density_view)
    cv2.rectangle(density_view, (8, panel_y), (8 + panel_w, panel_y + panel_h), (0, 200, 255), 1)

    line1 = f"VISIBLE HEAD ESTIMATE: {output.visible_people:.2f}"
    line2 = f"HEAD ESTIMATE IN DOOR ZONE: {output.estimated_people:.2f}"
    line3 = f"RGB MOTION INTO BUS: {output.inward_flow_pixels:+.2f} px/frame" if output.flow_available else "RGB MOTION: awaiting consecutive frames"
    line4 = f"FLOW EST. IN {output.density_entered_estimate:.2f} / OUT {output.density_exited_estimate:.2f}"

    cv2.putText(density_view, line1, (16, panel_y + 22), cv2.FONT_HERSHEY_SIMPLEX, 0.48, (0, 0, 0), 2, cv2.LINE_AA)
    cv2.putText(density_view, line1, (16, panel_y + 22), cv2.FONT_HERSHEY_SIMPLEX, 0.48, (255, 255, 255), 1, cv2.LINE_AA)

    cv2.putText(density_view, line2, (16, panel_y + 44), cv2.FONT_HERSHEY_SIMPLEX, 0.46, (0, 0, 0), 2, cv2.LINE_AA)
    cv2.putText(density_view, line2, (16, panel_y + 44), cv2.FONT_HERSHEY_SIMPLEX, 0.46, (0, 255, 200), 1, cv2.LINE_AA)

    cv2.putText(density_view, line3, (16, panel_y + 66), cv2.FONT_HERSHEY_SIMPLEX, 0.42, (0, 0, 0), 2, cv2.LINE_AA)
    cv2.putText(density_view, line3, (16, panel_y + 66), cv2.FONT_HERSHEY_SIMPLEX, 0.42, (0, 220, 255), 1, cv2.LINE_AA)

    cv2.putText(density_view, line4, (16, panel_y + 88), cv2.FONT_HERSHEY_SIMPLEX, 0.40, (0, 0, 0), 2, cv2.LINE_AA)
    cv2.putText(density_view, line4, (16, panel_y + 88), cv2.FONT_HERSHEY_SIMPLEX, 0.40, (200, 200, 200), 1, cv2.LINE_AA)

    return density_view


def draw_counting_overlay(
    frame,
    geometry: GeometryConfig,
    tracks: list[Track],
    output: FusionOutput,
    occupancy: int,
    entered_total: int,
    exited_total: int,
    draw_hint: str = "",
    boundary_segment_start: tuple[int, int] | None = None,
    boundary_segment_end: tuple[int, int] | None = None,
    preview_start: tuple[int, int] | None = None,
    preview_end: tuple[int, int] | None = None,
    highlight_tracks: set[int] | None = None,
    density_heatmap: np.ndarray | None = None,
    side_by_side: bool = False,
    event_label: str = "",
    initial_occupancy: int = 0,
):
    """Draw either the RGB tracking view or the Density heatmap view (toggled with H key)."""
    cv2 = _cv2()
    import numpy as np

    height, width = frame.shape[:2]

    if not side_by_side:
        # Full-screen RGB tracking view with optional PIP density thumbnail
        return draw_rgb_stream_overlay(
            frame.copy(),
            geometry=geometry,
            tracks=tracks,
            output=output,
            occupancy=occupancy,
            entered_total=entered_total,
            exited_total=exited_total,
            draw_hint=draw_hint,
            boundary_segment_start=boundary_segment_start,
            boundary_segment_end=boundary_segment_end,
            preview_start=preview_start,
            preview_end=preview_end,
            highlight_tracks=highlight_tracks,
            density_heatmap=density_heatmap,
            show_pip=True,
            event_label=event_label,
            initial_occupancy=initial_occupancy,
        )

    # Full-screen Density heatmap & optical flow view
    density_view = draw_density_stream_overlay(
        frame.copy(),
        geometry=geometry,
        output=output,
        density_heatmap=density_heatmap,
        is_side_by_side=False,
    )

    # Add header banner
    cv2.rectangle(density_view, (0, 0), (width, 24), (20, 20, 24), -1)
    cv2.putText(density_view, "DENSITY HEATMAP & OPTICAL FLOW  |  Press H: switch to RGB", (12, 17),
                cv2.FONT_HERSHEY_SIMPLEX, 0.46, (0, 210, 255), 1, cv2.LINE_AA)

    # Also show IN/OUT/OCCUPANCY on density view so user always sees counts
    count_text = f"IN: {entered_total}  |  OUT: {exited_total}  |  OCCUPANCY: {occupancy}"
    cv2.putText(density_view, count_text, (width - 380, 17),
                cv2.FONT_HERSHEY_SIMPLEX, 0.46, (255, 255, 255), 1, cv2.LINE_AA)

    return density_view


def _cv2():
    try:
        import cv2
    except ImportError as exc:  # pragma: no cover
        raise RuntimeError("opencv-python is required for visualization") from exc
    return cv2
