"""Record the live showcase as a 60 fps PNG sequence using its manual clock."""

import argparse
import json
import sys
from pathlib import Path
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

from playwright.sync_api import Error, TimeoutError, sync_playwright


FPS = 60
TITLE_FRAMES = 10 * FPS
FINALE_HOLD_FRAMES = 2 * FPS
MAX_FRAMES = 18_000
DEFAULT_URL = "http://localhost:5175/"
CAPTURE_QUERY = {"capture": "1", "manualCapture": "1", "videoTitle": "1"}

READY = """() => {
    const showcase = window.__SHOWCASE__;
    return showcase?.captureState?.manual === true && showcase.currentSlide > 0;
}"""

STEP = """async () => {
    const showcase = window.__SHOWCASE__;
    await showcase.stepFrames(1);
    const state = showcase.captureState;
    const panel = state.slide === 17 && document.querySelector('.s17-launchpad');
    let finaleVisible = false;
    if (panel && !panel.hidden && panel.getClientRects().length > 0) {
        const style = getComputedStyle(panel);
        finaleVisible = style.visibility === 'visible' && style.opacity === '1';
    }
    return { ...state, finaleVisible };
}"""


def positive_int(value):
    number = int(value)
    if number < 1:
        raise argparse.ArgumentTypeError("expected a positive integer")
    return number


def capture_url(value):
    url = urlsplit(value)
    if url.scheme not in {"http", "https"} or not url.hostname:
        raise argparse.ArgumentTypeError("expected an absolute HTTP or HTTPS URL")
    query = [(key, item) for key, item in parse_qsl(url.query, keep_blank_values=True)
             if key not in CAPTURE_QUERY]
    query.extend(CAPTURE_QUERY.items())
    # A slide fragment can bypass the title and earlier slides.
    return urlunsplit(url._replace(query=urlencode(query), fragment=""))


def parse_args(argv=None):
    parser = argparse.ArgumentParser(
        description=__doc__,
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog=(
            "manifest.json stores one-based slide start frame numbers. "
            "Frame 1 is timecode 00:00:00:00.\n\n"
            "To encode the sequence, replace FRAMES with your output directory:\n"
            '  ffmpeg -n -framerate 60 -start_number 1 -i "FRAMES/frame-%06d.png" '
            '-c:v libx264 -vf "pad=ceil(iw/2)*2:ceil(ih/2)*2" -pix_fmt yuv420p showcase.mp4'
        ),
    )
    parser.add_argument("--output", type=Path, required=True, help="new directory for PNGs and manifest.json")
    parser.add_argument("--url", type=capture_url, default=DEFAULT_URL,
                        help=f"live showcase URL with any optional query parameters (default: {DEFAULT_URL})")
    parser.add_argument("--width", type=positive_int, default=1920, help="viewport width (default: 1920)")
    parser.add_argument("--height", type=positive_int, default=1080, help="viewport height (default: 1080)")
    parser.add_argument("--frames", type=positive_int, help="record this many frames for a partial capture")
    parser.add_argument("--channel", help="optional installed Chromium channel, such as chrome or msedge")
    return parser.parse_args(argv)


def format_timecode(frame):
    """Convert a one-based frame index to a 60 fps HH:MM:SS:FF timecode."""
    seconds, frames = divmod(frame - 1, FPS)
    minutes, seconds = divmod(seconds, 60)
    hours, minutes = divmod(minutes, 60)
    return f"{hours:02d}:{minutes:02d}:{seconds:02d}:{frames:02d}"


def record(page, args):
    response = page.goto(args.url, wait_until="domcontentloaded")
    if response is not None and not response.ok:
        raise RuntimeError(f"The showcase returned HTTP {response.status}")
    try:
        page.wait_for_function(READY, timeout=30_000)
    except TimeoutError as error:
        raise RuntimeError("The showcase did not start in manual capture mode within 30 seconds") from error

    page.keyboard.press("A")
    slide_start_frames = {}
    finale_start = None
    for frame in range(1, (args.frames or MAX_FRAMES) + 1):
        state = page.evaluate(STEP)
        if not state["manual"] or state["frame"] != frame:
            raise RuntimeError(f"Expected manual frame {frame}, got {state['frame']}")
        slide = state["slide"]
        title_holding = frame <= TITLE_FRAMES
        if state["titleHolding"] != title_holding or (title_holding and slide != 1):
            raise RuntimeError(f"Unexpected title state at frame {frame}, slide {slide}")

        image = page.screenshot(type="png")
        with (args.output / f"frame-{frame:06d}.png").open("xb") as file:
            file.write(image)

        if slide not in slide_start_frames:
            slide_start_frames[slide] = frame
            print(f"Slide {slide:02d}  {format_timecode(frame)}  frame {frame}", flush=True)

        if args.frames is None and state["finaleVisible"]:
            if finale_start is None:
                finale_start = frame
            if frame - finale_start >= FINALE_HOLD_FRAMES:
                break
        else:
            finale_start = None
    else:
        if args.frames is None:
            raise RuntimeError(
                f"Slide 17 Q&A did not stay fully visible for two simulated seconds "
                f"within {MAX_FRAMES:,} frames (last slide {slide})"
            )

    return {"fps": FPS, "frame_count": frame, "width": args.width, "height": args.height,
            "slide_start_frames": slide_start_frames}


def main(argv=None):
    args = parse_args(argv)
    try:
        args.output.mkdir(parents=True, exist_ok=False)
    except FileExistsError:
        print(f"Capture failed. Output already exists: {args.output}", file=sys.stderr)
        return 1
    except OSError as error:
        print(f"Capture failed. {error}", file=sys.stderr)
        return 1

    try:
        with sync_playwright() as playwright:
            with playwright.chromium.launch(channel=args.channel) as browser:
                page = browser.new_page(viewport={"width": args.width, "height": args.height}, device_scale_factor=1)
                manifest = record(page, args)
        with (args.output / "manifest.json").open("x", encoding="utf-8") as file:
            json.dump(manifest, file, indent=2)
            file.write("\n")
    except (Error, OSError, RuntimeError) as error:
        print(f"Capture failed. {error}", file=sys.stderr)
        return 1

    count = manifest["frame_count"]
    print(f"Wrote {count:,} frames ({format_timecode(count + 1)} at {FPS} fps) to {args.output}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
