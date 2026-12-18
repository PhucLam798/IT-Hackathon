# E4 — Thời gian đến nghiệm cuối & dừng sớm (8 file validation, ngân sách 30 s)

| Cấu hình | Σ n | Trung vị t nghiệm cuối | P90 t nghiệm cuối | Trung vị t dừng | P90 t dừng | Lý do dừng |
|---|---|---|---|---|---|---|
| Chạy hết giờ | 109 | 16.83 | 19.59 | 27.6 | 27.61 | time:8 |
| Quy tắc dừng | 107 | 7.91 | 11.18 | 13.92 | 17.18 | stall:8 |

- Quy tắc: n = n_max · tỉ lệ sử dụng cần cho n+1 > 0.85 · không cải thiện sau 6.0 s · thư viện khối dừng khi ước lượng không tăng sau 4.5 s.
- Dừng nhầm (quy tắc cho n nhỏ hơn chạy hết giờ): **2/8** lượt, mất tổng 2 bộ.
- Thời gian dừng trung vị giảm 49.6% → lợi thế ở luật phân định khi bằng n.

Ghi chú: "t nghiệm cuối" là lúc tìm thấy nghiệm tốt nhất; với luật thi, chỉ thời điểm chương trình kết thúc mới được tính.