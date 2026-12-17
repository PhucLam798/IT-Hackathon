# Phase 0 — Số liệu dataset (mục 02)

`node phase0_dataset/measure_dataset.mjs [--files N] [--dir train]`

Đo lại trên toàn bộ file train: số loại mảnh, số mảnh/bộ, diện tích bộ, cận trên n (có và không cộng nửa khe), n ở mức 85%, số đỉnh, tỉ lệ lấp HCN bao (xoay tối ưu) và bao lồi, chi phí khe 1 mm, bề rộng hẹp nhất (calipers), diện tích tăng thêm khi rút gọn bao trùm xuống ≤18 và ≤14 đỉnh, số hình mảnh khác nhau. Kết quả nằm trong `results/phase0/dataset_stats.{md,json,csv}` và có cột đối chiếu với Bản 2.
