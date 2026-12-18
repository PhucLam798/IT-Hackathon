"""Sơ đồ kiến trúc BKR v2: lõi hình học 7 bước và bộ điều phối học máy (vẽ bằng matplotlib, không đọc results/)."""
import matplotlib.pyplot as plt
from matplotlib.patches import FancyArrowPatch, FancyBboxPatch

from common import BLUE, DARK, GRAY, LIGHT, save

INK = "#1f2a30"
SUB = "#4a5a62"


def box(ax, x, y, w, h, title, sub, fill="white", edge=INK, dashed=False, title_color=INK):
    ax.add_patch(FancyBboxPatch((x, y), w, h, boxstyle="round,pad=0,rounding_size=0.12",
                                fc=fill, ec=edge, lw=1.3, ls=(0, (4, 3)) if dashed else "-"))
    ax.text(x + w / 2, y + h * 0.68, title, ha="center", va="center", fontsize=10.5, color=title_color)
    ax.text(x + w / 2, y + h * 0.32, sub, ha="center", va="center", fontsize=8.2, color=SUB, linespacing=1.25)


def arrow(ax, p, q, color=INK, dashed=False, rad=0.0):
    ax.add_patch(FancyArrowPatch(p, q, arrowstyle="-|>", mutation_scale=11, color=color, lw=1.2,
                                 ls=(0, (4, 3)) if dashed else "-", connectionstyle=f"arc3,rad={rad}"))


def main():
    fig, ax = plt.subplots(figsize=(15, 7.4))
    ax.set_xlim(0, 15)
    ax.set_ylim(0, 7.4)
    ax.axis("off")

    # Bộ điều phối học máy
    ax.add_patch(FancyBboxPatch((1.55, 5.05), 11.75, 2.15, boxstyle="round,pad=0,rounding_size=0.15",
                                fc="none", ec=BLUE, lw=1.3, ls=(0, (5, 4))))
    ax.text(7.42, 6.98, "Bộ điều phối học máy (không đặt mảnh, chỉ ra quyết định)", ha="center", fontsize=11, color=DARK)
    ai = [
        (1.75, "T1. Cấu hình theo từng mẫu", "kNN chọn 1/4 cấu hình\ntrước khi chạy · dùng ở bước 1"),
        (4.65, "T2. Chia thời gian", "contextual bandit LinUCB\nkhi đang chạy · dùng ở bước 1"),
        (7.55, "AI-guided Destroy & Repair", "LinUCB chọn 1/5 thao tác\ncó prior học trước · bước 4–5"),
        (10.45, "T3. Dừng sớm", "hạ mức ưu tiên\ngiữ mã, không bật · bước 6"),
    ]
    for x, t, s in ai:
        muted = t.startswith("T3")
        box(ax, x, 5.25, 2.7, 1.35, t, s, fill="#f2f4f5" if muted else LIGHT,
            edge=GRAY if muted else BLUE, title_color=SUB if muted else DARK, dashed=muted)

    # Lõi hình học
    ax.add_patch(FancyBboxPatch((1.55, 0.18), 11.75, 4.32, boxstyle="round,pad=0,rounding_size=0.15",
                                fc="none", ec=INK, lw=1.3))
    ax.text(7.42, 4.22, "Lõi hình học Block–Knapsack–Refine (luôn giữ một nghiệm hợp lệ tốt nhất)", ha="center", fontsize=11, color=INK)
    w, h = 2.55, 1.3
    row1 = [(1.85, "0. Tính cận", "n_max theo diện tích,\nnghiệm baseline ngay lập tức"),
            (4.75, "1. Làm gạch", "xếp k bộ vào dải 1500 mm,\nGLS trên đa giác ≤ 18 đỉnh"),
            (7.65, "2. Ghép gạch", "dịch khít và xoay khối 180°,\nkiểm khe tại đường nối"),
            (10.55, "3. Chọn gạch", "knapsack 1D: nhiều bộ nhất,\ntổng dài ≤ 6000 mm")]
    row2 = [(1.85, "4. Tối ưu biên", "co tấm tại đường nối khối,\nnối thêm khối nếu đủ chỗ"),
            (4.75, "5. Thêm bộ n+1", "vùng bất kỳ: đuôi tấm hoặc\nvùng thưa nhất; có D&R"),
            (7.65, "6. Dừng", "đạt n_max, hết tiến triển\nhoặc 92% thời gian"),
            (10.55, "7. Hậu kiểm", "checker độc lập trên đa giác gốc,\nkhe ≥ 1,0001 mm")]
    for x, t, s in row1:
        box(ax, x, 2.55, w, h, t, s)
    for x, t, s in row2:
        box(ax, x, 0.55, w, h, t, s)
    for (x1, *_), (x2, *_) in zip(row1, row1[1:]):
        arrow(ax, (x1 + w, 3.2), (x2, 3.2))
    for (x1, *_), (x2, *_) in zip(row2, row2[1:]):
        arrow(ax, (x1 + w, 1.2), (x2, 1.2))
    # bước 3 → bước 4: đường gấp khúc
    xa, xb = 10.55 + w / 2, 1.85 + w / 2
    ax.plot([xa, xa, xb], [2.55, 2.2, 2.2], color=INK, lw=1.2)
    arrow(ax, (xb, 2.2), (xb, 1.85))
    # vòng lặp bước 6 → bước 5
    xc, xd = 7.65 + w / 2, 4.75 + w / 2
    ax.plot([xc, xc, xd], [0.55, 0.38, 0.38], color=INK, lw=1.1, ls=(0, (4, 3)))
    arrow(ax, (xd, 0.38), (xd, 0.55), dashed=True)
    ax.text((xc + xd) / 2, 0.38, "chưa dừng thì thử tiếp", ha="center", va="center", fontsize=8.2, color=SUB,
            bbox=dict(fc="white", ec="none", pad=1.5))

    # Vào / ra
    box(ax, 0.05, 3.9, 1.3, 0.8, "File đề", ".json")
    box(ax, 13.6, 0.8, 1.3, 0.8, "File nghiệm", ".json")
    arrow(ax, (1.35, 4.3), (1.85, 3.5))
    arrow(ax, (10.55 + w, 1.2), (13.6, 1.2))

    # Điều phối → lõi
    arrow(ax, (7.42, 5.05), (7.42, 4.5), color=BLUE, dashed=True)
    ax.text(7.6, 4.77, "điều phối", va="center", fontsize=8.6, color=DARK)

    save(fig, "architecture_v2")
