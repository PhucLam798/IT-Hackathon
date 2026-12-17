# Hướng dẫn thực nghiệm — IT Hackathon 2026 (xếp rập cắt vải 2D)

Mã nguồn hiện thực kiến trúc chốt trong `tong_quan_it_hackathon_2026_v2.html` (**Block–Knapsack–Refine + Learned Search Controller**) và các thí nghiệm E1–E6, chia thư mục theo từng mốc. Không cần cài thêm thư viện: chỉ cần **Node.js ≥ 20** (máy hiện có Node 24).

## Cấu trúc

| Thư mục | Nội dung | Ứng với báo cáo |
|---|---|---|
| `core/` | Engine dùng chung cho Node và trình duyệt: hình học vector, va chạm, LBF, GLS, khối, knapsack, checker, AI điều phối | Mục 05, 06 |
| `common/` | Pool `worker_threads`, chọn file, viết báo cáo | — |
| `phase0_dataset/` | Đo lại số liệu dataset | Mục 02 |
| `phase1_foundation/` | Checker và I/O, baseline, **E1** | Mốc 1 |
| `phase2_pipeline/` | **E2–E5**, benchmark đủ 1.000 file | Mốc 2 |
| `phase3_ai_controller/` | Tầng **T1/T2/T3**, bộ OOD, **E6** | Mốc 3 |
| `web/` | `nesting_lab.html`: chạy thuật toán và trực quan hoá trên trình duyệt | Sản phẩm B6 (2) |
| `solver_cli.mjs` | Solver dòng lệnh | Sản phẩm B6 (1) |
| `results/` | Báo cáo `.md`, `.json`, `.csv` do các script sinh ra | Sản phẩm B6 (3), mục B3 |

## Chạy nhanh

```bash
./run_all.sh              # mọi phase, cấu hình quick (~15–20 phút trên 12 luồng)
./run_all.sh quick 2      # chỉ phase 2
./run_all.sh full         # gần điều kiện thi: 120 s/file, 1.000 file (nhiều giờ)
THREADS=6 ./run_all.sh    # giới hạn số luồng

# Giải một file và kiểm tra bằng checker
node solver_cli.mjs train/set_000000.json out.json --time 120 --threads 8
node solver_cli.mjs train/set_000000.json out.json --params results/phase3/t1_best_params.json \
     --controller bandit --stop-model results/phase3/t3_model.json

# Giao diện: mở trực tiếp file sau bằng Chrome hoặc Firefox (không cần server)
web/nesting_lab.html      # sau khi sửa core/ hoặc web/template.html: node web/build.mjs
```

## Từng phase

| Lệnh | Đo gì | Báo cáo |
|---|---|---|
| `node phase0_dataset/measure_dataset.mjs` | Bảng mục 02: loại mảnh, số mảnh/bộ, cận n, tỉ lệ lấp, chi phí khe, bề rộng hẹp nhất, rút gọn | `results/phase0/dataset_stats.md` |
| `node phase1_foundation/test_checker.mjs` | 15 kiểm thử: khe 0,9999/1,0001, lồng nhau, thiếu mảnh, ra ngoài, xoay, 9 chữ số; đối chiếu engine và checker trên 20.000 cặp | `results/phase1/checker_tests.md` |
| `node phase1_foundation/run_baseline.mjs` | Phương án 0 trên 1.000 file | `results/phase1/baseline.md` |
| `node phase1_foundation/e1_full_vs_bkr.mjs --per-group 4 --time 30` | **E1**: GLS toàn tấm và BKR ở 3 nhóm quy mô (~150, ~400, ~1.200 mảnh) | `results/phase1/e1_full_vs_bkr.md` |
| `node phase2_pipeline/e2_docking.mjs` | **E2**: ghép khít, có hoặc không xoay khối 180°; ℓₖ − ℓₖ′ | `results/phase2/e2_docking.md` |
| `node phase2_pipeline/e3_config_sweep.mjs` | **E3**: K tối đa × tỉ lệ thời gian khối/refine | `results/phase2/e3_config_sweep.md` |
| `node phase2_pipeline/e4_time_to_final.mjs` | **E4**: thời gian đến nghiệm cuối, dừng sớm, tỉ lệ dừng nhầm | `results/phase2/e4_time_to_final.md` |
| `node phase2_pipeline/e5_simplify.mjs` | **E5**: rút gọn bao trùm và DP + phồng; tốc độ va chạm; tổng n | `results/phase2/e5_simplify.md` |
| `node phase2_pipeline/benchmark.mjs --files 1000 --time 120` | Bảng B3: n, sử dụng, thời gian, hợp lệ, so với baseline và cận trên | `results/phase2/benchmark_*.md` |
| `node phase3_ai_controller/gen_ood.mjs` | Bộ OOD: hình tròn, đa giác 256 đỉnh, bộ 30 loại | `data/ood/` |
| `node phase3_ai_controller/t1_tune.mjs` | **T1**: random search + successive halving | `results/phase3/t1_best_params.*` |
| `node phase3_ai_controller/t2_bandit.mjs` | **T2**: bandit UCB1 và quy tắc √k | `results/phase3/t2_bandit.md` |
| `node phase3_ai_controller/t3_collect.mjs` rồi `t3_train.mjs` | **T3**: nhãn quỹ đạo, GBDT P(đạt n+1), chọn ngưỡng để dừng nhầm ≤ 1% | `results/phase3/t3_model.*` |
| `node phase3_ai_controller/e6_ablation.mjs` | **E6**: Quy tắc / +T1 / +T2 / +T3 trên validation và OOD | `results/phase3/e6_ablation.md` |

Tham số chung: `--files N` lấy N file trải đều, `--list set_000001,set_000002` chọn file cụ thể, `--time` là số giây cho mỗi lần giải, `--threads` là số luồng, `--seeds 1,2`. Chia train và validation cố định: file thứ i thuộc validation khi `i % 5 == 4`. T1 và T3 chỉ huấn luyện trên phần train.

## Pipeline BKR trong `core/solver.js`

0. **Cận và ca biên.** `n_max = ⌊L·W / Σ(A + ½·chu vi·g)⌋`. Mảnh không vừa tấm ở mọi góc xoay thì trả `n = 0`.
1. **Thư viện khối.** Với k = 1..K bộ, xếp dải rộng 1500 mm sao cho chiều dài ℓₖ nhỏ nhất. Mỗi khối dựng ban đầu bằng LBF lấy mẫu, sau đó lặp: cắt dải tại vị trí ngẫu nhiên rồi dịch phần bên phải sang trái, GLS tách chồng lấn (độ chồng đo bằng các "pole" là đường tròn nội tiếp, có trọng số GLS), cuối cùng nén trái. Khối chạy song song khi `--threads > 1`; khi chạy 1 luồng thì thời gian được chia theo quy tắc √k hoặc bằng bandit (T2).
2. **Ghép khít.** Đặt khối sau sát khối trước bằng quét thô rồi tìm nhị phân; có thử xoay cả khối 180° (phép xoay, không lật).
3. **Knapsack 1D.** `dp[Σk][khối cuối]` là tổng chiều dài nhỏ nhất, có tính lợi ích ghép giữa từng cặp khối. Lấy Σk lớn nhất mà Σℓ′ ≤ 6000; nếu hoà thì lấy tổng chiều dài ngắn hơn.
4. **Refine n+1.** Thả LBF bộ mới vào phần vải dư và các khe; phần còn thiếu được xử lý bằng GLS trong cửa sổ cuối tấm, mảnh ngoài cửa sổ giữ cố định. Thất bại thì mở rộng cửa sổ.
5. **Dừng.** Dừng khi đạt `n_max`, khi tỉ lệ sử dụng cần cho n+1 vượt ngưỡng, khi không còn cải thiện, khi mô hình T3 báo dừng, hoặc ở mốc an toàn `0,92 × timeLimit`.
6. **Hậu kiểm.** Checker độc lập trong `core/checker.js` tính lại Q = T + R(θ)·P trên đỉnh gốc, in số với 9 chữ số thập phân rồi đọc lại để kiểm tra. Khi tìm kiếm dùng khe 1,001 mm.

## Giả định cần xác nhận với BTC

- **Định dạng nghiệm.** Đề chưa cho định dạng chính thức, nên tạm dùng `{ L, W, n, WA, placements: [{ set_id, id, rotation (độ, ngược chiều kim đồng hồ, quanh gốc toạ độ đỉnh gốc), x, y, vertices }] }`. Nếu BTC công bố định dạng khác, chỉ cần sửa `core/io.js` (và phần đọc trong `core/checker.js`).
- **Hình tròn.** Mảnh có trường `radius` (hoặc `circle.radius`) được thay bằng đa giác **ngoại tiếp** 64 cạnh. Cách này luôn an toàn về khe, nhưng WA tính theo diện tích đa giác nên lớn hơn πr² khoảng 0,16%.
- **Thời gian.** Solver chạy trên Node, nên thời gian khởi động runtime (~50 ms) có bị tính. Báo cáo khuyến nghị bản nộp viết bằng Rust/C++; engine trong `core/` đã tách module để chuyển ngôn ngữ dễ dàng.

## Giới hạn hiện tại

Engine viết bằng JavaScript nên chậm hơn sparrow/jagua-rs (Rust) nhiều lần. Mật độ khối hiện đạt khoảng 75–83% sau 10–40 s, và vẫn tăng theo thời gian chạy (đo ở chế độ 1 luồng: +2% khi tăng từ 10 s lên 40 s). Vì vậy mọi số liệu trong `results/` phản ánh **engine này với ngân sách thời gian đã ghi trong từng báo cáo**, chưa phải trần của kiến trúc. Muốn so sánh với báo cáo thì cần chạy `./run_all.sh full`.
