# E5 — Rút gọn đa giác

## A. Diện tích phình (% diện tích bộ) — 200 file

| Số đỉnh mục tiêu | Đỉnh TB thực tế | Bao trùm: trung vị | Bao trùm: P90 | DP + phồng (ước lượng): trung vị | DP + phồng: P90 | Đa giác đơn | Bao trùm đỉnh gốc |
|---|---|---|---|---|---|---|---|
| 32 | 22.94 | 0.06 | 0.09 | 0.51 | 0.66 | 2293/2293 | 2293/2293 |
| 24 | 18.28 | 0.16 | 0.21 | 1.11 | 1.45 | 2293/2293 | 2293/2293 |
| 18 | 14.33 | 0.36 | 0.47 | 2.34 | 2.85 | 2293/2293 | 2293/2293 |
| 14 | 11.56 | 0.75 | 0.98 | 4.28 | 5.72 | 2293/2293 | 2293/2293 |

## B. Tốc độ kiểm tra khe (µs / cặp, polysTooClose)

| Đa giác | µs/cặp |
|---|---|
| Gốc | 0.82 |
| Bao trùm ≤32 đỉnh | 0.49 |
| Bao trùm ≤24 đỉnh | 0.41 |
| Bao trùm ≤18 đỉnh | 0.35 |
| Bao trùm ≤14 đỉnh | 0.33 |

## C. Ảnh hưởng tới tổng n (6 file validation, 20 s)

| Cấu hình | Σ n | Sử dụng TB (%) | Hợp lệ (checker trên đa giác GỐC) |
|---|---|---|---|
| goc | 105 | 74.18 | 6/6 |
| bao_24 | 106 | 74.58 | 6/6 |
| bao_18 | 106 | 74.58 | 6/6 |

Kết luận cần đọc theo tổng n, không chỉ tốc độ va chạm (đúng nguyên tắc E5).