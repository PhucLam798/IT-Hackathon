"""Phase 1 — baseline (1.000 file) và E1: GLS toàn tấm vs BKR."""
import matplotlib.pyplot as plt

from common import BLUE, GRAY, label_bars, median, read_csv, save


def baseline():
    rows = read_csv("phase1/baseline.csv")
    fig, axs = plt.subplots(1, 3, figsize=(13, 4))

    ax = axs[0]
    ax.hist([r["util"] for r in rows], bins=30, color=GRAY, edgecolor="white")
    m = median([r["util"] for r in rows])
    ax.axvline(m, color=BLUE, lw=2)
    
    ax.set_xlabel("tỉ lệ sử dụng (%)"); ax.set_ylabel("số file")
    ax.set_ylim(0, ax.get_ylim()[1] * 1.2); ax.text(m - 0.5, ax.get_ylim()[1] * 0.93, f"trung vị {m:.1f}%", color=BLUE, ha="right")

    ax = axs[1]
    ax.scatter([r["nMax"] for r in rows], [r["n"] for r in rows], s=8, alpha=0.4, color=GRAY)
    top = max(r["nMax"] for r in rows)
    ax.plot([0, top], [0, top], color=BLUE, lw=1.2, ls="--", label="n = n_max (cận trên)")
    
    ax.set_xlabel("n_max"); ax.set_ylabel("n của baseline"); ax.legend()

    ax = axs[2]
    ax.hist([r["nMax"] - r["n"] for r in rows], bins=range(0, 20), color=GRAY, edgecolor="white")
    
    ax.set_xlabel("n_max − n"); ax.set_ylabel("số file")

    fig.tight_layout()
    save(fig, "phase1_baseline")


def e1():
    rows = read_csv("phase1/e1_full_vs_bkr.csv")
    groups = []
    for r in rows:
        if r["group"] not in groups:
            groups.append(r["group"])
    algos = [("bkr", "BKR (đề xuất)", BLUE), ("full", "GLS toàn tấm", GRAY)]

    # lấy Σn_max theo từng nhóm từ lượt BKR
    def agg(g, a):
        sel = [r for r in rows if r["group"] == g and r["algo"] == a]
        return sum(r["nValid"] for r in sel), sum(r["nMax"] for r in sel)

    fig, ax = plt.subplots(figsize=(7.5, 4.6))
    w = 0.34
    for i, (a, lab, c) in enumerate(algos):
        xs, ys = [], []
        for j, g in enumerate(groups):
            s, nm = agg(g, a)
            xs.append(j + (i - 0.5) * w * 1.1)
            ys.append(100 * s / nm)
        bars = ax.bar(xs, ys, w, color=c, label=lab)
        for j, (b, g) in enumerate(zip(bars, groups)):
            s, _ = agg(g, a)
            ax.annotate(f"Σn={s:.0f}", (b.get_x() + b.get_width() / 2, b.get_height()), ha="center",
                        xytext=(0, 3), textcoords="offset points", fontsize=9)
    ax.set_xticks(range(len(groups))); ax.set_xticklabels(groups)
    ax.set_ylim(60, 82); ax.set_yticks(range(60, 85, 5))
    ax.set_ylabel("% cận trên đạt được (Σn / Σn_max)")
    
    ax.legend(loc="upper left", ncol=2)
    fig.tight_layout()
    save(fig, "phase1_e1")


def main():
    baseline()
    e1()


if __name__ == "__main__":
    main()
