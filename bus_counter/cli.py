from __future__ import annotations

import argparse
from time import perf_counter
from dataclasses import replace
from pathlib import Path

from bus_counter.capture import CameraSettings, is_live_source
from bus_counter.config import load_config
from bus_counter.pipeline import PassengerCountingPipeline
from bus_counter.telemetry import create_publisher



def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="bus-counter")
    subparsers = parser.add_subparsers(dest="command", required=True)

    run_parser = subparsers.add_parser("run", help="Run the edge passenger counter")
    run_parser.add_argument("--source", required=True, help="USB camera index, CSI source (csi:0), or video path")
    run_parser.add_argument("--camera-size", type=_positive_int, nargs=2, metavar=("WIDTH", "HEIGHT"))
    run_parser.add_argument("--camera-fps", type=_positive_int, help="Request this capture rate from the live camera")
    run_parser.add_argument("--snapshot", help="Save the camera frame during --self-test")
    run_parser.add_argument("--config", default="configs/default.toml", help="Path to TOML config")
    default_model = next((path for path in ("models/head_detector.pt", "models/passenger_detector.pt", "yolov8n.pt")
                          if Path(path).exists()), "")
    run_parser.add_argument("--model", default=default_model, help="Path to MT-YOLO ONNX or PyTorch model")
    run_parser.add_argument("--density-model", default="", help="Optional diagnostic density model (.pt or .onnx)")

    run_parser.add_argument("--aux-model", default="", help="Path to auxiliary YOLO model for ensemble")
    run_parser.add_argument("--ensemble", action="store_true", help="Fuse a compatible auxiliary head detector")
    run_parser.add_argument("--mqtt-host", default=None, help="MQTT host override")
    run_parser.add_argument("--mqtt-port", type=int, default=None, help="MQTT port override")
    run_parser.add_argument("--mqtt-topic", default=None, help="MQTT topic override")
    run_parser.add_argument("--max-frames", type=int, default=None, help="Stop after N frames")
    run_parser.add_argument("--start-frame", type=int, default=0, help="Seek to frame N in a video file")
    run_parser.add_argument("--show", action="store_true", help="Show live detection + counting overlay window")
    run_parser.add_argument("--hold-at-end", action="store_true", help="Keep the video review window open after playback until Q or Escape")
    run_parser.add_argument("--lock-counting", action="store_true", help="Lock geometry and count reset controls during video validation; pause and density view remain available")
    run_parser.add_argument("--side-by-side", action="store_true", help="Start in density diagnostic view")
    run_parser.add_argument("--events-csv", default=None, help="Write one row per confirmed crossing")
    run_parser.add_argument("--output-video", default=None, help="Write annotated review video")
    cache_group = run_parser.add_mutually_exclusive_group()
    cache_group.add_argument("--save-detections", default=None, help="Cache detections for fast offline recounting")
    cache_group.add_argument("--replay-detections", default=None, help="Recount a clip using a saved detection cache")
    run_parser.add_argument("--initial-occupancy", type=int, default=0, help="Known onboard count at the start of the clip")
    run_parser.add_argument("--allow-inferred-origin", action="store_true",
                            help="Count long, directed tracks first seen inside the door gate")
    run_parser.add_argument("--skip-late-frames", type=int, default=0, help="Opt in to frame dropping during live display")
    run_parser.add_argument("--window-name", default="Bus Passenger Counter", help="Window title for --show mode")
    run_parser.add_argument(
        "--self-test",
        action="store_true",
        help="Open source, process one frame, print results, and exit",
    )
    run_parser.add_argument(
        "--no-realtime",
        action="store_true",
        help="Process every frame even if playback becomes slow",
    )

    args = parser.parse_args(argv)
    if args.command == "run":
        args.source = _parse_source(args.source)
        if isinstance(args.source, str) and args.source.startswith("csi:") and not args.source[4:].isdecimal():
            parser.error("CSI source must be csi:INDEX, for example csi:0")
        if (args.camera_size or args.camera_fps) and not is_live_source(args.source):
            parser.error("Camera settings require a USB or CSI camera source")
        if args.snapshot and not args.self_test:
            parser.error("--snapshot requires --self-test")
        try:
            return _run(args)
        except KeyboardInterrupt:
            return 130
    return 1


def _run(args) -> int:
    config = load_config(args.config)
    if args.allow_inferred_origin:
        config.geometry.allow_inferred_origin = True
    if args.aux_model:
        config = replace(config, ensemble=replace(config.ensemble, auxiliary_model_path=args.aux_model))
    mqtt_host = config.telemetry.mqtt_host if args.mqtt_host is None else args.mqtt_host
    mqtt_port = config.telemetry.mqtt_port if args.mqtt_port is None else args.mqtt_port
    mqtt_topic = config.telemetry.mqtt_topic if args.mqtt_topic is None else args.mqtt_topic

    publisher = create_publisher(mqtt_host, mqtt_port, mqtt_topic)
    pipeline = PassengerCountingPipeline(
        config=config,
        publisher=publisher,
        model_path=args.model or None,
        density_model_path=args.density_model or None,
        use_ensemble=args.ensemble,
        initial_occupancy=args.initial_occupancy,
        replay_detections_path=args.replay_detections,
    )

    camera_settings = CameraSettings(tuple(args.camera_size) if args.camera_size else None, args.camera_fps)

    if args.self_test:
        pipeline.self_test(args.source, camera_settings, args.snapshot)
        return 0

    started = perf_counter()
    stats = pipeline.run(
        args.source,
        max_frames=args.max_frames,
        start_frame=args.start_frame,
        save_detections_path=args.save_detections,
        show=args.show,
        hold_at_end=args.hold_at_end,
        lock_counting=args.lock_counting,
        window_name=args.window_name,
        realtime=not args.no_realtime,
        config_save_path=args.config,
        side_by_side=args.side_by_side,
        events_csv=args.events_csv,
        output_video=args.output_video,
        max_skip_frames=args.skip_late_frames,
        camera_settings=camera_settings,
    )
    print(
        "Processed "
        f"{stats.frames} frames; final occupancy={stats.occupancy}; "
        f"total_in={stats.entered}; total_out={stats.exited}; "
        f"frames_with_detections={stats.frames_with_detections}; peak_tracks={stats.peak_tracks}; "
        f"processing_seconds={stats.processing_seconds:.3f}; "
        f"processing_fps={stats.frames / max(stats.processing_seconds, 1e-9):.2f} "
        "(excludes decode, render, export and playback waits); "
        f"end_to_end_fps={stats.frames / max(perf_counter() - started, 1e-9):.2f}"
    )
    return 0


def _parse_source(source: str) -> str | int:
    try:
        return int(source)
    except ValueError:
        return source


def _positive_int(value: str) -> int:
    parsed = int(value)
    if parsed < 1:
        raise argparse.ArgumentTypeError("must be positive")
    return parsed


if __name__ == "__main__":  # pragma: no cover
    raise SystemExit(main())
