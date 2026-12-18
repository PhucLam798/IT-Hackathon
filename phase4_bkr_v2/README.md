# Phase 4: BKR chỉnh lại và đánh giá ở 120 giây

Phase này thực hiện bảng "Chỉnh lại kiến trúc thuật toán" và đánh giá lại ở ngân sách thi đấu 120 giây. Engine vẫn là JavaScript, không chuyển sang Rust. Mọi chế độ cũ vẫn giữ nguyên. Thành phần mới chỉ bật khi truyền tham số tương ứng, nên các thí nghiệm phase 0–3 chạy lại vẫn ra đúng kết quả cũ.

## Những gì đã đổi

| Thành phần | Phase 1–3 | Phase 4 | Tham số | Mã nguồn |
|---|---|---|---|---|
| Tạo khối | GLS | Giữ GLS. Tối ưu tốc độ bằng rút gọn đa giác bao trùm ≤ 18 đỉnh (số vòng co dải trong 8 s tăng từ 15 lên 31) | `simplify: 18` | `core/simplify.js` |
| Lựa chọn khối | Quy hoạch động | Giữ | | `core/blocks.js` |
| Ghép khối | Tịnh tiến, xoay 180° | Thêm tối ưu biên: co tấm tại các đường nối giữa hai khối, chỉ mảnh gần đường nối được GLS di chuyển | `refineMode: 'v2'` | `localShrink`, `shrinkPass` trong `core/improve.js` |
| Tinh chỉnh | Chỉ cửa sổ cuối tấm | Chọn được bất kỳ vùng nào (vùng thưa nhất theo hồ sơ mật độ), và nối thêm khối dựng sẵn khi phần dư đủ chỗ | `refineMode: 'v2'` | `sparseWindow`, `addSetWindow`, `appendBlock` |
| T1 | Một cấu hình chung cho mọi file | Dự đoán cấu hình theo từng mẫu: kNN trên 8 đặc trưng tĩnh, chọn 1 trong 4 cấu hình | `selector` | `selectConfig` trong `core/controller.js` |
| T2 | UCB1 | Contextual bandit (LinUCB dùng chung mô hình). Ngữ cảnh mỗi khối: k, mật độ, phần thưởng gần nhất, tỉ lệ thời gian đã dùng, khối có nằm trong nghiệm knapsack hiện tại không | `controller: 'linucb'` | `LinUCB` trong `core/controller.js` |
| T3 | Dự đoán dừng sớm | Hạ mức ưu tiên: giữ mã, không bật trong cấu hình phase 4 | | |
| Bổ sung | Chưa có | AI-guided Destroy & Repair: mỗi lượt LinUCB chọn 1 trong 5 thao tác (co, thêm bộ ở đuôi, D&R ở đuôi, thêm bộ ở vùng thưa, D&R ở vùng thưa) theo ngữ cảnh. Prior học offline từ nhật ký chạy trên file train | `refineMode: 'v2'`, `opPrior` | `refineLoopV2` trong `core/solver.js` |

Destroy & Repair: gỡ mọi mảnh nằm trọn trong một cửa sổ, xếp lại chúng cùng một bộ mới (mảnh lớn trước, Left-Bottom-Fill), phần không đặt được thì đặt chồng rồi GLS tách chồng lấn trong cửa sổ. Thao tác thất bại thì khôi phục nguyên trạng, nên nghiệm luôn hợp lệ.

## Chạy

```bash
./phase4_bkr_v2/run_phase4.sh            # đủ: khoảng 5 giờ trên máy 12 luồng
QUICK=1 ./phase4_bkr_v2/run_phase4.sh    # chạy thử vài phút
```

| Bước | Script | Việc làm | Kết quả |
|---|---|---|---|
| 1 | `t1_portfolio.mjs --files 88 --time 60` | Chạy 4 cấu hình trên 88 file train, học kNN chọn cấu hình, gom nhật ký thao tác làm prior LinUCB | `results/phase4/selector.*`, `op_prior.json` |
| 2 | `write_final_params.mjs` | Ghi cấu hình cuối của BKR | `results/phase4/final_params.json` |
| 3 | `e7_ablation.mjs --files 40 --ood 24 --time 120` | A Quy tắc · B +T1 chung · C +T1 theo từng mẫu · D +T2 contextual · E +Tinh chỉnh mới | `results/phase4/e7_ablation.*` |
| 4 | `e1_scale.mjs --per-group 10 --time 120` | GLS toàn tấm và BKR trên 30 file, 3 nhóm quy mô | `results/phase4/e1_scale.*` |
| 5 | `../phase2_pipeline/benchmark.mjs --files 1000 --time 120 --params results/phase4/final_params.json --name benchmark_bkr_v2_1000f_120s` | BKR trên đủ 1.000 file, kèm cột đối chứng | `results/phase2/benchmark_bkr_v2_1000f_120s.*` |

Giải một file bằng cấu hình phase 4:

```bash
node solver_cli.mjs train/set_000000.json out.json --time 120 --params results/phase4/final_params.json
```

Vẽ hình: `cd visualize_results && .venv/bin/python plot_all.py 4`.

## Lưu ý khi đọc kết quả

- Mỗi lần giải dùng 1 luồng để chạy được 11 file song song. Khi thi, solver có thể dùng nhiều luồng nên kết quả có thể tốt hơn.
- Bộ chọn cấu hình học trên 88 file thuộc phần train. Benchmark 1.000 file có chứa các file đó. Con số không rò rỉ là cột C của E7 trên tập validation và OOD.
- Solver cắt thời gian theo đồng hồ thật, nên hai lần chạy cùng seed có thể lệch nhau một vài bộ. Chênh lệch nhỏ hơn mức đó nên coi là hoà.

## Kết quả đã đo

| | Đối chứng | BKR |
|---|---|---|
| Σ số bộ trên 1.000 file, 120 s | 14.952 | 18.177 |
| Tỉ lệ sử dụng trung vị | 64,5% | 78,6% |
| Hợp lệ | 1.000/1.000 | 1.000/1.000 |

E7 (tổng 64 file): A 954 · B 964 · C 969 · D 967 · E 967; ở OOD các cấu hình T1 thấp hơn quy tắc 3%. E1 ở 120 s: BKR 94/165/307 so với GLS 85/150/279 bộ. Chi tiết: `results/phase4/*.md`.
