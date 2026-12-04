"""Export the live poster and verify the single-page A3 print and its two QR modes."""

import json
from pathlib import Path
from urllib.parse import urlencode

import cv2
import fitz
import numpy as np
from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parent.parent
PREVIEWS = ROOT / "showcase-plan" / "previews" / "poster"
OUTPUT = ROOT / "capstone-showcase" / "poster.pdf"
URL = "http://localhost:5175/poster.html"
POINTS_PER_MM = 72 / 25.4
A3 = fitz.Rect(0, 0, 420 * POINTS_PER_MM, 297 * POINTS_PER_MM)
HANDOFF = "BusFlow / CPG 2026-50\ndeploy/raspberry_pi/README.md\nreport/main.tex"
DEMO_URL = "https://example.test/busflow-demo"


def open_poster(page, suffix=""):
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("console", lambda event: errors.append(event.text) if event.type == "error" else None)
    page.goto(URL + suffix)
    page.wait_for_function("document.documentElement.dataset.posterReady === 'true'")
    assert not errors, errors
    for asset in page.locator("img").evaluate_all("""images => images.map(
        ({ currentSrc, naturalWidth, naturalHeight }) => ({ currentSrc, naturalWidth, naturalHeight })
    )"""):
        assert asset["naturalWidth"] > 0 and asset["naturalHeight"] > 0, asset
    assert page.get_by_role("heading").count() >= 7
    headings = page.locator(".poster-panel h2").all_text_contents()
    assert [heading.split(".", 1)[0] for heading in headings] == [str(i) for i in range(1, 11)]
    assert page.locator(".poster-roster strong").all_text_contents() == [
        "Manthan Jain", "Yash Aggarwal", "Rohan Nijhawan", "Piyush Raj",
    ]


def decode_qr(image):
    return cv2.QRCodeDetector().detectAndDecode(image)[0]


def make_pdf(page):
    page.emulate_media(media="print")
    panels = page.locator(".poster-panel").evaluate_all("""panels => panels.map(panel => ({
        heading: panel.querySelector('h2').textContent,
        overflow: panel.scrollHeight - panel.clientHeight,
        beforeFooter: panel.getBoundingClientRect().bottom <=
            document.querySelector('.poster-references').getBoundingClientRect().top
    }))""")
    assert all(panel["overflow"] <= 1 and panel["beforeFooter"] for panel in panels), panels
    chart_layout = page.locator(".poster-chart-panel").evaluate_all("""panels => panels.map(panel => {
        const container = panel.getBoundingClientRect();
        const chart = panel.querySelector('.poster-chart').getBoundingClientRect();
        return { end: chart.bottom, limit: container.bottom };
    })""")
    assert len(chart_layout) == 3 and all(chart["end"] <= chart["limit"] for chart in chart_layout), chart_layout
    bounds = page.locator("#poster-qr").bounding_box()
    pdf = fitz.open(stream=page.pdf(prefer_css_page_size=True, print_background=True), filetype="pdf")
    assert pdf.page_count == 1, pdf.page_count
    sheet = pdf[0]
    assert abs(sheet.rect.width - A3.width) < 0.8 and abs(sheet.rect.height - A3.height) < 0.8, sheet.rect
    # Chromium rounds the media box to device units. Set exact ISO dimensions without scaling the artwork.
    sheet.set_mediabox(A3)
    words = " ".join(sheet.get_text().split())
    for expected in ("BusFlow", "Yash Aggarwal", "Manthan Jain", "Rohan Nijhawan", "Piyush Raj",
                     "0.7665", "0.7530", "0.5729", "0.7874", "10.71 FPS", "9.22 FPS", "83/83",
                     "344, 362, 421, 539, 646, 709", "6 IN / 0 OUT", "Reversed clip: 6 OUT",
                     "66 video groups; train/test overlap noted", "NestJS + PostgreSQL",
                     "Architecture specified", "Implemented / verified", "Designed / specified",
                     "Planned integration", "Source frame", "Cumulative Boardings",
                     "Bus locations alone do not provide reliable arrival estimates",
                     "Host replay performance does not represent Raspberry Pi performance",
                     "Passenger", "Driver", "Authority", "Scan for repo handoff"):
        assert expected in words, expected
    spans = [
        span for block in sheet.get_text("dict", flags=fitz.TEXTFLAGS_TEXT)["blocks"] if block["type"] == 0
        for line in block["lines"] for span in line["spans"] if span["text"].strip()
    ]
    assert spans and all(span["size"] >= 17.95 for span in spans), [
        (span["text"], span["size"]) for span in spans if span["size"] < 17.95
    ]
    assert all(sheet.rect.contains(fitz.Rect(span["bbox"])) for span in spans)
    pixmap = sheet.get_pixmap(matrix=fitz.Matrix(1.5, 1.5), alpha=False)
    pixmap.save(PREVIEWS / "01-a3-print.png")
    qr_area = fitz.Rect(bounds["x"], bounds["y"], bounds["x"] + bounds["width"], bounds["y"] + bounds["height"]) * 0.75
    qr = sheet.get_pixmap(matrix=fitz.Matrix(4, 4), clip=qr_area, colorspace=fitz.csGRAY)
    image = np.frombuffer(qr.samples, dtype=np.uint8).reshape((qr.height, qr.width))
    assert decode_qr(image) == HANDOFF
    measurements = {"pages": pdf.page_count, "minimumFontPt": min(span["size"] for span in spans)}
    pdf.save(OUTPUT, garbage=4, deflate=True)
    pdf.close()
    with fitz.open(OUTPUT) as printed:
        width, height = printed[0].rect.br / POINTS_PER_MM
        assert abs(width - 420) < 0.001 and abs(height - 297) < 0.001
        measurements["sizeMm"] = [round(width, 3), round(height, 3)]
        fitz.TOOLS.reset_mupdf_warnings()
        printed[0].get_pixmap()
        warnings = fitz.TOOLS.mupdf_warnings()
        assert not warnings, warnings
    return measurements


def verify_qr_mode(browser, value, expected, label):
    page = browser.new_page(viewport={"width": 1920, "height": 1080})
    open_poster(page, "?" + urlencode({"demoVideoUrl": value}))
    assert page.locator("#poster-qr-label").inner_text().strip() == label
    qr = page.locator("#poster-qr").evaluate("canvas => [...canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data]")
    pixels = np.asarray(qr, dtype=np.uint8).reshape((-1, 4))
    side = round(len(pixels) ** 0.5)
    decoded = decode_qr(pixels[:, 0].reshape((side, side)).copy())
    assert decoded == expected, decoded
    page.close()


def main():
    PREVIEWS.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as playwright, playwright.chromium.launch(channel="chrome") as browser:
        desktop = browser.new_page(viewport={"width": 1920, "height": 1080})
        open_poster(desktop)
        desktop.screenshot(path=PREVIEWS / "02-a3-screen-1920x1080.png", full_page=True)
        report = make_pdf(desktop)
        desktop.close()
        for width, height in ((1280, 720), (1280, 800)):
            page = browser.new_page(viewport={"width": width, "height": height})
            open_poster(page)
            assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
            page.screenshot(path=PREVIEWS / f"03-a3-screen-{width}x{height}.png", full_page=True)
            page.close()
        verify_qr_mode(browser, DEMO_URL, DEMO_URL, "Scan for demo video")
        verify_qr_mode(browser, "javascript:void(0)", HANDOFF, "Scan for repo handoff")
    report["qr"] = "Decoded from the exact-size PDF. Configured HTTPS URL and invalid URL fallback verified in the browser."
    (PREVIEWS / "qa_report.json").write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
