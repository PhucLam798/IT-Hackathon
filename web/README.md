# Web — Nesting Lab

`nesting_lab.html` là một file độc lập, mở trực tiếp bằng trình duyệt. File được sinh từ `template.html` cùng `core/*.js` bằng lệnh `node web/build.mjs`; nhớ chạy lại lệnh này sau mỗi lần sửa `core/`.

- Chạy được ba thuật toán (Baseline BBox, GLS toàn tấm, BKR ★). Khi chọn nhiều luồng, các khối chạy song song trên Web Worker.
- Xem từng bước của pipeline, thư viện khối được nén dần, chuỗi knapsack và biểu đồ n theo thời gian.
- Checker vector độc lập: tô đỏ các mảnh vi phạm khe và báo khe nhỏ nhất. Nút "Kiểm tra file nghiệm" dùng để kiểm nghiệm do chương trình khác sinh ra.
- "So sánh 3 thuật toán" xếp hạng theo luật thi: WA trước, bằng thì so thời gian.
- "Chạy hàng loạt" chạy trên các file đang lọc trong danh sách và xuất được CSV.
- Mở thư mục `train/` để duyệt cả 1.000 đề. Đề mẫu (train và OOD) đã được nhúng sẵn.
