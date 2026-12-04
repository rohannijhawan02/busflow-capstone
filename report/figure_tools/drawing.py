"""Drawing primitives and high-DPI Microsoft Edge export for the capstone figures."""

from html import escape
from pathlib import Path
import subprocess

from PIL import Image, ImageChops, ImageOps

NAVY = "#142b45"
INK = "#203b53"
MUTED = "#496176"
LINE = "#4e6a81"
GRID = "#d9e3ed"
LIFELINE = "#94A3B8"
SLATE = "#f3f7fb"
TEAL = "#0b716d"
MINT = "#e8f6f2"
BLUE = "#205da7"
ICE = "#eaf3ff"
AMBER = "#925316"
CREAM = "#fff4e3"
ROSE = "#a72f49"
PINK = "#fdeef2"
WHITE = "#ffffff"
FONT = "Segoe UI, Arial, sans-serif"
MONO = "Consolas, monospace"
EDGE = Path(r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe")
COLORS = {"data": LINE, "teal": TEAL, "blue": BLUE, "amber": AMBER, "red": ROSE}


class Figure:
    def __init__(self, number, title, subtitle, width, height):
        self.number = number
        self.width = width
        self.height = height
        self.parts = []
        self.rect(28, 24, 72, 25, NAVY, None, 6)
        self.text(64, 42, f"FIG {number:02}", 13, WHITE, 700, "middle")
        self.text(28, 84, title, 35, NAVY, 700)
        self.text(30, 112, subtitle, 17, MUTED)
        self.line([(28, 128), (width - 28, 128)], GRID, width=1.5)

    def rect(self, x, y, w, h, fill=WHITE, stroke=GRID, r=9, sw=1.5, dash=False):
        dashed = ' stroke-dasharray="7 5"' if dash else ""
        self.parts.append(
            f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{fill}" '
            f'stroke="{stroke or "none"}" stroke-width="{sw}"{dashed}/>'
        )

    def text(self, x, y, value, size=17, fill=INK, weight=400, anchor="start", family=FONT):
        self.parts.append(
            f'<text x="{x}" y="{y}" fill="{fill}" font-family="{family}" font-size="{size}" '
            f'font-weight="{weight}" text-anchor="{anchor}">{escape(str(value))}</text>'
        )

    def words(self, x, y, lines, size=17, fill=INK, weight=400, anchor="start", leading=None):
        if isinstance(lines, str):
            lines = lines.split("\n")
        for index, line in enumerate(lines):
            self.text(x, y + index * (leading or (size + 5)), line, size, fill, weight, anchor)

    def line(self, points, color=LINE, width=2, dash=False, arrow=None):
        coords = " ".join(f"{x},{y}" for x, y in points)
        marker = f' marker-end="url(#{arrow})"' if arrow else ""
        dashed = ' stroke-dasharray="7 5"' if dash else ""
        self.parts.append(
            f'<polyline points="{coords}" fill="none" stroke="{color}" stroke-width="{width}" '
            f'stroke-linecap="round" stroke-linejoin="round"{dashed}{marker}/>'
        )

    def arrow(self, *points, style="data", dash=False):
        self.line(points, NAVY if style == "uml" else COLORS[style],
                  width=2.1, dash=dash, arrow=style)

    def circle(self, x, y, r, fill=NAVY, stroke=None, sw=1.5):
        self.parts.append(
            f'<circle cx="{x}" cy="{y}" r="{r}" fill="{fill}" stroke="{stroke or "none"}" stroke-width="{sw}"/>'
        )

    def ellipse(self, x, y, rx, ry, fill=WHITE, stroke=GRID, dash=False):
        dashed = ' stroke-dasharray="7 5"' if dash else ""
        self.parts.append(
            f'<ellipse cx="{x}" cy="{y}" rx="{rx}" ry="{ry}" fill="{fill}" stroke="{stroke}" '
            f'stroke-width="1.6"{dashed}/>'
        )

    def centered(self, x, y, lines, size=18, fill=NAVY, weight=600, leading=None):
        if isinstance(lines, str):
            lines = lines.split("\n")
        step = leading or (size + 5)
        self.words(x, y + size * .34 - (len(lines) - 1) * step / 2,
                   lines, size, fill, weight, "middle", step)

    def label(self, x, y, value, size=15, color=MUTED, anchor="middle"):
        self.text(x, y, value, size, color, 600, anchor)

    def panel(self, x, y, w, h, title, accent=NAVY, fill=SLATE, dash=False, title_offset=0):
        self.rect(x, y, w, h, fill, GRID, 14, dash=dash)
        self.rect(x + 17 + title_offset, y + 16, 4, 19, accent, None, 2)
        self.text(x + 31 + title_offset, y + 32, title, 19, accent, 700)

    def card(self, x, y, w, h, title, detail=(), fill=WHITE, accent=NAVY, dash=False, size=18):
        self.rect(x, y, w, h, fill, GRID, 9, dash=dash)
        lines = title.split("\n")
        if detail:
            self.words(x + 13, y + 24, lines, size, accent, 700, leading=size + 3)
            self.words(x + 13, y + 46 + (len(lines) - 1) * (size + 3), detail,
                       16, MUTED, leading=21)
        else:
            self.centered(x + w / 2, y + h / 2, lines, size, accent)

    def node(self, cx, cy, w, h, title, fill=WHITE, accent=NAVY, size=17, dash=False):
        self.rect(cx - w / 2, cy - h / 2, w, h, fill, GRID, 9, dash=dash)
        self.centered(cx, cy, title, size, accent)

    def diamond(self, cx, cy, w, h, title=None, fill=CREAM, stroke=AMBER, size=16):
        points = f"{cx},{cy-h/2} {cx+w/2},{cy} {cx},{cy+h/2} {cx-w/2},{cy}"
        self.parts.append(f'<polygon points="{points}" fill="{fill}" stroke="{stroke}" stroke-width="1.6"/>')
        if title:
            self.centered(cx, cy, title, size, stroke, 650, size + 2)

    def legend(self, x, y, entries):
        for swatch, label, span in entries:
            if swatch == "checkpoint":
                self.diamond(x + 16, y - 6, 18, 18)
            elif swatch == "planned":
                self.rect(x, y - 16, 31, 15, ICE, BLUE, 3, dash=True)
            elif swatch in COLORS or swatch.endswith("-dashed") or swatch == "dashed":
                color = COLORS.get(swatch.removesuffix("-dashed"), AMBER)
                self.line([(x, y - 5), (x + 32, y - 5)], color, width=2.4,
                          dash=swatch.endswith("dashed"))
            else:
                self.rect(x, y - 16, 31, 15, swatch, GRID, 3)
            self.text(x + 42, y, label, 16, MUTED)
            x += span

    def html(self):
        markers = "".join(
            f'<marker id="{name}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" '
            f'markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10Z" fill="{color}"/></marker>'
            for name, color in COLORS.items()
        )
        markers += (
            f'<marker id="uml" viewBox="0 0 12 12" refX="11" refY="6" markerWidth="9" '
            f'markerHeight="9" orient="auto"><path d="M1 1 L11 6 L1 11 Z" fill="white" '
            f'stroke="{NAVY}" stroke-width="1.2"/></marker>'
        )
        return (
            '<!doctype html><html><head><meta charset="utf-8"><style>'
            'html,body{margin:0;background:#fff}svg{display:block}'
            '</style></head><body>'
            f'<svg xmlns="http://www.w3.org/2000/svg" width="{self.width}" height="{self.height}" '
            f'viewBox="0 0 {self.width} {self.height}"><defs>{markers}</defs>'
            + "".join(self.parts) + '</svg></body></html>'
        )


def export(fig, destination, temp):
    stem = destination.stem
    html = temp / f"{stem}.html"
    shot = temp / f"{stem}.png"
    html.write_text(fig.html(), encoding="utf-8")
    result = subprocess.run(
        [str(EDGE), "--headless", "--disable-gpu", "--disable-extensions",
         "--disable-background-networking", "--disable-features=msEdgeSidebarV2",
         "--no-first-run", "--hide-scrollbars", "--force-device-scale-factor=2",
         f"--user-data-dir={temp / 'edge_profile'}",
         f"--window-size={fig.width + 50},{fig.height + 145}",
         f"--screenshot={shot}", html.as_uri()],
        capture_output=True, text=True, timeout=45,
    )
    if not shot.is_file():
        raise RuntimeError(f"Edge export failed for {stem}: {result.stderr}")
    with Image.open(shot) as screenshot:
        image = screenshot.convert("RGB")
        white = Image.new("RGB", image.size, "white")
        bounds = ImageChops.difference(image, white).getbbox()
        if bounds is None:
            raise ValueError(f"{stem} is empty")
        x0, y0, x1, y1 = bounds
        if x0 < 15 or y0 < 15 or x1 > (fig.width - 8) * 2 or y1 > (fig.height - 8) * 2:
            raise ValueError(f"{stem} has content outside its safe area: {bounds}")
        if image.size[0] < fig.width * 2 or image.size[1] < fig.height * 2:
            raise ValueError(f"{stem} did not render at 2x: {image.size}")
        crop = ImageOps.expand(image.crop(bounds), border=28, fill="white")
        crop.save(destination, dpi=(250, 250), optimize=True)
    assert destination.stat().st_size > 20_000, destination
    with Image.open(destination) as check:
        assert ImageChops.difference(check, Image.new("RGB", check.size, "white")).getbbox() == (
            28, 28, check.width - 28, check.height - 28
        )
        print(f"{destination.name:42} {check.width:4} x {check.height:<4}  {destination.stat().st_size:7,} bytes")
