"""Report figure styling and workspace paths."""

from pathlib import Path

import matplotlib

matplotlib.use("Agg")

import matplotlib.pyplot as plt


ROOT = Path(__file__).resolve().parents[2]
OUTPUT = ROOT / "report" / "figures"
REVIEW = ROOT / "review" / "investigation"
SCRATCH = ROOT / "scratch"
BRIEFS = SCRATCH / "report_briefs"
DPI = 300

INK = "#172C41"
MUTED = "#465E73"
GRID = "#DCE5EC"
BLUE = "#2C63A1"
TEAL = "#087D77"
TEAL_LIGHT = "#B0DED5"
ORANGE = "#AE4C26"
PURPLE = "#76508C"
SLATE = "#667D93"

plt.rcParams.update({
    "font.family": "DejaVu Sans",
    "font.size": 11,
    "text.color": INK,
    "axes.labelcolor": INK,
    "axes.edgecolor": GRID,
    "axes.spines.top": False,
    "axes.spines.right": False,
    "axes.axisbelow": True,
    "xtick.color": MUTED,
    "ytick.color": MUTED,
    "legend.labelcolor": INK,
    "figure.facecolor": "white",
    "savefig.facecolor": "white",
})


def heading(fig, title, detail):
    fig.text(0.045, 0.961, title, fontsize=23, weight="bold", va="top")
    fig.text(0.045, 0.911, detail, fontsize=11, color=MUTED, va="top")


def panel(fig, x, y, title, detail=None):
    fig.text(x, y, title, fontsize=14, weight="bold", va="top")
    if detail:
        fig.text(x, y - 0.031, detail, fontsize=10, color=MUTED, va="top")


def footnote(fig, text):
    fig.text(0.045, 0.032, text, color=MUTED, fontsize=9, va="bottom")


def grid(ax, axis="y"):
    ax.grid(axis=axis, color=GRID, linewidth=0.75)
    ax.tick_params(length=0, pad=5)
    ax.margins(x=0.03)


def save(fig, name, title, sources):
    OUTPUT.mkdir(parents=True, exist_ok=True)
    path = OUTPUT / f"{name}.png"
    fig.savefig(path, dpi=DPI, metadata={"Title": title, "Description": sources})
    plt.close(fig)
    print(path)
