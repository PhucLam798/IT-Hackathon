# T1 theo từng mẫu — danh mục 4 cấu hình × 88 file train × 60 s

| Cấu hình | Σ n | Số file thắng (kể cả hoà) |
|---|---|---|
| T1-chung | 1,508 | 69 |
| K2-nhieu-thoi-gian | 1,518 | 79 |
| K4-nhieu-thoi-gian | 1,508 | 71 |
| da-giac-goc | 1,506 | 68 |

- Luôn dùng cấu hình tốt nhất chung (K2-nhieu-thoi-gian): Σ n = 1518
- Chọn theo kNN (k = 7, leave-one-out): Σ n = 1515 (-3)
- Oracle (biết trước cấu hình tốt nhất từng file): Σ n = 1527

## Thao tác refine v2 (968 lượt)

| Thao tác | Số lượt | Thành công |
|---|---|---|
| shrink | 352 | 195 |
| tail | 352 | 0 |
| dr-tail | 176 | 0 |
| win | 88 | 0 |
| dr-win | 0 | 0 |