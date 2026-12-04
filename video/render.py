"""Render the BusFlow player to silent scene clips, a master, or review PNGs."""

import argparse
from concurrent.futures import ProcessPoolExecutor, as_completed
from contextlib import contextmanager
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import multiprocessing
from pathlib import Path
import tempfile
from threading import Thread

import cv2
import numpy as np
from playwright.sync_api import sync_playwright


VIDEO = Path(__file__).absolute().parent
OUTPUT = VIDEO / "output"
FPS = 24
MODES = {
    "split1080": ((1920, 1080), "busflow_1080p_split_template.mp4", "scenes"),
    "motion60": ((1152, 1080), "busflow_60pct_motion_graphics.mp4", "scenes_motion60"),
}
SCENE_IDS = tuple(f"scene_{number:02d}" for number in range(1, 9))
OPTIONAL_SCRIPT = "/video/engine/scenes_5_to_8.js"


class AssetServer(ThreadingHTTPServer):
    request_queue_size = 64


class AssetHandler(SimpleHTTPRequestHandler):
    def log_message(self, *_args):
        pass

    def do_GET(self):
        if self.path == OPTIONAL_SCRIPT and not Path(self.translate_path(self.path)).is_file():
            self.send_response(200)
            self.send_header("Content-Type", "text/javascript; charset=utf-8")
            self.send_header("Content-Length", "0")
            self.end_headers()
            return
        super().do_GET()


@contextmanager
def asset_server():
    handler = partial(AssetHandler, directory=str(VIDEO.parent))
    with AssetServer(("127.0.0.1", 0), handler) as server:
        thread = Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            yield f"http://127.0.0.1:{server.server_port}/video/player.html"
        finally:
            server.shutdown()
            thread.join()


@contextmanager
def temporary_output(destination):
    destination.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(
        dir=destination.parent, prefix=f".{destination.stem}-", suffix=destination.suffix,
        delete=False,
    ) as handle:
        temporary = Path(handle.name)
    try:
        yield temporary
        temporary.replace(destination)
    finally:
        temporary.unlink(missing_ok=True)


@contextmanager
def video_writer(filename, size):
    writer = cv2.VideoWriter(str(filename), cv2.VideoWriter_fourcc(*"mp4v"), FPS, size)
    try:
        if not writer.isOpened():
            raise RuntimeError(f"OpenCV could not open its MP4 writer for {filename.name}")
        yield writer
    finally:
        writer.release()


@contextmanager
def player(url, mode):
    width, height = MODES[mode][0]
    errors = []
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        try:
            page = browser.new_page(viewport={"width": width, "height": height}, device_scale_factor=1)
            page.on("pageerror", lambda error: errors.append(str(error)))
            page.on("console", lambda msg: errors.append(msg.text) if msg.type == "error" else None)
            page.on("requestfailed", lambda request: errors.append(f"{request.url}: {request.failure}"))
            page.goto(f"{url}?headless=1&mode={mode}", wait_until="load")

            def check_errors():
                if errors:
                    raise RuntimeError("Chromium errors:\n" + "\n".join(dict.fromkeys(errors)))

            check_errors()
            page.wait_for_function("typeof window.__renderAtTime === 'function'")
            yield page, check_errors
            check_errors()
        finally:
            browser.close()


def read_timeline(url, mode, selected):
    with player(url, mode) as (page, check_errors):
        timeline = page.evaluate("""() => window.__BUSFLOW_TIMELINE.map(({ id, start, duration, beats }) => ({
            id, start, duration, available: Boolean(window.BUSFLOW_SCENES[id]),
            beatMidpoints: beats.map((beat, i) => (beat.start + (beats[i + 1]?.start ?? duration)) / 2),
        }))""")
        found = {item["id"]: item for item in timeline}
        missing = [scene_id for scene_id in selected if not found.get(scene_id, {}).get("available")]
        check_errors()
        if missing:
            raise RuntimeError("Selected scene modules are unavailable: " + ", ".join(missing))
    return [found[scene_id] for scene_id in selected]


def render_scene(url, mode, item, keyframes, beat_keyframes):
    scene_id, start, duration = item["id"], item["start"], item["duration"]
    size, _, scene_directory = MODES[mode]
    stills = []
    if keyframes:
        stills.append((OUTPUT / "keyframes" / f"{scene_id}.png", duration / 2))
    if beat_keyframes:
        stills.extend(
            (OUTPUT / "keyframes_beats" / f"{scene_id}_beat_{number:02d}.png", midpoint)
            for number, midpoint in enumerate(item["beatMidpoints"], 1)
        )
    count = round(duration * FPS)
    cv2.setNumThreads(1)

    with player(url, mode) as (page, check_errors):
        def draw(seconds):
            page.evaluate(
                "([id, local, globalTime, mode]) => window.__renderAtTime(id, local, globalTime, mode)",
                [scene_id, seconds, start + seconds, mode],
            )

        def capture(**options):
            return page.screenshot(animations="disabled", caret="hide", **options)

        draw(stills[0][1] if stills else 0)
        page.evaluate("""async () => {
            await document.fonts.ready;
            await Promise.all([...document.querySelectorAll('#motion-stage img')].map(image =>
                image.decode().catch(() => { throw new Error(`Could not load ${image.src}`); })));
        }""")
        check_errors()
        if stills:
            for index, (path, midpoint) in enumerate(stills):
                if index:
                    draw(midpoint)
                with temporary_output(path) as temporary:
                    temporary.write_bytes(capture(type="png"))
                    check_errors()
            return [path for path, _ in stills], 0

        path = OUTPUT / scene_directory / f"{scene_id}.mp4"
        with temporary_output(path) as temporary:
            with video_writer(temporary, size) as writer:
                for frame_index in range(count):
                    if frame_index:
                        draw(frame_index / FPS)
                    pixels = cv2.imdecode(np.frombuffer(capture(type="jpeg", quality=98), np.uint8), cv2.IMREAD_COLOR)
                    if pixels is None or (pixels.shape[1], pixels.shape[0]) != size:
                        raise RuntimeError(f"Invalid screenshot geometry for {scene_id}, frame {frame_index}")
                    writer.write(pixels)
            check_errors()
    return [path], count


def concatenate(clips, mode):
    size, name, _ = MODES[mode]
    destination = OUTPUT / name
    with temporary_output(destination) as temporary, video_writer(temporary, size) as writer:
        for path, expected in clips:
            reader = cv2.VideoCapture(str(path))
            try:
                count = 0
                while True:
                    success, pixels = reader.read()
                    if not success:
                        break
                    if (pixels.shape[1], pixels.shape[0]) != size:
                        raise RuntimeError(f"Invalid clip geometry in {path.name}")
                    writer.write(pixels)
                    count += 1
                if count != expected:
                    raise RuntimeError(f"Expected {expected} frames in {path.name}, decoded {count}")
            finally:
                reader.release()
    return destination


def parse_scenes(value):
    try:
        numbers = {int(number) for number in value.split(",")}
        if numbers and all(1 <= number <= len(SCENE_IDS) for number in numbers):
            return tuple(SCENE_IDS[number - 1] for number in sorted(numbers))
    except ValueError:
        pass
    raise argparse.ArgumentTypeError("use comma-separated scene numbers in the range 1–8")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--mode", choices=MODES, default="split1080")
    parser.add_argument("--workers", type=int, default=4, help="Chromium render processes (default: 4)")
    parser.add_argument("--scenes", type=parse_scenes, default=SCENE_IDS,
                        help="scene numbers such as 1,2,3,4; a master requires all eight")
    parser.add_argument("--keyframes", action="store_true", help="write one midpoint PNG per selected scene")
    parser.add_argument("--beat-keyframes", action="store_true",
                        help="write a midpoint PNG for each beat in the selected scenes")
    args = parser.parse_args()
    if args.workers < 1:
        parser.error("--workers must be at least 1")

    results = {}
    try:
        with asset_server() as url:
            items = read_timeline(url, args.mode, args.scenes)
            with ProcessPoolExecutor(max_workers=min(args.workers, len(items)),
                                     mp_context=multiprocessing.get_context("spawn")) as pool:
                futures = {
                    pool.submit(render_scene, url, args.mode, item, args.keyframes, args.beat_keyframes): item["id"]
                    for item in items
                }
                for future in as_completed(futures):
                    scene_id = futures[future]
                    try:
                        paths, count = future.result()
                    except Exception as exc:
                        for pending in futures:
                            pending.cancel()
                        raise RuntimeError(f"{scene_id}: {exc}") from exc
                    if count:
                        results[scene_id] = (paths[0], count)
                    for path in paths:
                        print(f"Wrote {path}", flush=True)
        if len(results) == len(SCENE_IDS):
            output = concatenate([results[scene_id] for scene_id in SCENE_IDS], args.mode)
            print(f"Wrote {output}", flush=True)
    except Exception as exc:
        parser.exit(1, f"Render failed: {exc}\n")


if __name__ == "__main__":
    multiprocessing.freeze_support()
    main()
