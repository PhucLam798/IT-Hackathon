# Thực nghiệm bổ sung ngày 19/12/2026

Bản chính giữ nguyên results/phase4/final_params.json. Số liệu chính thức vẫn là 18.177 bộ trên 1.000 mẫu. Các tệp trong thư mục này chỉ dùng cho nghiên cứu trên tập con.

## Chọn đúng tệp

- Dữ liệu đã kiểm toán nằm ở collect_60_checked.json, collect_120.json và collect_marks_checked.csv. Dòng cũ disks3.json, K4, 60 giây trong collect_60.json không đạt đối chiếu WA. Không dùng dòng đó để huấn luyện. Nhật ký gốc bất biến, kể cả cờ valid ban đầu. Xem collect_quarantine.json và collect_recheck_solution.json.
- 352 lượt cũ không có chuỗi nghiệm. Cột status trong collect_marks_checked.csv phân biệt kết quả cuối lưu trước đây, mốc quan sát và mốc thiếu. Ở mỗi mốc, lấy lần cải thiện hợp lệ gần nhất đã xảy ra. T95 là thời điểm đầu tiên đạt ít nhất 95% số bộ cuối. Dữ liệu mới ghi chỉ số nghiệm và khe kiểm tra, không lưu mọi tọa độ. Trường hợp kiểm chứng K4 có lưu tọa độ riêng.
- T1 và T2 sau kiểm toán dùng train_t1_checked.json, train_t2_checked.json. Đọc train_paired_summary_checked.json cho phép thử T2, train_t3_checked.json cho T3 tắt. Tệp không hậu tố lưu trạng thái đóng băng ban đầu. T1 dùng rừng hồi quy nhiều đầu ra, phân nhánh theo mức tăng WA so với lựa chọn tối ưu. Thứ tự chọn là WA rồi mới đến thời gian. T2 chỉ đổi prior thao tác tinh chỉnh. Không dùng kiểm định để huấn luyện.
- benchmark_plan.json ghi lịch duy nhất có test. benchmark_summary.csv, benchmark_pairs.csv và Hình 17–19 mô tả A, B, C và đối chứng D. C dùng mô hình khóa trước khi phát hiện dòng lỗi. D tắt dự phòng, vẫn đo các khoảng cách. Dùng nhóm matched1 và matched2 để so trên 40 mẫu chung. Thắng/hòa/thua tính theo WA. fasterTies đếm riêng các lượt hòa có thời gian ngắn hơn.
- benchmark_checked_metrics.csv và benchmark_checked_summary.json mô tả C′ và D′ sau kiểm toán. Nhãn C, D trong các tệp có hậu tố checked là C′, D′. Tập gốc chỉ chạy lại C′. OOD kiểm định chạy C′ và D′. Không có phép đo C′ trên OOD-test. Không gộp hai đợt đo. Bản C′ vẫn đổi dấu chênh lệch WA so với B trên 40 mẫu chung.
- Đơn vị gốc là mm², giây và tỷ lệ trong [0,1]. Chi phí suy luận và chọn/cập nhật LinUCB đo bằng ms, không gồm tạo ngữ cảnh. B đo suy luận bằng một lần phát lại. Runtime gồm giải và tuần tự hóa, chưa gồm đọc đề hay checker. Thời gian mốc tính từ đầu solve. C tính thêm thời gian triển khai bộ chọn vào runtime. P10 dùng nội suy tuyến tính. fallback tính số file thực sự thay đổi cấu hình hoặc cách chia thời gian. flagged gồm cả cảnh báo khi T1 vốn đã chọn mặc định.
- Trên 6 mẫu mới, đã kiểm tra tĩnh trước, kiểm tra nghiệm mặc định bằng A ở bước 5. Xem benchmark_test_check.json. Các nguồn ngoài chỉ dùng nghiên cứu, chưa xác nhận quy định cuộc thi. Xem data/ood_ext/STATS.md và manifest.json.

## Kiểm tra ngoại tuyến

Từ gốc repo chạy `python3 phase5_extension/audit.py`. Kiểm tra này tính lại diện tích và đối chiếu các chỉ số trong log, không tái tạo nghiệm từ tọa độ. Để tạo bản hồ sơ khác dùng `python3 phase5_extension/report.py /tmp/ban_doi_chieu.docx`. Lệnh vẽ là `cd visualize_results && source .venv/bin/activate && python plot_all.py 5`.

Mã đo dùng Node 24, Pool 11 worker, mỗi worker một luồng giải. Các lệnh và thời điểm trong results/PROGRESS_ext.md. Thời hạn trong base.mjs áp dụng cho đợt đo này. Các tệp đầu ra dùng chế độ tạo mới. Không chạy lại lịch test trên dữ liệu đã mở.
