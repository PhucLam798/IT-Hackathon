# E6 — Ablation AI + OOD (8 file validation + 8 file OOD, 25 s)

| Tập | Cấu hình | Σ n | Σ WA (m²) | Trung vị t (s) | P90 t (s) | Không hợp lệ | Quá giờ | Lỗi chạy |
|---|---|---|---|---|---|---|---|---|
| validation | Quy tắc | 109 | 19.803 | 23 | 23 | 0 | 0 | 0 |
| validation | +T1 | 114 | 17.982 | 23 | 23 | 0 | 0 | 0 |
| validation | +T1+T2 | 113 | 18.244 | 23 | 23 | 0 | 0 | 0 |
| validation | +T1+T2+T3 | 114 | 17.802 | 23 | 23 | 0 | 0 | 0 |
| OOD | Quy tắc | 83 | 25.674 | 23 | 23.01 | 0 | 0 | 0 |
| OOD | +T1 | 83 | 25.674 | 23 | 23 | 0 | 0 | 0 |
| OOD | +T1+T2 | 81 | 26.591 | 23 | 23 | 0 | 0 | 0 |
| OOD | +T1+T2+T3 | 82 | 26.199 | 23 | 23.01 | 0 | 0 | 0 |

- +T1 so với Quy tắc: Δ Σn = +5, thời gian trung vị 23.0 → 23.0 s, lỗi/quá giờ 0 → **GIỮ**
- +T1+T2 so với +T1: Δ Σn = -3, thời gian trung vị 23.0 → 23.0 s, lỗi/quá giờ 0 → **CHƯA ĐẠT**
- +T1+T2+T3 so với +T1+T2: Δ Σn = +2, thời gian trung vị 23.0 → 23.0 s, lỗi/quá giờ 0 → **GIỮ**

Lưu ý nhiễu: solver cắt lát theo đồng hồ thật nên hai lần chạy cùng seed có thể lệch vài bộ; nên dùng nhiều file/seed trước khi kết luận.

Tiêu chí: tổng WA không tệ hơn; nếu bằng n thì thời gian trung vị phải giảm ≥ 20%; 0 lỗi khe, 0 lần quá giờ.