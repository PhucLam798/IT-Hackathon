# E4 — Thời gian đến nghiệm cuối & dừng sớm (8 file validation, ngân sách 30 s)

| Cấu hình | Σ n | Trung vị t nghiệm cuối | P90 t nghiệm cuối | Trung vị t dừng | P90 t dừng | Lý do dừng |
|---|---|---|---|---|---|---|
| Chạy hết giờ | 109 | 16.82 | 16.95 | 27.6 | 27.61 | time:8 |
| Quy tắc dừng | 107 | 8.79 | 11.29 | 15.08 | 18.78 | stall:8 |

- Quy tắc: n = n_max · tỉ lệ sử dụng cần cho n+1 > 0.85 · không cải thiện sau 6.0 s · thư viện khối dừng khi ước lượng không tăng sau 4.5 s.
- Dừng nhầm (quy tắc cho n nhỏ hơn chạy hết giờ): **2/8** lượt, mất tổng 2 bộ.
- Thời gian dừng trung vị giảm 45.4% → lợi thế ở luật phân định khi bằng n.

Ghi chú: "t nghiệm cuối" là lúc tìm thấy nghiệm tốt nhất; với luật thi, chỉ thời điểm chương trình kết thúc mới được tính.