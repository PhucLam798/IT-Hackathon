# Phase 1 — Mốc 1: nền tảng (checker, I/O, baseline, E1)

| Script | Mục đích |
|---|---|
| `test_checker.mjs` | Kiểm thử checker vector và I/O 9 chữ số; đối chiếu `polysTooClose` (engine) với `polyDistance` (checker) |
| `run_baseline.mjs` | Phương án 0 (hộp bao + Shelf) trên N file, làm đối chứng cho mọi thí nghiệm sau |
| `e1_full_vs_bkr.mjs` | **E1**: GLS toàn tấm và Block–Knapsack–Refine với cùng ngân sách, ở 3 nhóm quy mô. Chấm theo luật thi (n trước, bằng n thì so thời gian). Thêm `--save` để lưu file nghiệm |
