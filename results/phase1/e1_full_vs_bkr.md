# E1 — GLS toàn tấm vs Block–Knapsack–Refine

Ngân sách 20 s/file, seeds 1, 1 luồng/lần chạy. 9 file (3/nhóm).

| Nhóm | Thuật toán | Lượt | Σ n | Σ n_max | Sử dụng TB (%) | Trung vị t đến nghiệm cuối (s) | Trung vị t chạy (s) | Hợp lệ |
|---|---|---|---|---|---|---|---|---|
| ~150 mảnh | full | 3 | 19 | 27 | 66.01 | 0.23 | 18.4 | 3/3 |
| ~150 mảnh | bkr | 3 | 20 | 27 | 71.01 | 11.06 | 18.4 | 3/3 |
| ~400 mảnh | full | 3 | 35 | 48 | 68.25 | 1.75 | 18.4 | 3/3 |
| ~400 mảnh | bkr | 3 | 36 | 48 | 70.52 | 11.2 | 18.4 | 3/3 |
| ~1.200 mảnh | full | 3 | 85 | 118 | 69.28 | 2.66 | 18.41 | 3/3 |
| ~1.200 mảnh | bkr | 3 | 91 | 118 | 74.12 | 11.12 | 18.41 | 3/3 |

- ~150 mảnh: BKR thắng/hoà/thua = 1/2/0 (bằng n thì so tổng thời gian chạy)
- ~400 mảnh: BKR thắng/hoà/thua = 1/2/0 (bằng n thì so tổng thời gian chạy)
- ~1.200 mảnh: BKR thắng/hoà/thua = 3/0/0 (bằng n thì so tổng thời gian chạy)

**Kết luận tự động:** BKR ≥ GLS toàn tấm về tổng n → giữ kiến trúc chốt (Phương án 8).