#!/usr/bin/env python3
"""Vẽ toàn bộ hình từ results/ và lưu vào visualize_results/figures/.

    python plot_all.py            # vẽ tất cả
    python plot_all.py 0 2        # chỉ vẽ phase 0 và phase 2
"""
import sys

import architecture
import common
import phase0
import phase1
import phase2
import phase3
import phase4

PHASES = {"0": phase0, "1": phase1, "2": phase2, "3": phase3, "4": phase4, "kien_truc": architecture}


def main(argv):
    if "5" in argv:
        sys.path.insert(0, str(common.ROOT / "phase5_extension"))
        import phase5
        PHASES["5"] = phase5
    common.setup_style()
    chosen = argv or list(PHASES)
    for p in chosen:
        if p not in PHASES:
            sys.exit(f"Phase không hợp lệ: {p} (chọn 0–4 hoặc kien_truc)")
        print(f"Phase {p}:")
        PHASES[p].main()
    print(f"\nXong. Hình nằm trong {common.OUT}")


if __name__ == "__main__":
    main(sys.argv[1:])
