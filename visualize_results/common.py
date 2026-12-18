"""Tiện ích dùng chung: đọc kết quả trong results/, style hình, lưu hình."""
import csv
import json
from pathlib import Path

import matplotlib

matplotlib.use("Agg")  # vẽ ra file, không cần giao diện
import matplotlib.pyplot as plt  # noqa: E402
from matplotlib.colors import LinearSegmentedColormap  # noqa: E402

TEAL_CMAP = LinearSegmentedColormap.from_list("teal", ["#e8f8fb", "#86d3e3", "#27b5d1", "#0d5a74"])

ROOT = Path(__file__).resolve().parent.parent
RESULTS = ROOT / "results"
OUT = Path(__file__).resolve().parent / "figures"

GRAY = "#a9b4b8"      # phương án đối chứng (xám xanh)
BLUE = "#27b5d1"      # phương án đề xuất (cyan sáng, lấy từ logo SEAS)
MID = "#86d3e3"       # cyan nhạt
LIGHT = "#d9f1f7"     # nền nhạt
ORANGE = "#0d5a74"    # nhấn / đường trung vị (teal đậm trong logo)
GREEN = "#0d5a74"
RED = "#d0453f"
DARK = "#0d5a74"


def setup_style():
    plt.rcParams.update({
        "figure.dpi": 100,
        "savefig.dpi": 200,
        "savefig.bbox": "tight",
        "font.family": "DejaVu Sans",  # có đủ dấu tiếng Việt
        "font.size": 10,
        "axes.spines.top": False,
        "axes.spines.right": False,
        "axes.grid": True,
        "axes.axisbelow": True,
        "grid.color": "#e3e8ea",
        "grid.linewidth": 0.7,
        "legend.frameon": False,
    })


def read_csv(rel):
    """Đọc CSV trong results/, tự đổi số/bool."""
    path = RESULTS / rel
    rows = []
    with open(path, encoding="utf-8", newline="") as f:
        for r in csv.DictReader(f):
            for k, v in r.items():
                if v in ("true", "false"):
                    r[k] = v == "true"
                else:
                    try:
                        r[k] = float(v)
                    except (TypeError, ValueError):
                        pass
            rows.append(r)
    return rows


def read_json(rel):
    with open(RESULTS / rel, encoding="utf-8") as f:
        return json.load(f)


def save(fig, name):
    OUT.mkdir(exist_ok=True)
    path = OUT / f"{name}.png"
    fig.savefig(path)
    plt.close(fig)
    print("  đã lưu", path.relative_to(ROOT))
    return path


def label_bars(ax, bars, fmt="{:.0f}", bold=False, dy=0.0):
    for b in bars:
        h = b.get_height()
        ax.annotate(fmt.format(h), (b.get_x() + b.get_width() / 2, h + dy),
                    ha="center", va="bottom", fontsize=10,
                    fontweight="normal", xytext=(0, 2),
                    textcoords="offset points")


def median(xs):
    xs = sorted(xs)
    n = len(xs)
    return xs[n // 2] if n % 2 else (xs[n // 2 - 1] + xs[n // 2]) / 2
