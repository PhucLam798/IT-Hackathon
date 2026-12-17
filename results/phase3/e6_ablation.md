# E6 — Ablation AI + OOD (8 file validation + 8 file OOD, 25 s)

| Tập | Cấu hình | Σ n | Σ WA (m²) | Trung vị t (s) | P90 t (s) | Không hợp lệ | Quá giờ | Lỗi chạy |
|---|---|---|---|---|---|---|---|---|
| validation | Quy tắc | 111 | 19.153 | 23 | 23 | 0 | 0 | 0 |
| validation | +T1 | 112 | 18.632 | 23 | 23 | 0 | 0 | 0 |
| validation | +T1+T2 | 112 | 18.632 | 23 | 23 | 0 | 0 | 0 |
| OOD | Quy tắc | 81 | 26.591 | 23.01 | 23.02 | 0 | 0 | 0 |
| OOD | +T1 | 82 | 26.199 | 23 | 23.01 | 0 | 0 | 0 |
| OOD | +T1+T2 | 83 | 24.938 | 23 | 23 | 0 | 0 | 0 |

- +T1 so với Quy tắc: Δ Σn = +2, thời gian trung vị 23.0 → 23.0 s, lỗi/quá giờ 0 → **GIỮ**
- +T1+T2 so với +T1: Δ Σn = +1, thời gian trung vị 23.0 → 23.0 s, lỗi/quá giờ 0 → **GIỮ**
- T3 bị bỏ qua: mô hình suy biến (0/86 nhãn dương) — xem results/phase3/t3_model.md.

Lưu ý nhiễu: solver cắt lát theo đồng hồ thật nên hai lần chạy cùng seed có thể lệch vài bộ; nên dùng nhiều file/seed trước khi kết luận.

Tiêu chí: tổng WA không tệ hơn; nếu bằng n thì thời gian trung vị phải giảm ≥ 20%; 0 lỗi khe, 0 lần quá giờ.