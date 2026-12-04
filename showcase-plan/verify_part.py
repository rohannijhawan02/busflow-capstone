import argparse
import json
import os
import sys
from playwright.sync_api import sync_playwright


def verify(url: str, out_dir: str, keys: list[str], wait_entry_ms: int = 450, wait_rest_ms: int = 2000, wait_key_ms: int = 900, test_nav: bool = False, board_beats: int = 0, gpu: str = "default", channel: str | None = None):
    os.makedirs(out_dir, exist_ok=True)
    results = {
        "url": url,
        "viewports": {},
        "consoleErrors": [],
        "pageErrors": [],
        "webglWarnings": [],
    }

    with sync_playwright() as p:
        browser = p.chromium.launch(
            headless=True,
            channel=channel,
            args=["--enable-webgl", "--enable-unsafe-swiftshader"] + (
                ["--enable-gpu", "--use-gl=angle", f"--use-angle={gpu}", "--ignore-gpu-blocklist"] if gpu != "default" else []
            ),
        )

        for width, height in [(1920, 1080), (1280, 720), (1280, 800)]:
            vp_name = f"{width}x{height}"
            vp = {"width": width, "height": height}
            context = browser.new_context(viewport=vp)
            page = context.new_page()

            vp_console_err = []
            vp_page_err = []
            vp_webgl_warn = []

            def on_console(msg):
                txt = msg.text
                if msg.type == "error":
                    location = msg.location.get("url")
                    vp_console_err.append(f"{txt} ({location})" if location else txt)
                elif "WebGL" in txt or "THREE." in txt and ("warning" in msg.type or "ERROR" in txt):
                    if "deprecated" not in txt.lower():
                        vp_webgl_warn.append(txt)

            page.on("console", on_console)
            page.on("pageerror", lambda err: vp_page_err.append(str(err)))

            page.goto(url, wait_until="domcontentloaded")
            page.wait_for_selector("#webgl-canvas", timeout=10000)
            page.wait_for_timeout(wait_entry_ms)

            if vp_name == "1920x1080":
                page.screenshot(path=os.path.join(out_dir, "01_entry.png"))

            page.wait_for_timeout(wait_rest_ms)
            if vp_name == "1920x1080":
                page.screenshot(path=os.path.join(out_dir, "02_resting.png"))
            else:
                page.screenshot(path=os.path.join(out_dir, f"02_resting_{vp_name}.png"))

            board_results = []
            start_slide = page.evaluate("window.__SHOWCASE__?.currentSlide")
            if board_beats:
                tier_controls = {8: ("data-arch-tier", 3), 9: ("data-adr-tier", 4)}.get(start_slide)
                if start_slide == 14:
                    page.evaluate("""() => {
                        const voices = window.dynoTestVoices = [];
                        const createOscillator = AudioContext.prototype.createOscillator;
                        AudioContext.prototype.createOscillator = function () {
                            const oscillator = createOscillator.call(this);
                            const voice = { frequency: null, canceled: false };
                            voices.push(voice);
                            const setFrequency = oscillator.frequency.setValueAtTime.bind(oscillator.frequency);
                            oscillator.frequency.setValueAtTime = (frequency, time) => {
                                voice.frequency = frequency;
                                return setFrequency(frequency, time);
                            };
                            const stop = oscillator.stop.bind(oscillator);
                            oscillator.stop = (...args) => {
                                if (args.length === 0) voice.canceled = true;
                                return stop(...args);
                            };
                            return oscillator;
                        };
                    }""")
                    page.locator("#s14-sweep").click()
                    assert page.evaluate("window.dynoTestVoices.some(voice => voice.frequency === 72)")
                    for _ in range(4):
                        page.keyboard.press("R")
                    assert page.evaluate("""() => {
                        const hums = window.dynoTestVoices.filter(voice => voice.frequency === 72);
                        return hums.length === 5 && hums.filter(voice => !voice.canceled).length === 1;
                    }""")
                for blocked_key in ((">", "Space") if tier_controls or start_slide in (10, 11, 12, 13, 14, 15, 16, 17) else ("1", ">", "Space")):
                    page.keyboard.press(blocked_key)
                    assert page.evaluate("window.__SHOWCASE__.currentSlide") == start_slide
                    assert page.locator("body.board-focused").count() == 0
                # Space is a local comparison toggle on Slide 7. Restore its initial state.
                if start_slide == 7:
                    assert page.locator("#s7-compare").get_attribute("aria-pressed") == "false"
                    page.keyboard.press("Space")
                    assert page.locator("#s7-compare").get_attribute("aria-pressed") == "true"
                if start_slide == 9:
                    for shortcut in ("ArrowRight", "ArrowLeft", "ArrowRight"):
                        page.keyboard.press(shortcut)
                    page.wait_for_function("window.__SHOWCASE__._mgr.boardFocus.mesh === null")
                    assert not page.evaluate("window.__SHOWCASE__._mgr.advanceQueued")
                    assert page.evaluate("window.__SHOWCASE__._mgr.boardBeat") == 0
                    page.keyboard.press("ArrowRight")
                    page.wait_for_function("window.__SHOWCASE__._mgr.boardFocus.progress === 1")
                    page.keyboard.press("ArrowRight")
                    page.wait_for_function("window.__SHOWCASE__._mgr.boardFocus.mesh === null")
                    assert page.evaluate("window.__SHOWCASE__._mgr.boardBeat") == 1
                    page.keyboard.press("0")
                if tier_controls:
                    tier_attribute, tier_count = tier_controls
                    page.keyboard.press(str(tier_count))
                    assert page.locator(f'[{tier_attribute}="{tier_count - 1}"]').get_attribute("aria-pressed") == "true"
                if start_slide == 12:
                    page.keyboard.press("E")
                    assert page.locator("#s12-equation").get_attribute("aria-pressed") == "true"
                for index in range(board_beats):
                    page.keyboard.press("ArrowRight")
                    page.wait_for_function("window.__SHOWCASE__._mgr.boardFocus.progress === 1")
                    if tier_controls:
                        selected = page.locator(f'[{tier_attribute}][aria-pressed="true"]')
                        if index == 0:
                            assert selected.count() == 0
                        else:
                            assert selected.get_attribute(tier_attribute) == str(index - 1)
                    if start_slide == 10:
                        assert page.locator(f'[data-photo="{index}"]').get_attribute("aria-pressed") == "true"
                        page.wait_for_function("""() => {
                            const mesh = window.__SHOWCASE__._mgr.boardFocus.mesh;
                            return mesh.children[0]?.visible && mesh.children[0].material.uniforms.uProgress.value === 1;
                        }""")
                        page.evaluate("""() => new Promise(resolve => {
                            requestAnimationFrame(() => requestAnimationFrame(resolve));
                        })""")
                    if start_slide == 11:
                        assert page.locator(f'[data-doorway-mode="{index}"]').get_attribute("aria-pressed") == "true"
                    if start_slide == 12:
                        assert page.locator("#s12-equation").get_attribute("aria-pressed") == str(index == 1).lower()
                    if start_slide == 13:
                        assert page.locator(f'[data-workflow-role="{index}"]').get_attribute("aria-pressed") == "true"
                    if start_slide == 14:
                        assert page.locator(f'[data-results-bay="{index}"]').get_attribute("aria-pressed") == "true"
                    if start_slide == 15:
                        assert page.locator(f'[data-deliverable="{index}"]').get_attribute("aria-pressed") == "true"
                    if start_slide == 16:
                        assert page.locator(f'[data-learning-note="{index}"]').get_attribute("aria-pressed") == "true"
                        assert "Engineering lesson" in page.locator("#s16-lesson-text").aria_snapshot()
                    if start_slide == 17:
                        participant = ['Yash Agarwal', 'Manthan Jain', 'Rohan Nijhawan', 'Piyush Raj'][index // 2]
                        assert participant in page.locator("#s17-pass-text").aria_snapshot()
                        assert page.locator(f'[data-crew="{index // 2}"]').get_attribute("aria-pressed") == str(bool(index % 2)).lower()
                    dimensions = page.evaluate("""() => {
                        const {boardFocus: focus, camera} = window.__SHOWCASE__._mgr;
                        const bounds = focus.mesh.geometry.boundingBox;
                        const corners = [bounds.min, bounds.max].map((corner) => {
                            const point = corner.clone();
                            point.z = bounds.max.z;
                            return focus.mesh.localToWorld(point).project(camera);
                        });
                        return {
                            width: (corners[1].x - corners[0].x) / 2,
                            height: (corners[1].y - corners[0].y) / 2,
                            x: (corners[0].x + corners[1].x) / 2,
                            y: (corners[0].y + corners[1].y) / 2
                        };
                    }""")
                    assert 0.70 <= max(dimensions["width"], dimensions["height"]) <= 0.85, dimensions
                    assert abs(dimensions["x"]) < 0.01 and abs(dimensions["y"]) < 0.01, dimensions
                    board_results.append(dimensions)
                    if vp_name == "1920x1080" or start_slide in (14, 15) or index in (0, board_beats - 1):
                        page.screenshot(path=os.path.join(out_dir, f"03_board_{index + 1:02}_{vp_name}.png"))
                    page.keyboard.press("ArrowRight")
                    page.wait_for_function("window.__SHOWCASE__._mgr.boardFocus.mesh === null")
                    if index + 1 < board_beats:
                        assert page.evaluate("window.__SHOWCASE__._mgr.boardBeat") == index + 1
                if start_slide == 17:
                    page.get_by_role('heading', name='BusFlow Q&A').wait_for()
                    if vp_name == '1920x1080':
                        page.wait_for_function("document.querySelector('.s17-launchpad').style.opacity === '1'")
                        page.screenshot(path=os.path.join(out_dir, "03_interact_qa.png"))
                if page.evaluate("n => window.__SHOWCASE__._mgr.slides.some(s => s.id === n + 1)", start_slide):
                    page.wait_for_function("n => window.__SHOWCASE__.currentSlide === n", arg=start_slide + 1)
                page.evaluate("n => window.__SHOWCASE__.goToSlide(n)", start_slide)
                page.wait_for_function("n => window.__SHOWCASE__.currentSlide === n", arg=start_slide)

            if vp_name == "1920x1080":
                for idx, k in enumerate(keys, start=1):
                    page.keyboard.press(k)
                    page.wait_for_timeout(wait_key_ms)
                    safe_k = k.replace(" ", "Space")
                    page.screenshot(path=os.path.join(out_dir, f"03_interact_{idx}_{safe_k}.png"))

            if board_beats and start_slide == 8:
                for tier in range(3):
                    option = page.locator(f'[data-arch-tier="{tier}"]')
                    option.click()
                    assert option.get_attribute("aria-pressed") == "true"
                for tier in range(3):
                    page.keyboard.press(str(tier + 1))
                    assert page.locator(f'[data-arch-tier="{tier}"]').get_attribute("aria-pressed") == "true"
                page.keyboard.press("T")
                assert page.locator("#s8-trace").get_attribute("aria-pressed") == "true"
                tooltip = page.locator(".s8-packet-tooltip")
                tooltip.wait_for(state="visible")
                assert json.loads(tooltip.locator("code").inner_text())["net_delta"] == 1
                page.keyboard.press("O")
                assert page.locator("#s8-network").get_attribute("aria-pressed") == "true"
                assert page.locator("#s8-trace").get_attribute("aria-pressed") == "false"
                tooltip.wait_for(state="hidden")
                queue = 'window.__SHOWCASE__._mgr.slideRoot.getObjectByName("Simulated GNSS replay queue")'
                page.wait_for_function(f"{queue}.visible")
                page.keyboard.press("0")
                assert page.locator("#s8-network").get_attribute("aria-pressed") == "false"
                page.wait_for_function(f"!{queue}.visible")

            if board_beats and start_slide == 9:
                assert page.evaluate("""() => {
                    const gl = window.__SHOWCASE__._mgr.renderer.getContext();
                    return gl.getParameter(gl.STENCIL_BITS) > 0;
                }""")
                root = 'window.__SHOWCASE__._mgr.slideRoot'
                lens_mask = f'{root}.getObjectByName("slide09-stencil-mask")'
                first_tier = f'{root}.getObjectByName("slide09-tier-0")'
                last_tier = f'{root}.getObjectByName("slide09-tier-3")'
                spread = f'({last_tier}.position.y - {first_tier}.position.y)'
                for i in range(4):
                    page.keyboard.press(str(i + 1))
                    assert page.locator(f'[data-adr-tier="{i}"]').get_attribute("aria-pressed") == "true"
                page.wait_for_function(f"{last_tier}.position.z > 1.4")
                tab_positions = page.evaluate("""() => {
                    const {slideRoot, camera} = window.__SHOWCASE__._mgr;
                    return [0, 1, 2].map(i => {
                        const tier = slideRoot.getObjectByName('slide09-tier-' + i);
                        const p = tier.localToWorld(tier.position.clone().set(1.36, -0.10, 1.06)).project(camera);
                        return [(p.x + 1) * innerWidth / 2, (1 - p.y) * innerHeight / 2];
                    });
                }""")
                for shortcut, selector, active, reset in (
                    ("X", "#s9-blueprint", f"{lens_mask}.scale.x > 15", f"{lens_mask}.scale.x < 1.1"),
                    ("E", "#s9-fold", f"{spread} < 1.5", f"{spread} > 4.2"),
                ):
                    page.keyboard.press(shortcut)
                    assert page.locator(selector).get_attribute("aria-pressed") == "true"
                    page.wait_for_function(active)
                    if shortcut == "E":
                        for x, y in tab_positions:
                            page.mouse.click(x, y)
                        assert page.locator('[data-adr-tier="3"]').get_attribute("aria-pressed") == "true"
                    page.locator(selector).click()
                    assert page.locator(selector).get_attribute("aria-pressed") == "false"
                    page.wait_for_function(reset)
                lens_x = f"{lens_mask}.parent.position.x"
                page.mouse.move(width * 0.20, height * 0.40)
                page.wait_for_timeout(500)
                starting_x = page.evaluate(lens_x)
                page.mouse.move(width * 0.40, height * 0.40)
                page.wait_for_function(f"{lens_x} > {starting_x + 0.6}")
                if vp_name == "1920x1080":
                    page.screenshot(path=os.path.join(out_dir, "03_interact_pointer.png"))
                page.keyboard.press("0")
                assert page.locator('[data-adr-tier][aria-pressed="true"]').count() == 0

            if board_beats and start_slide == 10:
                manager = 'window.__SHOWCASE__._mgr'
                active_face = f'{manager}.boardFocus.mesh.material[4].uniforms'
                print_sizes = [(1284, 720), (1285, 750), (1284, 495), (1922, 1045)]
                for index in range(4):
                    page.keyboard.press(str(index + 1))
                    page.wait_for_function(f"{manager}.boardFocus.progress === 1")
                    assert page.evaluate(f"{manager}.boardFocus.mesh.userData.photoIndex") == index
                    page.wait_for_function(f"{active_face}.uCapture.value.image.naturalWidth === {print_sizes[index][0]}")
                    assert page.evaluate(f"{active_face}.uCapture.value.image.naturalHeight") == print_sizes[index][1]
                    if index == 0 and vp_name == "1920x1080":
                        page.mouse.move(width * 0.5, height * 0.46)
                        page.keyboard.down("Z")
                        page.wait_for_function(f"{active_face}.uZoom.value === 2.2 && {active_face}.uDevelop.value === 1")
                        page.screenshot(path=os.path.join(out_dir, "03_interact_zoom.png"))
                        page.keyboard.up("Z")
                        assert page.evaluate(f"{active_face}.uZoom.value") == 1
                    page.keyboard.press("ArrowLeft")
                    page.wait_for_function(f"{manager}.boardFocus.mesh === null")
                    assert page.locator('[data-photo][aria-pressed="true"]').count() == 0
                page.locator('[data-photo="0"]').click()
                page.wait_for_function(f"{manager}.boardFocus.progress === 1")
                page.keyboard.press("0")
                assert page.evaluate(f"{manager}.boardFocus.mesh === null")
                assert page.locator('[data-photo][aria-pressed="true"]').count() == 0
                x, y = page.evaluate("""() => {
                    const {slideRoot, camera} = window.__SHOWCASE__._mgr;
                    const anchor = slideRoot.getObjectByName('Polaroid 4');
                    const point = anchor.getWorldPosition(anchor.position.clone()).project(camera);
                    return [(point.x + 1) * innerWidth / 2, (1 - point.y) * innerHeight / 2];
                }""")
                page.mouse.click(x, y)
                page.wait_for_function(f"{manager}.boardFocus.progress === 1")
                assert page.evaluate(f"{manager}.boardFocus.mesh.userData.photoIndex") == 3
                page.keyboard.down("Z")
                assert page.evaluate(f"{active_face}.uAnchor.value.x") > 0.65
                page.keyboard.up("Z")
                page.keyboard.press("0")
                page.locator("#s10-pi").click()
                page.wait_for_function(f"{manager}.boardFocus.progress === 1")
                assert page.evaluate(f"{manager}.boardFocus.mesh.userData.piReference")
                page.wait_for_function(f"{active_face}.uCapture.value.image.src?.endsWith('/fig_12_deployment_diagram.png')")
                if vp_name == "1920x1080":
                    page.screenshot(path=os.path.join(out_dir, "03_interact_pi_reference.png"))
                page.keyboard.press("H")
                page.wait_for_function(f"{manager}.boardFocus.progress === 1")
                assert not page.evaluate(f"{manager}.boardFocus.mesh.userData.piReference")
                page.keyboard.press("0")
                page.locator("#s10-develop").click()
                page.wait_for_function("""() => {
                    const root = window.__SHOWCASE__._mgr.slideRoot;
                    const mesh = root.getObjectByProperty('name', 'Polaroid');
                    return mesh?.material[4].uniforms.uDevelop.value < 0.15;
                }""")
                if vp_name == "1920x1080":
                    page.screenshot(path=os.path.join(out_dir, "03_interact_develop.png"))

            if board_beats and start_slide == 11:
                page.wait_for_function("""() =>
                    window.__SHOWCASE__._mgr.busRig.getObjectByName('leftRoofFlap').rotation.x < -2.14
                """)
                page.keyboard.press("0")
                for index in range(3):
                    page.keyboard.press(str(index + 1))
                    mode = page.locator(f'[data-doorway-mode="{index}"]')
                    assert mode.get_attribute("aria-pressed") == "true"
                page.keyboard.press("2")
                page.keyboard.press("C")
                step = page.locator("#s11-step")
                frame = int(step.inner_text().split()[-1])
                for _ in range(32 - frame):
                    page.keyboard.press("C")
                assert int(step.inner_text().split()[-1]) == 32
                if vp_name == "1920x1080":
                    page.screenshot(path=os.path.join(out_dir, "03_interact_scarf.png"))
                page.keyboard.press("3")
                for key, selector in (("P", "#s11-baseline"), ("F", "#s11-density")):
                    page.keyboard.press(key)
                    assert page.locator(selector).get_attribute("aria-pressed") == "true"
                assert page.evaluate("!document.fullscreenElement")
                step = page.locator("#s11-step")
                page.keyboard.press("C")
                assert page.locator("#s11-resume").is_visible()
                before_step = int(step.inner_text().split()[-1])
                page.keyboard.press("C")
                assert int(step.inner_text().split()[-1]) == before_step + 1
                if vp_name == "1920x1080":
                    for _ in range(28 - int(step.inner_text().split()[-1])):
                        page.keyboard.press("C")
                    page.screenshot(path=os.path.join(out_dir, "03_interact_density.png"))
                page.locator("#s11-resume").click()
                assert not page.locator("#s11-resume").is_visible()
                page.keyboard.press("0")
                assert page.locator('[data-doorway-mode="0"]').get_attribute("aria-pressed") == "true"
                assert page.locator("#s11-density").get_attribute("aria-pressed") == "false"
                assert page.locator("#s11-baseline").get_attribute("aria-pressed") == "false"

            if board_beats and start_slide == 12:
                page.keyboard.press("0")
                controls = page.locator("#slide-controls-dock").bounding_box()
                navigation = page.locator("#nav-hint").bounding_box()
                assert controls["x"] + controls["width"] < navigation["x"]
                for index in range(3):
                    page.keyboard.press(str(index + 1))
                    assert page.locator(f'[data-eta-case="{index}"]').get_attribute("aria-pressed") == "true"
                page.locator('[data-eta-case="0"]').click()
                page.keyboard.press("D")
                assert page.locator("#s12-day").get_attribute("aria-pressed") == "false"
                page.keyboard.press("E")
                assert page.locator("#s12-equation").get_attribute("aria-pressed") == "true"
                page.keyboard.press("R")
                page.wait_for_function("""() => {
                    const {busRig, slideRoot} = window.__SHOWCASE__._mgr;
                    const ghost = slideRoot.getObjectByName('motionOnlyGhost');
                    return Math.abs(busRig.position.x - 2.60) < 0.0001 && ghost.position.x > 3.15;
                }""")
                page.wait_for_timeout(100)
                assert page.evaluate("Math.abs(window.__SHOWCASE__._mgr.busRig.position.x - 2.60) < 0.0001")
                if vp_name == "1920x1080":
                    page.screenshot(path=os.path.join(out_dir, "03_interact_dwell.png"))
                page.keyboard.press("0")
                assert page.locator('[data-eta-case="0"]').get_attribute("aria-pressed") == "true"
                assert page.locator("#s12-day").get_attribute("aria-pressed") == "true"
                assert page.locator("#s12-equation").get_attribute("aria-pressed") == "false"

            if board_beats and start_slide == 13:
                page.keyboard.press("0")
                page.keyboard.press("S")
                page.keyboard.press("H")
                assert "24 of 50" in page.locator("#s13-count").get_attribute("aria-label")
                page.wait_for_function("document.getElementById('s13-count').ariaLabel.includes('25 of 50')")
                assert "Authority received" not in page.locator("#s13-alert").get_attribute("aria-label")
                page.wait_for_function("document.getElementById('s13-alert').ariaLabel.includes('Authority received')")
                if vp_name == "1920x1080":
                    page.screenshot(path=os.path.join(out_dir, "03_interact_alert.png"))
                page.keyboard.press("ArrowRight")
                page.wait_for_function("window.__SHOWCASE__._mgr.boardFocus.progress === 1")
                page.keyboard.press("V")
                page.wait_for_function("""() => {
                    const focus = window.__SHOWCASE__._mgr.boardFocus;
                    return focus.progress === 1 && focus.mesh.userData.portalCapture
                        && focus.mesh.material.map.userData.captureReady;
                }""")
                if vp_name == "1920x1080":
                    page.screenshot(path=os.path.join(out_dir, "03_interact_portal_capture.png"))
                page.keyboard.press("ArrowRight")
                page.wait_for_function("window.__SHOWCASE__._mgr.boardFocus.mesh === null")
                page.keyboard.press("ArrowRight")
                page.wait_for_function("""() => {
                    const { boardFocus, boardBeat } = window.__SHOWCASE__._mgr;
                    return boardBeat === 1 && boardFocus.progress === 1
                        && boardFocus.mesh.parent.name === 'slide13DriverBoard';
                }""")
                page.keyboard.press("ArrowLeft")
                page.wait_for_function("window.__SHOWCASE__._mgr.boardFocus.mesh === null")
                page.keyboard.press("0")
                assert page.locator("#s13-flip").get_attribute("aria-pressed") == "false"
                assert "24 of 50" in page.locator("#s13-count").get_attribute("aria-label")

            if board_beats and start_slide == 14:
                page.keyboard.press("0")
                page.wait_for_function("window.__SHOWCASE__._mgr.busRig.position.y === 0.48")
                page.wait_for_function("Math.abs(window.__SHOWCASE__._mgr.camera.rotation.x) < 0.001")
                for index in range(3):
                    page.keyboard.press(str(index + 1))
                    assert page.locator(f'[data-throttle="{index}"]').get_attribute("aria-pressed") == "true"
                    page.keyboard.press(f"F{index + 1}")
                    page.wait_for_function("window.__SHOWCASE__._mgr.boardFocus.progress === 1")
                    assert page.locator(f'[data-results-bay="{index}"]').get_attribute("aria-pressed") == "true"
                    page.keyboard.press("ArrowLeft")
                    page.wait_for_function("window.__SHOWCASE__._mgr.boardFocus.mesh === null")
                assert page.evaluate("window.__SHOWCASE__._mgr.boardBeat") == 0
                detents = page.evaluate("""() => {
                    const {slideRoot, camera} = window.__SHOWCASE__._mgr;
                    return [2, 0, 1].map(index => {
                        const detent = slideRoot.getObjectByName(`Throttle detent ${index}`);
                        const p = detent.getWorldPosition(detent.position.clone()).project(camera);
                        return [index, (p.x + 1) * innerWidth / 2, (1 - p.y) * innerHeight / 2];
                    });
                }""")
                for index, x, y in detents:
                    page.mouse.click(x, y)
                    assert page.locator(f'[data-throttle="{index}"]').get_attribute("aria-pressed") == "true"
                page.wait_for_function("""() => {
                    const {busRig, slideRoot} = window.__SHOWCASE__._mgr;
                    const roller = slideRoot.getObjectByName('Striped roller');
                    return Math.abs(roller.rotation.z + busRig.spinWheels(0) * (0.275 * 0.83 / 0.24)) < 1e-6;
                }""")
                page.keyboard.press("R")
                if vp_name == "1920x1080":
                    page.wait_for_timeout(600)
                    page.screenshot(path=os.path.join(out_dir, "03_interact_diagnostic.png"))
                    page.keyboard.press("F3")
                    page.wait_for_function("window.__SHOWCASE__._mgr.boardFocus.progress === 1")
                    page.keyboard.press("R")
                    page.wait_for_function("""() => {
                        const trace = window.__SHOWCASE__._mgr.slideRoot.getObjectByName('Illustrative ETA trace');
                        return trace.geometry.drawRange.count > 120 && trace.geometry.drawRange.count < 380;
                    }""")
                    page.screenshot(path=os.path.join(out_dir, "03_interact_plotter.png"))
                    page.keyboard.press("ArrowLeft")
                    page.wait_for_function("window.__SHOWCASE__._mgr.boardFocus.mesh === null")
                page.keyboard.press("0")
                assert page.locator('[data-throttle="0"]').get_attribute("aria-pressed") == "true"

            if board_beats and start_slide == 15:
                manifest_alpha = """() => {
                    const mesh = window.__SHOWCASE__._mgr.slideRoot.getObjectByName('Conductor manifest');
                    const canvas = mesh.material.map.image;
                    const ctx = canvas.getContext('2d');
                    const row = Math.round((0.5 - 0.26 / 1.02) * canvas.height);
                    return [-0.54, -0.18, 0.18, 0.54].map(x => {
                        const column = Math.round((0.5 + x / 1.5) * canvas.width);
                        return ctx.getImageData(column, row, 1, 1).data[3];
                    });
                }"""
                page.wait_for_function("Math.abs(window.__SHOWCASE__._mgr.busRig.position.x - 16.15) < 1e-6")
                page.wait_for_function(f"() => ({manifest_alpha})().every(alpha => alpha === 0)")
                page.keyboard.press("T")
                assert all(page.evaluate(manifest_alpha))
                page.wait_for_function(f"() => ({manifest_alpha})().filter(alpha => alpha === 0).length === 2")
                if vp_name == "1920x1080":
                    page.screenshot(path=os.path.join(out_dir, "03_interact_manifest.png"))
                page.wait_for_function(f"() => ({manifest_alpha})().every(alpha => alpha === 0)")
                page.locator("#s15-pack").click()
                assert page.locator("#s15-pack").get_attribute("aria-pressed") == "true"
                page.wait_for_function(f"() => ({manifest_alpha})().every(alpha => alpha !== 0)")
                page.keyboard.press("ArrowRight")
                page.wait_for_function("window.__SHOWCASE__._mgr.boardFocus.progress === 1")
                assert page.locator('[data-deliverable="0"]').get_attribute("aria-pressed") == "true"
                assert page.locator("#s15-pack").get_attribute("aria-pressed") == "false"
                page.keyboard.press("ArrowLeft")
                page.wait_for_function("window.__SHOWCASE__._mgr.boardFocus.mesh === null")
                for index in range(4):
                    page.keyboard.press(str(index + 1))
                    page.wait_for_function("window.__SHOWCASE__._mgr.boardFocus.progress === 1")
                    assert page.locator(f'[data-deliverable="{index}"]').get_attribute("aria-pressed") == "true"
                    page.keyboard.press("ArrowLeft")
                    page.wait_for_function("window.__SHOWCASE__._mgr.boardFocus.mesh === null")
                hitpoints = page.evaluate("""() => {
                    const {slideRoot, camera} = window.__SHOWCASE__._mgr;
                    const targets = [];
                    slideRoot.getObjectByName('retrofit-crate').traverse((node) => {
                        if (!node.isMesh || !node.name.endsWith('-hit') || !Number.isInteger(node.userData.deliverable)) return;
                        const p = node.getWorldPosition(node.position.clone()).project(camera);
                        targets.push([node.userData.deliverable, (p.x + 1) * innerWidth / 2, (1 - p.y) * innerHeight / 2]);
                    });
                    return targets;
                }""")
                assert len(hitpoints) == 8
                for index, x, y in hitpoints:
                    page.mouse.click(x, y)
                    page.wait_for_function("window.__SHOWCASE__._mgr.boardFocus.progress === 1")
                    assert page.locator(f'[data-deliverable="{index}"]').get_attribute("aria-pressed") == "true"
                    page.keyboard.press("ArrowLeft")
                    page.wait_for_function("window.__SHOWCASE__._mgr.boardFocus.mesh === null")
                page.keyboard.press("0")
                assert page.locator('[data-deliverable][aria-pressed="true"]').count() == 0

            if board_beats and start_slide == 16:
                expanded = page.locator('[data-learning-note][aria-pressed="true"]')
                page.wait_for_function("document.querySelectorAll('[data-learning-note][aria-pressed=true]').length === 6")
                page.locator('#btn-next').focus()
                page.keyboard.press("Enter")
                page.wait_for_function("window.__SHOWCASE__._mgr.boardFocus.progress === 1")
                page.keyboard.press("ArrowLeft")
                page.wait_for_function("window.__SHOWCASE__._mgr.boardFocus.mesh === null")
                assert page.evaluate("document.activeElement.id") == "btn-next"
                page.keyboard.press("0")
                assert expanded.count() == 0
                page.keyboard.press("T")
                assert page.locator('[data-learning-column="0"]').get_attribute("aria-pressed") == "true"
                page.keyboard.press("P")
                assert page.locator('[data-learning-column="0"]').get_attribute("aria-pressed") == "false"
                assert page.locator('[data-learning-column="1"]').get_attribute("aria-pressed") == "true"
                page.locator('#s16-eraser').click()
                assert expanded.count() == 6
                page.keyboard.press("E")
                assert expanded.count() == 0
                if vp_name == "1920x1080":
                    page.wait_for_timeout(650)
                    page.screenshot(path=os.path.join(out_dir, "03_interact_assumptions.png"))
                for index in range(6):
                    page.keyboard.press(str(index + 1))
                    assert page.locator(f'[data-learning-note="{index}"]').get_attribute("aria-pressed") == "true"
                page.keyboard.press("0")
                page.wait_for_timeout(660)
                hitpoints = page.evaluate("""() => {
                    const {slideRoot, camera} = window.__SHOWCASE__._mgr;
                    return ['learning-note-hit-0', 'learning-eraser-hit'].map(name => {
                        const mesh = slideRoot.getObjectByName(name);
                        const p = mesh.getWorldPosition(mesh.position.clone()).project(camera);
                        return [(p.x + 1) * innerWidth / 2, (1 - p.y) * innerHeight / 2];
                    });
                }""")
                x, y = hitpoints[0]
                page.locator('#webgl-canvas').evaluate("""(canvas, [x, y]) => {
                    const dispatch = (type, clientX, clientY) => canvas.dispatchEvent(new PointerEvent(type, {
                        clientX, clientY, pointerId: 41, pointerType: 'touch', button: 0, bubbles: true,
                    }));
                    dispatch('pointerdown', x, y);
                    dispatch('pointermove', x - 72, y - 44);
                    dispatch('pointercancel', x - 72, y - 44);
                }""", [x, y])
                assert expanded.count() == 0
                page.mouse.move(x, y)
                page.mouse.down()
                page.mouse.move(x - 61, y - 54, steps=5)
                if vp_name == "1920x1080":
                    page.screenshot(path=os.path.join(out_dir, "03_interact_curl.png"))
                page.mouse.up()
                assert page.locator('[data-learning-note="0"]').get_attribute("aria-pressed") == "true"
                page.mouse.click(*hitpoints[1])
                assert expanded.count() == 6

            if board_beats and start_slide == 17:
                page.keyboard.press("O")
                page.wait_for_function("document.querySelectorAll('[data-crew][aria-pressed=true]').length === 4")
                page.keyboard.press("O")
                page.wait_for_function("document.querySelectorAll('[data-crew][aria-pressed=true]').length === 0")
                for index in range(4):
                    page.keyboard.press(str(index + 1))
                    assert page.locator(f'[data-crew="{index}"]').get_attribute("aria-pressed") == "true"
                page.keyboard.press("0")
                assert page.locator('[data-crew][aria-pressed="true"]').count() == 0
                page.keyboard.press("L")
                page.get_by_role('heading', name='BusFlow Q&A').wait_for()
                assert page.locator('.s17-feed-status').text_content() == 'Camera preview unavailable'
                assert page.locator('.s17-handoff-qr canvas').count() == 1
                page.keyboard.press("Escape")
                page.locator('.s17-launchpad').wait_for(state='hidden')
                page.keyboard.press("L")
                page.get_by_role('button', name='Architecture').click()
                page.wait_for_function("window.__SHOWCASE__.currentSlide === 8")
                assert page.locator('.s17-launchpad').count() == 0
                page.evaluate("window.__SHOWCASE__.goToSlide(17)")
                page.wait_for_function("window.__SHOWCASE__.currentSlide === 17")

            if test_nav and (vp_name == "1920x1080" or (board_beats and start_slide in (9, 10, 11, 12, 13, 14, 15, 16, 17))):
                before = page.evaluate("window.__SHOWCASE__?.currentSlide")
                if start_slide == 14:
                    page.keyboard.press("R")
                page.keyboard.press("ArrowLeft")
                if start_slide == 14:
                    assert page.evaluate("""() => window.dynoTestVoices
                        .filter(voice => voice.frequency === 72).every(voice => voice.canceled)""")
                page.wait_for_function("n => window.__SHOWCASE__.currentSlide === n", arg=before - 1)
                after_left = page.evaluate("window.__SHOWCASE__?.currentSlide")
                if before == 11:
                    assert page.evaluate("window.__SHOWCASE__._mgr.busRig.visible")
                if board_beats:
                    beats = page.evaluate("window.__SHOWCASE__._mgr.activeSlide.presentationBoardCount ?? 1")
                    for _ in range(beats):
                        page.keyboard.press("ArrowRight")
                        page.wait_for_function("window.__SHOWCASE__._mgr.boardFocus.progress === 1")
                        page.keyboard.press("ArrowRight")
                        page.wait_for_function("window.__SHOWCASE__._mgr.boardFocus.mesh === null")
                    if before == 11:
                        assert page.evaluate("window.__SHOWCASE__._mgr.busRig.visible")
                else:
                    page.keyboard.press("ArrowRight")
                    page.wait_for_timeout(1200)
                page.wait_for_function("n => window.__SHOWCASE__.currentSlide === n", arg=before)
                after_right = page.evaluate("window.__SHOWCASE__?.currentSlide")
                assert after_left == before - 1 and after_right == before
                results["navCheck"] = {"before": before, "afterLeft": after_left, "afterRight": after_right}

            if board_beats and start_slide in (8, 9, 10, 11, 12, 13, 14, 15, 16, 17):
                page.wait_for_timeout(1200)
            if start_slide in (14, 15, 16, 17):
                page.evaluate("""() => new Promise(resolve => {
                    let remaining = 60;
                    const frame = () => --remaining ? requestAnimationFrame(frame) : resolve();
                    requestAnimationFrame(frame);
                })""")
            metrics = page.evaluate("""() => {
                const s = window.__SHOWCASE__;
                const gl = s?._mgr.renderer.getContext();
                const info = gl?.getExtension('WEBGL_debug_renderer_info');
                return s ? {
                    currentSlide: s.currentSlide,
                    fps: s.fps,
                    gpu: info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
                    webglErrors: s.webglErrors,
                    rendererInfo: s.rendererInfo
                } : null;
            }""")

            results["viewports"][vp_name] = {
                "metrics": metrics,
                "consoleErrors": vp_console_err,
                "pageErrors": vp_page_err,
                "webglWarnings": vp_webgl_warn,
                "focusedBoards": board_results,
            }
            results["consoleErrors"].extend(vp_console_err)
            results["pageErrors"].extend(vp_page_err)
            results["webglWarnings"].extend(vp_webgl_warn)
            context.close()

        browser.close()

    with open(os.path.join(out_dir, "qa_report.json"), "w", encoding="utf-8") as f:
        json.dump(results, f, indent=2)

    print(json.dumps(results, indent=2))
    if results["consoleErrors"] or results["pageErrors"] or results["webglWarnings"]:
        sys.exit(1)
    for vp_data in results["viewports"].values():
        if vp_data["metrics"] and vp_data["metrics"].get("webglErrors"):
            sys.exit(2)


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--url", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--keys", default="")
    ap.add_argument("--wait-entry", type=int, default=450)
    ap.add_argument("--wait-rest", type=int, default=2000)
    ap.add_argument("--wait-key", type=int, default=900)
    ap.add_argument("--test-nav", action="store_true")
    ap.add_argument("--board-beats", type=int, default=0)
    ap.add_argument("--gpu", default="default")
    ap.add_argument("--channel")
    args = ap.parse_args()
    key_list = [k for k in args.keys.split(",") if k]
    verify(args.url, args.out, key_list, args.wait_entry, args.wait_rest, args.wait_key, args.test_nav, args.board_beats, args.gpu, args.channel)
