# Phase 0 — Số liệu dataset (1000 file)

Đo bằng engine JS của repo (core/geometry.js, core/problem.js), 22.8 s.

| Chỉ số | Min | Trung vị | P90 | Max | Báo cáo Bản 2 (min · trung vị · P90 · max) |
|---|---|---|---|---|---|
| Loại mảnh / bộ | 6 | 12 | 16 | 16 | 6 · 12 · 16 · 16 |
| Số mảnh / bộ | 9 | 25 | 35 | 40 | 9 · 25 · 35 · 40 |
| Diện tích một bộ (mm²) | 201,517.71 | 420,050.4 | 745,360.29 | 1,350,210.06 | 201.500 · 420.100 · 745.400 · 1.350.000 |
| Bộ chiếm % tấm vải | 2.24 | 4.67 | 8.28 | 15 | 2–15% (trung vị ~4,7%) |
| Cận trên n theo diện tích | 6 | 21 | 36 | 44 | 6 · 21 · 36 · 44 |
| Cận trên n (cộng nửa khe trên chu vi) | 6 | 21 | 35 | 43 | — |
| n ở mức sử dụng 85% | 5 | 18 | 31 | 37 | 5 · 18 · 31 · 37 |
| Số mảnh trên tấm (ở 85%) | 152 | 411 | 703 | 1,224 | 152 · 411 · 703 · 1.224 |
| Số đỉnh trung bình / mảnh | 17.63 | 40.76 | 51.4 | 73.29 | 17,6 · 40,8 · 51,4 · 73,3 |
| Số đỉnh lớn nhất / mảnh | 52 | 89 | 96 | 96 | ≤ 96 |
| Tỉ lệ lấp HCN bao xoay tối ưu (%) | 61.62 | 72.04 | 75.93 | 84.47 | 62 · 72 · 76 · 84 |
| Tỉ lệ lấp bao lồi (%) | 76.39 | 88.9 | 91.13 | 93.71 | 76 · 89 · 91 · 94 |
| Chi phí khe 1 mm (%) | 1.04 | 1.54 | 2.07 | 2.87 | 1,0 · 1,5 · 2,1 · 2,9 |
| Bề rộng hẹp nhất của mảnh (mm) | 3.89 | 13.34 | 18.78 | 63.28 | 3,9 · 13,3 · 18,8 · 63 |
| Rút gọn bao trùm ≤18 đỉnh: tăng diện tích (%) | 0.14 | 0.36 | 0.47 | 0.74 | ~0,8% (simplify + phồng) |
| Rút gọn bao trùm ≤14 đỉnh: tăng diện tích (%) | 0.33 | 0.74 | 0.97 | 1.48 | ~1,7% |

- Hình mảnh khác nhau: **11593** / 11593 (so khớp chính xác 0,01 mm); **11056** sau khi chuẩn hoá tịnh tiến + làm tròn 0,5 mm (báo cáo: 11.279 / 11.593).
- Tổng mảnh trên tấm nếu đạt 85%: trung vị 411 → bài con 10–250 mảnh cho mỗi khối là hợp lý.

Ghi chú: "cận trên" = floor(L·W / A_bộ). Phiên bản "cộng nửa khe" dùng A + ½·chu vi·g, chặt hơn và được solver dùng làm n_max.