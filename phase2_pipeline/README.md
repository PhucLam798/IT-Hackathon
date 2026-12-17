# Phase 2 — Mốc 2: pipeline đầy đủ (E2–E5 + benchmark)

| Script | Mục đích |
|---|---|
| `e2_docking.mjs` | **E2**: ghép khít khối (tịnh tiến, có hoặc không xoay 180°). Đo ℓₖ − ℓₖ′ và số file tăng n |
| `e3_config_sweep.mjs` | **E3**: quét `maxK × blockFrac`, cho ra không gian tìm kiếm của T1 |
| `e4_time_to_final.mjs` | **E4**: thời gian đến nghiệm cuối và thời gian dừng; so quy tắc dừng sớm với chạy hết giờ (tỉ lệ dừng nhầm) |
| `e5_simplify.mjs` | **E5**: rút gọn bao trùm và DP + phồng (diện tích phình), tốc độ va chạm, ảnh hưởng tới tổng n |
| `benchmark.mjs` | Bảng B3 trên tới 1.000 file: n, sử dụng, thời gian, hợp lệ, so với baseline. Thêm `--params` để dùng tham số T1, `--save` để lưu nghiệm |
