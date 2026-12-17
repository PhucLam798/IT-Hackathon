# Phase 3 — Mốc 3: tầng AI điều phối (T1, T2, T3) + E6

AI **không đặt mảnh**; nó chỉ quyết định cách chia thời gian và thời điểm dừng. Mọi module đều có phương án dự phòng là quy tắc.

| Script | Mục đích |
|---|---|
| `gen_ood.mjs` | Sinh `data/ood/`: hình tròn 10–150 mm, đa giác lõm tới 256 đỉnh, bộ 30 loại, bộ trộn |
| `t1_tune.mjs` | **T1**: tối ưu tham số offline (random search + successive halving), chỉ dùng file train. Kết quả ghi vào `results/phase3/t1_best_params.json` |
| `t2_bandit.mjs` | **T2**: bandit UCB1 chia thời gian giữa các khối k, so với quy tắc √k (chế độ 1 luồng) |
| `t3_collect.mjs` | **T3**: chạy hết giờ, ghi đặc trưng ở mỗi lần thử n+1, gán nhãn "về sau còn tăng n không" |
| `t3_train.mjs` | **T3**: GBDT logistic (tự viết, xuất JSON). Chia theo file, chọn ngưỡng để dừng nhầm ≤ 1%, so với quy tắc ngưỡng sử dụng |
| `e6_ablation.mjs` | **E6**: Quy tắc / +T1 / +T2 / +T3 trên validation và OOD. Chỉ GIỮ module nào đạt tiêu chí |

Nên chạy theo thứ tự: `gen_ood → t1 → t2 → t3_collect → t3_train → e6`.
