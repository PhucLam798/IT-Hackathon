# Phase 1 — Kiểm thử checker & I/O

15/15 đạt

- ✅ nghiệm hợp lệ, khe đúng 1,0001 mm — minGap = 1.000100
- ✅ khe 0,9999 mm bị bắt
- ✅ khe đúng 1 mm − 1e-7 được chấp nhận theo ε = 1e-6 — hợp lệ nhưng nằm trong vùng an toàn cảnh báo (< 1,0001)
- ✅ mảnh nằm trọn trong chỗ lõm chữ U, cách 1,5 mm — minGap = 1.5000
- ✅ mảnh lồng hoàn toàn trong mảnh khác (không cạnh nào gần) bị bắt
- ✅ thiếu mảnh → bộ không đủ
- ✅ ra ngoài khổ vải
- ✅ xoay 90° quanh gốc: Q = T + R(θ)·P
- ✅ vertices in ra lệch với rotation/x/y bị bắt
- ✅ id lạ
- ✅ xuất 9 chữ số thập phân và đọc lại vẫn hợp lệ — n = 25, lệch đỉnh tối đa 2.33e-9 mm
- ✅ đổi set_id (không ràng buộc vị trí) vẫn hợp lệ
- ✅ làm hỏng 1 mảnh → chỉ các bộ liên quan bị loại — nValid 25 → 24
- ✅ polysTooClose ≡ (polyDistance < g) trên 20.000 cặp ngẫu nhiên — 0 lệch, 10947 cặp quá gần
- ✅ đa giác dạng mảng ↔ phẳng
