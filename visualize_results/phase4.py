"""Phase 4 — BKR v2: T1 theo từng mẫu, E7 ablation, E1 mở rộng, benchmark 1.000 file ở 120 s."""
import math
from collections import defaultdict

import matplotlib.pyplot as plt

from common import RESULTS, LIGHT, MID, BLUE, GRAY, ORANGE, label_bars, median, read_csv, read_json, save



def _exists(rel):
    if not (RESULTS / rel).exists():
        print("  bỏ qua (chưa có", rel + ")")
        return False
    return True


def selector():
    if not (_exists("phase4/selector.json") and _exists("phase4/t1_portfolio_runs.json")):
        return
    sel = read_json("phase4/selector.json")
    runs = read_json("phase4/t1_portfolio_runs.json")
    names = [c["name"] for c in sel["configs"]]
    n = defaultdict(dict)
    for r in runs:
        if "error" not in r:
            n[r["file"]][r["config"]] = r["nValid"]
    files = [f for f in sel["files"] if all(c in n[f] for c in names)]
    sums = [sum(n[f][c] for f in files) for c in names]
    # leave-one-out kNN như trong t1_portfolio.mjs
    Z, S, k = sel["points"], sel["scores"], sel["k"]
    loo = 0
    for i, f in enumerate(sel["files"]):
        if f not in files:
            continue
        d = sorted((math.inf if j == i else sum((a - b) ** 2 for a, b in zip(Z[i], z)), j) for j, z in enumerate(Z))[:k]
        acc = [0.0] * len(names)
        for dd, j in d:
            w = 1 / (1 + math.sqrt(dd))
            for c in range(len(names)):
                acc[c] += w * S[j][c]
        best = sel["fallback"]
        for c in range(len(names)):
            if acc[c] > acc[best] + 1e-12:
                best = c
        loo += n[f][names[best]]
    oracle = sum(max(n[f][c] for c in names) for f in files)

    fig, ax = plt.subplots(figsize=(9.5, 4.2))
    labels = [c.replace("-", " ") for c in names] + ["kNN theo\ntừng mẫu", "Oracle"]
    vals = sums + [loo, oracle]
    colors = [GRAY] * len(names) + [BLUE, LIGHT]
    bars = ax.bar(labels, vals, color=colors, width=0.62)
    bars[-1].set_hatch("///")
    bars[-1].set_edgecolor("#9aa6aa")
    label_bars(ax, bars)
    lo = min(vals)
    ax.set_ylim(lo - (max(vals) - lo) * 1.2 - 2, max(vals) + (max(vals) - lo) * 0.35 + 1)
    ax.set_ylabel(f"Σ n ({len(files)} file train, cột xám = luôn dùng một cấu hình)")
    fig.tight_layout()
    save(fig, "phase4_t1_selector")


def e7():
    if not _exists("phase4/e7_ablation.csv"):
        return
    rows = read_csv("phase4/e7_ablation.csv")
    configs = list(dict.fromkeys(r["config"] for r in rows))
    short = [(c.split(" ", 1)[1] if " " in c else c).replace("Refine v2", "Tinh chỉnh mới") for c in configs]
    fig, axs = plt.subplots(1, 2, figsize=(12.5, 4.4))
    for ax, ood, title in [(axs[0], False, "validation"), (axs[1], True, "OOD")]:
        R = [r for r in rows if bool(r["ood"]) == ood]
        if not R:
            ax.set_visible(False)
            continue
        sums = [sum(r["n"] for r in R if r["config"] == c) for c in configs]
        nfile = len({r["file"] for r in R})
        colors = [GRAY] + [MID] * (len(configs) - 2) + [BLUE]
        bars = ax.bar(range(len(configs)), sums, color=colors, width=0.62)
        label_bars(ax, bars)
        base = sums[0]
        for b, s in zip(bars[1:], sums[1:]):
            ax.annotate(f"{100 * (s - base) / base:+.1f}%", (b.get_x() + b.get_width() / 2, b.get_height()),
                        xytext=(0, 16), textcoords="offset points", ha="center", fontsize=9, color=ORANGE)
        span = max(sums) - min(sums)
        ax.set_ylim(min(sums) - max(span * 1.5, 4), max(sums) + max(span * 0.6, 3))
        ax.set_xticks(range(len(configs)))
        ax.set_xticklabels([f"{c[0]}\n{s}" for c, s in zip(configs, short)], fontsize=8.5)
        ax.set_ylabel(f"Σ n · {title} ({nfile} file)")
    fig.tight_layout()
    save(fig, "phase4_e7_ablation")


def e1_scale():
    if not _exists("phase4/e1_scale.csv"):
        return
    rows = read_csv("phase4/e1_scale.csv")
    groups = list(dict.fromkeys(r["group"] for r in rows))
    fig, ax = plt.subplots(figsize=(8.5, 4.2))
    w = 0.36
    for k, (cfg, col, lab) in enumerate([("full", GRAY, "GLS toàn tấm"), ("bkr", BLUE, "BKR")]):
        vals = []
        for g in groups:
            R = [r for r in rows if r["group"] == g and r["config"] == cfg]
            vals.append(100 * sum(r["nValid"] for r in R) / max(1, sum(r["nMax"] for r in R)))
        bars = ax.bar([i + (k - 0.5) * w for i in range(len(groups))], vals, w, color=col, label=lab)
        label_bars(ax, bars, fmt="{:.1f}")
    nper = len({r["file"] for r in rows}) // max(1, len(groups))
    ax.set_xticks(range(len(groups)))
    ax.set_xticklabels([f"{g}\n({nper} file)" for g in groups])
    ax.set_ylabel("Σ n / Σ n_max (%)")
    ax.set_ylim(50, 90)
    ax.legend(loc="upper left", ncol=2)
    fig.tight_layout()
    save(fig, "phase4_e1_scale")


def benchmark():
    """Baseline, BKR v1 và BKR v2 trên cùng 1.000 file, 120 s/file."""
    v1p, v2p = "phase2/benchmark_bkr_v1_1000f_120s.csv", "phase2/benchmark_bkr_v2_1000f_120s.csv"
    if not (_exists(v1p) and _exists(v2p)):
        return
    v1 = {r["file"]: r for r in read_csv(v1p)}
    v2 = {r["file"]: r for r in read_csv(v2p)}
    files = [f for f in v2 if f in v1 and v2[f]["baseline"] != ""]
    B = [v2[f]["baseline"] for f in files]
    N1 = [v1[f]["n"] for f in files]
    N2 = [v2[f]["n"] for f in files]
    NM = [v2[f]["nMax"] for f in files]
    fig, axs = plt.subplots(1, 3, figsize=(13.5, 4.3))

    ax = axs[0]
    vals = [sum(B), sum(N1), sum(N2), sum(NM)]
    bars = ax.bar(["Baseline", "BKR v1", "BKR v2", "Cận trên"], vals, color=[GRAY, MID, BLUE, LIGHT], width=0.62)
    bars[3].set_hatch("///")
    bars[3].set_edgecolor("#9aa6aa")
    label_bars(ax, bars)
    ax.set_ylabel(f"Σ n ({len(files)} file, 120 s/file)")
    for b_, v in zip(bars[1:3], vals[1:3]):
        ax.text(b_.get_x() + b_.get_width() / 2, v * 0.5, f"+{v - vals[0]}\n({100 * (v - vals[0]) / vals[0]:.1f}%)", ha="center", color="white", fontsize=9)

    ax = axs[1]
    from collections import Counter
    pairs = Counter(zip(N1, N2))
    xs, ys, ss = zip(*[(a, b, c) for (a, b), c in pairs.items()])
    ax.scatter(xs, ys, s=[8 + 5 * c for c in ss], color=BLUE, alpha=0.65, linewidths=0)
    top = max(max(xs), max(ys)) + 2
    ax.plot([0, top], [0, top], color=GRAY, ls="--", lw=1, label="v2 = v1")
    ax.set_xlabel("n của BKR v1")
    ax.set_ylabel("n của BKR v2")
    ax.legend(loc="upper left")
    ax.set_xlim(0, top)
    ax.set_ylim(0, top)
    win, tie, loss = sum(a > b for a, b in zip(N2, N1)), sum(a == b for a, b in zip(N2, N1)), sum(a < b for a, b in zip(N2, N1))
    ax.text(0.97, 0.05, f"v2 thắng {win} · hoà {tie} · thua {loss}", transform=ax.transAxes, ha="right", fontsize=9)

    ax = axs[2]
    u1 = [100 * v1[f]["util"] for f in files]
    u2 = [100 * v2[f]["util"] for f in files]
    ub = [100 * v2[f]["baseline"] * v2[f]["util"] / v2[f]["n"] for f in files if v2[f]["n"] > 0]
    ax.hist(ub, bins=30, color=GRAY, alpha=0.8, label="baseline", edgecolor="white")
    ax.hist(u1, bins=30, color=MID, alpha=0.8, label="BKR v1", edgecolor="white")
    ax.hist(u2, bins=30, color=BLUE, alpha=0.8, label="BKR v2", edgecolor="white")
    ax.set_xlabel(f"tỉ lệ sử dụng vải (%) · trung vị {median(ub):.1f} / {median(u1):.1f} / {median(u2):.1f}")
    ax.set_ylabel("số file")
    ax.legend(loc="upper left")

    fig.tight_layout()
    save(fig, "phase4_benchmark_1000")


def main():
    selector()
    e7()
    e1_scale()
