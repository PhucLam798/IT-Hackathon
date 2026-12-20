# Bộ dữ liệu mở rộng

36 mẫu mới. Tập huấn luyện gồm 25 mẫu, kiểm định gồm 5 mẫu mới và 24 mẫu cũ, kiểm tra gồm 6 mẫu nghiên cứu. Tệp manifest.json lưu cả 60 dòng. Mẫu đánh dấu old nằm ở data/ood/. Hệ số tỷ lệ của mẫu cũ là 1 so với tệp đã lưu ở phase 3.

| Họ | Tập | Mẫu | Tối đa loại | Tối đa mảnh | Đỉnh đa giác tối đa |
|---|---|---:|---:|---:|---:|
| LT | validation | 5 | 11 | 16 | 8 |
| albano | test | 1 | 8 | 24 | 14 |
| convex | train | 5 | 11 | 16 | 14 |
| dagli | test | 1 | 10 | 30 | 10 |
| disks | train | 5 | 11 | 16 | 0 |
| gardeyn | test | 1 | 10 | 20 | 176 |
| multiscale | train | 5 | 11 | 16 | 14 |
| radial | train | 5 | 11 | 16 | 256 |
| shirts | test | 1 | 8 | 34 | 10 |
| terashima1 | test | 1 | 30 | 30 | 7 |
| terashima2 | test | 1 | 17 | 17 | 6 |
| thirty | train | 5 | 30 | 40 | 14 |

Hình tròn dùng radius. Giá trị 0 ở cột đỉnh nghĩa là mẫu chỉ chứa hình tròn. Checker dùng đa giác ngoại tiếp 64 cạnh.

## Nguồn nghiên cứu

Chưa xác nhận quy định cuộc thi. Không gộp vào dữ liệu Ban Tổ chức. Xoay tự do, không lật. Chuẩn hóa theo hệ số đồng đều cho mỗi mẫu, tịnh tiến từng mảnh về góc hộp bao. Lưu số lượng từng loại trước và sau khi điều chỉnh trong external.json. Giấy phép cấp kho được đối chiếu với thông tin từng bộ.

- [terashima1](https://raw.githubusercontent.com/ESICUP/datasets/main/2d_irregular/terashima1/OpTA001.txt) · CC0-1.0 · ×0.4654746681256314 · 30 → 30 mảnh.
- [terashima2](https://raw.githubusercontent.com/ESICUP/datasets/main/2d_irregular/terashima2/OpTS001C5.txt) · CC0-1.0 · ×0.570087712549569 · 17 → 17 mảnh.
- [gardeyn](https://raw.githubusercontent.com/ESICUP/datasets/main/2d_irregular/gardeyn/gardeyn1_c.json) · CC0-1.0 · ×0.07459841620514278 · 50 → 20 mảnh.
- [albano](https://raw.githubusercontent.com/ESICUP/datasets/main/2d_irregular/albano/albano.xml) · CC0-1.0 · ×0.12344190586022226 · 24 → 24 mảnh.
- [dagli](https://raw.githubusercontent.com/ESICUP/datasets/main/2d_irregular/dagli/dagli.xml) · CC0-1.0 · ×14.635686809650567 · 30 → 30 mảnh.
- [shirts](https://raw.githubusercontent.com/Oscar-Oliveira/OR-Datasets/master/Cutting-and-Packing/2D-Irregular/Datasets/SHIRTS/json/shirts.json) · MIT · ×28.775431842233164 · 99 → 34 mảnh.

[ESICUP](https://github.com/ESICUP/datasets) · [OR-Datasets](https://github.com/Oscar-Oliveira/OR-Datasets) · [Giấy phép MIT](LICENSE-OR.txt). Mã SHA-256 trong manifest áp dụng cho tệp tải về trước chuẩn hóa.
