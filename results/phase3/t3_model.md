# T3 — Mô hình dừng sớm P(đạt n+1)

Dữ liệu: 95 điểm quyết định (train 72 · validation 23, chia theo file). Dương: 2.

- AUC train NaN · AUC validation **0.667**
- Ngưỡng chọn: dừng khi P < **0** (ràng buộc dừng nhầm ≤ 1.0%)

| Chính sách (validation) | Số lượt dừng sớm | Dừng nhầm | Tỉ lệ dừng nhầm | Thời gian tiết kiệm |
|---|---|---|---|---|
| GBDT, P < 0 | 0 | 0 | 0.0% | 0.0% |
| Quy tắc utilNext > 0.75 | 14 | 1 | 6.3% | 17.0% |
| Quy tắc utilNext > 0.8 | 10 | 1 | 6.3% | 12.1% |
| Quy tắc utilNext > 0.85 | 2 | 0 | 0.0% | 1.5% |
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