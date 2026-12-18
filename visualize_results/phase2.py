"""Phase 2 — E2 ghép khít, E3 lưới cấu hình, E4 dừng sớm, E5 rút gọn đa giác, benchmark."""
import matplotlib.pyplot as plt
import numpy as np

from common import TEAL_CMAP, LIGHT, MID, BLUE, GRAY, ORANGE, RED, label_bars, median, read_csv, read_json, save


def benchmark():
    """BKR so với baseline và cận trên trên đủ 1.000 file (120 s/file)."""
    rows = [r for r in read_csv("phase2/benchmark_bkr_v2_1000f_120s.csv") if r["baseline"] != ""]
    fig, axs = plt.subplots(1, 3, figsize=(13.5, 4.3))

    ax = axs[0]
    sb, sk, sm = sum(r["baseline"] for r in rows), sum(r["n"] for r in rows), sum(r["nMax"] for r in rows)
    bars = ax.bar(["Baseline", "BKR", "Cận trên"], [sb, sk, sm], color=[GRAY, BLUE, LIGHT], width=0.6)
    bars[2].set_hatch("///"); bars[2].set_edgecolor("#9aa6aa")
    label_bars(ax, bars)
    ax.set_ylabel(f"Σ n ({len(rows)} file, 120 s/file)")
    ax.text(1, sk * 0.5, f"+{sk - sb:.0f} bộ\n({100 * (sk - sb) / sb:.1f}%)", ha="center", color="white")

    ax = axs[1]
    from collections import Counter
    pairs = Counter((r["baseline"], r["n"]) for r in rows)
    xs, ys, ss = zip(*[(a, b, c) for (a, b), c in pairs.items()])
    ax.scatter(xs, ys, s=[8 + 5 * c for c in ss], color=BLUE, alpha=0.65, linewidths=0)
    top = max(max(xs), max(ys)) + 2
    ax.plot([0, top], [0, top], color=GRAY, ls="--", lw=1, label="BKR = baseline")
    ax.set_xlabel("n của baseline"); ax.set_ylabel("n của BKR"); ax.legend(loc="upper left")
    ax.set_xlim(0, top); ax.set_ylim(0, top)

    ax = axs[2]
    u = [100 * r["util"] for r in rows]
    ub = [100 * r["baseline"] * r["util"] / r["n"] for r in rows if r["n"] > 0]
    ax.hist(ub, bins=30, color=GRAY, alpha=0.85, label="baseline", edgecolor="white")
    ax.hist(u, bins=30, color=BLUE, alpha=0.85, label="BKR", edgecolor="white")
    ax.axvline(median(u), color=ORANGE, ls="--", lw=1.5)
    ax.set_xlabel(f"tỉ lệ sử dụng vải (%) · trung vị baseline {median(ub):.1f}%, BKR {median(u):.1f}%")
    ax.set_ylabel("số file"); ax.legend(loc="upper left")

    fig.tight_layout()
    save(fig, "phase2_benchmark")


def e2():
    rows = read_csv("phase2/e2_docking.csv")
    fig, axs = plt.subplots(1, 2, figsize=(11, 4.2))

    ax = axs[0]
    names = ["Không ghép", "Ghép khít", "Ghép khít\n+ xoay 180°"]
    keys = ["n_noDock", "n_dock", "n_dockRot"]
    bars = ax.bar(names, [sum(r[k] for r in rows) for k in keys], color=[GRAY, MID, BLUE], width=0.55)
    label_bars(ax, bars, bold=True)
    ax.set_ylabel(f"Σ n ({len(rows)} file)")
    ax.set_ylim(0, max(sum(r[k] for r in rows) for k in keys) * 1.15)

    ax = axs[1]
    gains = [[r["len_noDock"] - r["len_dock"] for r in rows], [r["len_noDock"] - r["len_dockRot"] for r in rows]]
    ax.boxplot(gains, tick_labels=["tịnh tiến", "tịnh tiến + xoay 180°"], widths=0.45, patch_artist=True,
               boxprops=dict(facecolor=LIGHT), medianprops=dict(color=ORANGE, lw=2))
    ax.set_ylabel("mm")

    fig.tight_layout()
    save(fig, "phase2_e2_docking")


def e3():
    rows = read_csv("phase2/e3_config_sweep.csv")
    ks = sorted({int(r["maxK"]) for r in rows}); fs = sorted({r["blockFrac"] for r in rows})
    grid = np.zeros((len(ks), len(fs)))
    for r in rows:
        grid[ks.index(int(r["maxK"])), fs.index(r["blockFrac"])] = r["sumN"]
    fig, ax = plt.subplots(figsize=(6.2, 4.2))
    im = ax.imshow(grid, cmap=TEAL_CMAP, aspect="auto", vmin=grid.min() - 2, vmax=grid.max() + 5)
    ax.set_xticks(range(len(fs))); ax.set_xticklabels([f"{int(f * 100)}%" for f in fs])
    ax.set_yticks(range(len(ks))); ax.set_yticklabels([f"K = {k}" for k in ks])
    ax.grid(False)
    for i in range(len(ks)):
        for j in range(len(fs)):
            ax.text(j, i, f"{grid[i, j]:.0f}", ha="center", va="center", 
                    color="black")
    ax.set_xlabel("Tỉ lệ thời gian cho bước thư viện khối"); ax.set_ylabel("Số cỡ khối tối đa")
    
    fig.colorbar(im, ax=ax, label="Σ n")
    fig.tight_layout()
    save(fig, "phase2_e3_config")


def e4():
    runs = read_json("phase2/e4_time_to_final.json")
    cfgs = [("no-stop", "Chạy hết giờ", GRAY), ("rule-stop", "Quy tắc dừng", BLUE)]
    fig, axs = plt.subplots(1, 2, figsize=(11, 4.2))

    ax = axs[0]
    for i, (c, lab, col) in enumerate(cfgs):
        sel = [r for r in runs if r["config"] == c]
        ax.scatter([i] * len(sel), [r["time"] for r in sel], color=col, s=40, zorder=3)
        ax.hlines(median([r["time"] for r in sel]), i - 0.25, i + 0.25, color=ORANGE, lw=2.5, zorder=4)
        ax.text(i + 0.3, median([r["time"] for r in sel]), f"{median([r['time'] for r in sel]):.1f} s", va="center")
    ax.set_xticks([0, 1]); ax.set_xticklabels([c[1] for c in cfgs]); ax.set_xlim(-0.5, 1.8)
    ax.set_ylabel("thời gian chương trình kết thúc (s)")

    ax = axs[1]
    files = sorted({r["file"] for r in runs})
    base = {r["file"]: r["nValid"] for r in runs if r["config"] == "no-stop"}
    stop = {r["file"]: r["nValid"] for r in runs if r["config"] == "rule-stop"}
    x = np.arange(len(files)); w = 0.38
    ax.bar(x - w / 2, [base[f] for f in files], w, color=GRAY, label="Chạy hết giờ")
    ax.bar(x + w / 2, [stop[f] for f in files], w, color=BLUE, label="Quy tắc dừng")
    for i, f in enumerate(files):
        if stop[f] < base[f]:
            ax.annotate("dừng nhầm", (i, max(base[f], stop[f])), xytext=(0, 4), textcoords="offset points", ha="center", fontsize=8, color=RED)
    ax.set_xticks(x); ax.set_xticklabels([f.replace("set_", "").replace(".json", "") for f in files], rotation=45)
    ax.set_xlabel("file"); ax.set_ylabel("n"); ax.legend(loc="upper right", ncol=2)
    ax.set_ylim(0, max(base.values()) * 1.25)

    fig.tight_layout()
    save(fig, "phase2_e4_early_stop")


def e5():
    d = read_json("phase2/e5_simplify.json")
    ks = sorted(int(k) for k in d["acc"])
    fig, axs = plt.subplots(1, 3, figsize=(13.5, 4.2))

    ax = axs[0]
    ax.plot(ks, [d["acc"][str(k)]["cover"]["median"] for k in ks], "o-", color=BLUE, ms=6, label="bao trùm (đề xuất)")
    ax.plot(ks, [d["acc"][str(k)]["dp"]["median"] for k in ks], "s--", color=ORANGE, ms=6, label="Douglas–Peucker + phồng")
    ax.set_xticks(ks); ax.set_xlabel("số đỉnh mục tiêu"); ax.set_ylabel("diện tích phình, trung vị (%)")
    ax.legend()

    ax = axs[1]
    import re
    names = ["≤ " + re.search(r"\d+", r[0]).group() if re.search(r"\d+", r[0]) else "gốc" for r in d["speedRows"]]
    vals = [r[1] for r in d["speedRows"]]
    bars = ax.bar(range(len(vals)), vals, color=[GRAY] + [BLUE] * (len(vals) - 1), width=0.6)
    label_bars(ax, bars, fmt="{:.2f}")
    ax.set_xticks(range(len(vals))); ax.set_xticklabels(names)
    ax.set_ylabel("µs / cặp")

    ax = axs[2]
    order = [("goc", "Đa giác gốc"), ("bao_24", "bao trùm ≤ 24"), ("bao_18", "bao trùm ≤ 18")]
    sums = [sum(r["nValid"] for r in d["runs"] if r["config"] == c) for c, _ in order]
    bars = ax.bar([o[1] for o in order], sums, color=[GRAY, MID, BLUE], width=0.6)
    label_bars(ax, bars, bold=True)
    ax.set_ylim(min(sums) * 0.9, max(sums) * 1.03)
    ax.set_ylabel("Σ n")

    fig.tight_layout()
    save(fig, "phase2_e5_simplify")


def main():
    benchmark(); e2(); e3(); e4(); e5()


if __name__ == "__main__":
    main()
