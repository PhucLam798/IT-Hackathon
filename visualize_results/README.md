# visualize_results — vẽ biểu đồ từ kết quả thí nghiệm

Đọc các file CSV/JSON trong `../results/` và vẽ biểu đồ bằng **Python + matplotlib**, với bảng màu cyan–teal lấy theo logo SEAS (sửa ở `common.py`). Hình lưu vào `figures/` (PNG, 200 dpi) để chèn vào báo cáo.

## Cài đặt (một lần)

```bash
cd visualize_results
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt     # matplotlib, numpy
```

Trên Windows: `.venv\Scripts\pip install -r requirements.txt`.

## Chạy

```bash
.venv/bin/python plot_all.py        # vẽ tất cả (khoảng vài giây)
.venv/bin/python plot_all.py 2      # chỉ phase 2 (có thể ghi nhiều phase: 0 2 3)
```

Cần chạy các thí nghiệm trước (`../run_all.sh`) để có dữ liệu trong `results/`. Chạy lại thí nghiệm xong thì chạy lại `plot_all.py` là hình tự cập nhật.

## Hình nào lấy từ file nào

| Hình trong `figures/` | Nội dung | Dữ liệu nguồn |
|---|---|---|
| `phase0_dataset.png` | Phân bố số mảnh, cận trên n, tỉ lệ lấp, chi phí khe, độ phình khi rút gọn | `phase0/dataset_stats.csv` |
| `phase1_baseline.png` | Tỉ lệ sử dụng và số bộ còn thiếu của baseline | `phase1/baseline.csv` |
| `phase1_e1.png` | E1: GLS toàn tấm so với BKR theo quy mô | `phase1/e1_full_vs_bkr.csv` |
| `phase2_benchmark.png` | BKR so với baseline trên từng file | `phase2/benchmark_bkr_44f_20s.csv` |
| `phase2_e2_docking.png` | E2: ghép khít, mm tiết kiệm | `phase2/e2_docking.csv` |
| `phase2_e3_config.png` | E3: Σn theo (K, tỉ lệ thời gian) | `phase2/e3_config_sweep.csv` |
| `phase2_e4_early_stop.png` | E4: thời gian dừng và dừng nhầm | `phase2/e4_time_to_final.json` |
| `phase2_e5_simplify.png` | E5: rút gọn đa giác | `phase2/e5_simplify.json` |
| `phase3_ai_summary.png` | T1, T2 so với quy tắc và E6 ablation | `phase3/*.json` |
| `phase3_t1_search.png` | T1: các cấu hình được thử qua từng vòng | `phase3/t1_best_params.json` |
| `phase3_t2_per_file.png` | T2: bandit và quy tắc theo từng file | `phase3/t2_bandit.json` |

## Tuỳ chỉnh

- Màu và style: `common.py` (`setup_style()` và các hằng `BLUE`, `GRAY`…).
- Thêm hình mới: viết hàm trong `phase*.py` rồi gọi trong `main()` của file đó.
- Đổi độ phân giải: sửa `savefig.dpi` trong `common.py`.
