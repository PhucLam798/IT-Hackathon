"""Phase 3 — T1, T2, E6 (ablation) và đường học của T1."""
import matplotlib.pyplot as plt

from common import BLUE, GRAY, ORANGE, label_bars, read_json, save


def ai_summary():
    t1 = read_json("phase3/t1_best_params.json")
    t2 = read_json("phase3/t2_bandit.json")
    e6 = read_json("phase3/e6_ablation.json")

    fig, axs = plt.subplots(1, 2, figsize=(11.5, 4.6))

    # (a) T1 và T2 so với quy tắc
    ax = axs[0]
    s_rule = sum(r["nValid"] for r in t2 if r["config"] == "rule")
    s_band = sum(r["nValid"] for r in t2 if r["config"] == "bandit")
    w = 0.34
    pairs = [("T1 · tối ưu tham số\n(8 file train)", t1["defaultSumN"], t1["sumN"]),
             ("T2 · bandit UCB1\n(8 file)", s_rule, s_band)]
    for i, (name, a, b) in enumerate(pairs):
        b1 = ax.bar(i - w / 2 - 0.01, a, w, color=GRAY, label="Quy tắc / mặc định" if i == 0 else None)
        b2 = ax.bar(i + w / 2 + 0.01, b, w, color=BLUE, label="Có AI" if i == 0 else None)
        label_bars(ax, b1); label_bars(ax, b2, bold=True)
    ax.set_xticks(range(2)); ax.set_xticklabels([p[0] for p in pairs])
    lo = min(min(p[1], p[2]) for p in pairs)
    ax.set_ylim(lo * 0.85, max(max(p[1], p[2]) for p in pairs) * 1.08)
    ax.set_ylabel("Σ n"); ax.legend(loc="upper right")

    # (b) E6 ablation, tách validation / OOD
    ax = axs[1]
    order = ["Quy tắc", "+T1", "+T1+T2"]
    for name, flt, col, ls, mk in [("Validation", lambda f: f.startswith("set_"), BLUE, "-", "o"),
                                   ("OOD (tròn, 256 đỉnh, 30 loại)", lambda f: not f.startswith("set_"), ORANGE, "--", "s")]:
        ys = [sum(r["nValid"] for r in e6 if r["config"] == c and flt(r["file"])) for c in order]
        ax.plot(order, ys, ls, marker=mk, color=col, lw=1.6, ms=6, label=name)
        for x, y in zip(order, ys):
            ax.annotate(f"{y}", (x, y), xytext=(0, 7), textcoords="offset points", ha="center", fontsize=9)
    ax.set_ylabel("Σ n")
    ax.legend(loc="center right"); ax.margins(x=0.1, y=0.15)
    ax.text(0.01, 0.02, "0 lỗi khe, 0 lần quá giờ ở mọi cấu hình", transform=ax.transAxes, fontsize=8.5, color="#555")

    fig.tight_layout()
    save(fig, "phase3_ai_summary")


def t1_history():
    t1 = read_json("phase3/t1_best_params.json")
    hist = t1["history"]
    rungs = sorted({h["rung"] for h in hist})
    fig, axs = plt.subplots(1, len(rungs), figsize=(5.2 * len(rungs), 4), sharey=False)
    if len(rungs) == 1:
        axs = [axs]
    for ax, rg in zip(axs, rungs):
        sel = sorted([h for h in hist if h["rung"] == rg], key=lambda h: -h["sumN"])
        bars = ax.barh([h["name"] for h in sel][::-1], [h["sumN"] for h in sel][::-1],
                       color=[BLUE if h["name"] != "default" else GRAY for h in sel][::-1])
        for b in bars:
            ax.annotate(f"{b.get_width():.0f}", (b.get_width(), b.get_y() + b.get_height() / 2), xytext=(3, 0),
                        textcoords="offset points", va="center", fontsize=9)
        ax.set_xlim(min(h["sumN"] for h in sel) * 0.9, max(h["sumN"] for h in sel) * 1.04)
        ax.set_xlabel(f"Vòng {rg + 1} ({sel[0]['files']} file) · Σ n (cột xám = tham số mặc định)"); ax.grid(axis="y", visible=False)
    fig.tight_layout()
    save(fig, "phase3_t1_search")


def t2_per_file():
    t2 = read_json("phase3/t2_bandit.json")
    files = sorted({r["file"] for r in t2})
    get = lambda c: {r["file"]: r["nValid"] for r in t2 if r["config"] == c}
    rule, band = get("rule"), get("bandit")
    import numpy as np
    x = np.arange(len(files)); w = 0.38
    fig, ax = plt.subplots(figsize=(8.5, 4))
    ax.bar(x - w / 2, [rule[f] for f in files], w, color=GRAY, label="Quy tắc chia đều")
    ax.bar(x + w / 2, [band[f] for f in files], w, color=BLUE, label="Bandit UCB1")
    ax.set_xticks(x); ax.set_xticklabels([f.replace("set_", "").replace(".json", "") for f in files], rotation=45)
    ax.set_xlabel("file"); ax.set_ylabel("n"); ax.legend(ncol=2, loc="upper right")
    ax.set_ylim(0, max(list(rule.values()) + list(band.values())) * 1.25)
    
    fig.tight_layout()
    save(fig, "phase3_t2_per_file")


def main():
    ai_summary(); t1_history(); t2_per_file()


if __name__ == "__main__":
    main()
