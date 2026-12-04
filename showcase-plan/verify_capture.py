"""Verify the live recording modes and save representative captured frames."""

import hashlib
import json
from pathlib import Path

from playwright.sync_api import sync_playwright


URL = "http://localhost:5175/"
PREVIEWS = Path(__file__).resolve().parent / "previews" / "video-polish"
MANUAL = "?capture=1&manualCapture=1&videoTitle=1"


def step(page, count):
    return page.evaluate("""count => {
        window.__SHOWCASE__.stepFrames(count);
        return window.__SHOWCASE__.captureState;
    }""", count)


def sample(page, name, save):
    image = page.screenshot(path=PREVIEWS / name if save else None)
    return hashlib.sha256(image).hexdigest()


def verify_take(browser, width, height, *, full=False, save=False, offline=False):
    page = browser.new_page(viewport={"width": width, "height": height}, device_scale_factor=1)
    if offline:
        page.route("**/*", lambda route: route.continue_() if route.request.url.startswith(URL) else route.abort())
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("console", lambda message: errors.append(message.text) if message.type == "error" or
            (message.type == "warning" and "webgl" in message.text.lower()) else None)
    page.goto(f"{URL}{MANUAL}#slide=9")
    page.wait_for_function("window.__SHOWCASE__?.currentSlide === 1")
    assert page.evaluate("""() => [...document.fonts]
        .filter(face => face.status === 'loaded').map(face => face.family).sort()
    """) == ["Caveat", "Inter", "JetBrains Mono", "Patrick Hand"]
    assert page.evaluate("window.__SHOWCASE__.captureState.frame") == 0
    page.keyboard.press("ArrowRight")
    page.wait_for_timeout(150)
    assert page.evaluate("window.__SHOWCASE__.captureState.frame") == 0
    page.keyboard.press("A")

    def title_at(frame):
        return {"manual": True, "frame": frame, "slide": 1, "titleHolding": True}

    def capture(name):
        filename = f"{name}.png" if (width, height) == (1280, 720) else f"{name}-{width}x{height}.png"
        return sample(page, filename, save)

    assert step(page, 1) == title_at(1)
    hashes = {"first": capture("01-title-frame-000001")}
    assert step(page, 599) == title_at(600)
    hashes["last"] = capture("02-title-frame-000600")
    assert step(page, 1) == {"manual": True, "frame": 601, "slide": 2, "titleHolding": False}
    hashes["next"] = capture("03-route-frame-000601")
    result = {"viewport": [width, height], "titleFrames": 600, "hashes": hashes}

    if full:
        starts = {1: 1, 2: 601}
        finale = None
        while page.evaluate("window.__SHOWCASE__.captureState.frame") < 18000:
            next_start, finale = page.evaluate("""() => {
                const stage = window.__SHOWCASE__;
                const before = stage.currentSlide;
                for (let i = 0; i < 120; i++) {
                    stage.stepFrames(1);
                    const state = stage.captureState;
                    if (state.slide !== before) return [[state.slide, state.frame], null];
                    if (document.querySelector('.s17-launchpad')?.style.opacity === '1') {
                        return [null, state.frame];
                    }
                }
                return [null, null];
            }""")
            if next_start:
                slide, frame = next_start
                assert slide == len(starts) + 1
                starts[slide] = frame
                if slide in {10, 13}:
                    assert step(page, 180)["slide"] == slide
                    hashes[f"slide{slide}"] = capture(f"slide-{slide}-decoded-photos")
            if finale:
                break
        assert list(starts) == list(range(1, 18))
        assert finale and step(page, 120)["slide"] == 17
        assert page.locator(".s17-launchpad").evaluate("(node) => node.style.opacity") == "1"
        hashes["finale"] = capture("04-qa-hold")
        result.update({"slideStartFrames": starts, "finaleStartFrame": finale, "frameCount": finale + 120})
    assert not errors, errors
    assert page.evaluate("window.__SHOWCASE__.webglErrors") == []
    page.close()
    return result


def verify_native_title(browser):
    page = browser.new_page(viewport={"width": 1280, "height": 720})
    page.goto(f"{URL}?videoTitle=1#slide=17")
    page.wait_for_function("window.__SHOWCASE__?.currentSlide === 1")
    page.keyboard.press("A")
    page.wait_for_function("window.__SHOWCASE__.currentSlide === 2", timeout=15000)
    duration = page.evaluate("""() => {
        const stage = window.__SHOWCASE__._mgr;
        return stage.clock.lastRawMs - stage.clock.videoTitleStart;
    }""")
    assert 10000 <= duration < 10250, duration
    page.close()
    return duration


def main():
    PREVIEWS.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as playwright, playwright.chromium.launch(
        channel="chrome", args=["--enable-gpu", "--use-angle=d3d11", "--ignore-gpu-blocklist"],
    ) as browser:
        checks = [verify_take(browser, 1920, 1080, save=True), verify_take(browser, 1280, 800, save=True)]
        first = verify_take(browser, 1280, 720, full=True, save=True)
        repeat = verify_take(browser, 1280, 720, full=True, offline=True)
        assert first == repeat, (first, repeat)
        checks.append(first)
        report = {"checks": checks, "repeatedPixelHashesMatchWithExternalRequestsBlocked": True,
                  "realTimeTitleTransitionObservedMs": verify_native_title(browser)}
    (PREVIEWS / "qa_report.json").write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
