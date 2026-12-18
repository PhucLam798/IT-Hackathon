"""Phase 0 — đặc trưng của 1.000 file dữ liệu (results/phase0/dataset_stats.csv)."""
import matplotlib.pyplot as plt

from common import LIGHT, MID, BLUE, GRAY, ORANGE, median, read_csv, save


def main():
    rows = read_csv("phase0/dataset_stats.csv")
    col = lambda k: [r[k] for r in rows]

    fig, axs = plt.subplots(2, 3, figsize=(13, 7))

    ax = axs[0, 0]
    ax.hist(col("piecesPerSet"), bins=range(8, 42, 2), color=BLUE, edgecolor="white")
    ax.axvline(median(col("piecesPerSet")), color=ORANGE, ls="--", lw=1.5)
    
    ax.set_xlabel("số mảnh / bộ"); ax.set_ylabel("số file")
    ax.text(0.97, 0.93, f"trung vị = {median(col('piecesPerSet')):.0f}", transform=ax.transAxes, ha="right", color=ORANGE)

    ax = axs[0, 1]
    ax.hist(col("nUpperPadded"), bins=range(4, 46, 2), color=BLUE, edgecolor="white")
    ax.axvline(median(col("nUpperPadded")), color=ORANGE, ls="--", lw=1.5)
    
    ax.set_xlabel("n tối đa có thể"); ax.set_ylabel("số file")
    ax.text(0.97, 0.93, f"trung vị = {median(col('nUpperPadded')):.0f}", transform=ax.transAxes, ha="right", color=ORANGE)

    ax = axs[0, 2]
    ax.hist(col("pieces85"), bins=30, color=BLUE, edgecolor="white")
    ax.axvline(median(col("pieces85")), color=ORANGE, ls="--", lw=1.5)
    
    ax.set_xlabel("số mảnh trên tấm"); ax.set_ylabel("số file")
    ax.text(0.97, 0.93, f"trung vị = {median(col('pieces85')):.0f}", transform=ax.transAxes, ha="right", color=ORANGE)

    ax = axs[1, 0]
    ax.hist(col("rectFill"), bins=30, alpha=0.9, color=GRAY, label="hình chữ nhật bao (xoay tối ưu)")
    ax.hist(col("hullFill"), bins=30, alpha=0.75, color=BLUE, label="bao lồi")
    
    ax.set_xlabel("%"); ax.set_ylabel("số file"); ax.set_ylim(0, ax.get_ylim()[1] * 1.3); ax.legend(loc="upper left", fontsize=8)

    ax = axs[1, 1]
    ax.hist(col("gapCost"), bins=30, color=BLUE, edgecolor="white")
    
    ax.set_xlabel("% diện tích bộ"); ax.set_ylabel("số file")

    ax = axs[1, 2]
    ax.boxplot([col("simplify18"), col("simplify14")], tick_labels=["≤ 18 đỉnh", "≤ 14 đỉnh"], widths=0.5,
               patch_artist=True, boxprops=dict(facecolor=LIGHT), medianprops=dict(color=ORANGE, lw=2))
    
    ax.set_ylabel("% diện tích bộ")

    fig.tight_layout()
    save(fig, "phase0_dataset")


if __name__ == "__main__":
    main()
