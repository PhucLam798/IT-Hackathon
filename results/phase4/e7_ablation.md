# E7 — Ablation kiến trúc mới (40 validation + 24 OOD, 120 s/file, 1 luồng)

| Tập | Cấu hình | Σ n | So với A | Sử dụng TB (%) | Trung vị t (s) | Không hợp lệ | Quá giờ | Lỗi chạy |
|---|---|---|---|---|---|---|---|---|
| validation | A Quy tắc | 724 | +0 (0.00%) | 76.02 | 110.4 | 0 | 0 | 0 |
| validation | B +T1 chung | 742 | +18 (2.49%) | 77.61 | 110.4 | 0 | 0 | 0 |
| validation | C +T1 từng mẫu | 746 | +22 (3.04%) | 78.37 | 110.4 | 0 | 0 | 0 |
| validation | D +T2 contextual | 741 | +17 (2.35%) | 77.99 | 110.4 | 0 | 0 | 0 |
| validation | E +Refine v2 (D&R) | 743 | +19 (2.62%) | 78.14 | 110.4 | 0 | 0 | 0 |
| OOD | A Quy tắc | 230 | +0 (0.00%) | 69.58 | 110.4 | 0 | 0 | 0 |
| OOD | B +T1 chung | 222 | -8 (-3.48%) | 67.14 | 110.4 | 0 | 0 | 0 |
| OOD | C +T1 từng mẫu | 223 | -7 (-3.04%) | 67.27 | 110.4 | 0 | 0 | 0 |
| OOD | D +T2 contextual | 226 | -4 (-1.74%) | 68.11 | 110.4 | 0 | 0 | 0 |
| OOD | E +Refine v2 (D&R) | 224 | -6 (-2.61%) | 67.47 | 110.4 | 0 | 0 | 0 |
| tổng | A Quy tắc | 954 | +0 (0.00%) | 73.61 | 110.4 | 0 | 0 | 0 |
| tổng | B +T1 chung | 964 | +10 (1.05%) | 73.68 | 110.4 | 0 | 0 | 0 |
| tổng | C +T1 từng mẫu | 969 | +15 (1.57%) | 74.21 | 110.4 | 0 | 0 | 0 |
| tổng | D +T2 contextual | 967 | +13 (1.36%) | 74.29 | 110.4 | 0 | 0 | 0 |
| tổng | E +Refine v2 (D&R) | 967 | +13 (1.36%) | 74.14 | 110.4 | 0 | 0 | 0 |

- Cấu hình T1 theo từng mẫu đã chọn (C): T1-chung × 12, K2-nhieu-thoi-gian × 44, da-giac-goc × 1, K4-nhieu-thoi-gian × 7
- Thao tác refine v2 (E): shrink 21/44, tail 0/0, dr-tail 0/0, win 0/0, dr-win 0/210