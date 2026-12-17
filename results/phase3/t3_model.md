# T3 — Mô hình dừng sớm P(đạt n+1)

> ⚠️ **Mô hình SUY BIẾN**: mọi nhãn đều = 0. Ở ngân sách này bước refine chưa từng thêm được bộ nào, nên "mô hình" chỉ tương đương quy tắc "dừng ngay sau knapsack". Cần chạy t3_collect với ngân sách dài hơn / nhiều file hơn. E6 sẽ bỏ qua T3 cho tới khi có nhãn cả hai lớp.

Dữ liệu: 86 điểm quyết định (train 68 · validation 18, chia theo file). Dương: 0.

- AUC train NaN · AUC validation **không tính được (validation thiếu nhãn dương/âm — cần thêm dữ liệu)**
- Ngưỡng chọn: dừng khi P < **0.94** (ràng buộc dừng nhầm ≤ 1.0%)

| Chính sách (validation) | Số lượt dừng sớm | Dừng nhầm | Tỉ lệ dừng nhầm | Thời gian tiết kiệm |
|---|---|---|---|---|
| GBDT, P < 0.94 | 16 | 0 | 0.0% | 19.4% |
| Quy tắc utilNext > 0.75 | 14 | 0 | 0.0% | 17.0% |
| Quy tắc utilNext > 0.8 | 11 | 0 | 0.0% | 13.3% |
| Quy tắc utilNext > 0.85 | 1 | 0 | 0.0% | 1.2% |
| Quy tắc utilNext > 0.9 | 0 | 0 | 0.0% | 0.0% |

## Số lần đặc trưng được dùng để chia nhánh

| Đặc trưng | Số lần |
|---|---|
| nMax | 0 |
| setFrac | 0 |
| piecesPerSet | 0 |
| types | 0 |
| hullFill | 0 |
| rectFill | 0 |
| meanVerts | 0 |
| smallShare | 0 |
| tFrac | 0 |
| n | 0 |
| utilCur | 0 |
| utilNext | 0 |
| bestBlockUtil | 0 |
| gapToNext | 0 |
| refineFails | 0 |
| stallFrac | 0 |
| leftoverFrac | 0 |

Tiêu chí giữ T3 (E6): tổng WA không tệ hơn, thời gian trung vị giảm ≥ 20%, dừng nhầm ≤ 1%.