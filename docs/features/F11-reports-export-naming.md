# F11 · Báo cáo, đặt tên export, quét ngược, thống kê, quota

## Làm
- Tab **Creative**: tổng hợp mọi batch của mọi phim (đọc Report.csv/plan), cột như sheet lead, lọc phim/tuần, "Copy cột Scenario", "Xuất CSV".
- Tab **Đặt tên export**: chọn folder Output → `services/export-rename.js` (ffprobe thời lượng, làm tròn giây, sort tự nhiên theo số Output, ID từ `nextExportId`, editor, ngày ddmmyy) → bảng xem trước → xác nhận → `rename` không ghi đè → lưu lịch sử + tăng `nextExportId`.
- Tab **Quét ngược**: `services/match-outputs.js` port từ `engine-reference/match_outputs.py` (frame 18x32 gray 4fps, crop 10–70% chiều cao để bỏ sub, tương quan chuẩn hóa ≥0.8, gộp đoạn, đoạn đầu không khớp = hook AI, cuối = end card, đoạn khớp tập nằm ngoài body = payoff) → bảng scenario.
- Tab **Thống kê**: biểu đồ (SVG) A/B/C theo phim, số video theo tuần, tiến độ chỉ tiêu. Thanh **quota** ở sidebar dùng chung dữ liệu.

## Nghiệm thu
- [ ] Test rename trên thư mục giả (không ghi đè, đúng thứ tự Output_6 vs Output1).
- [ ] Quét ngược 6 video Gold Digger đã export cho ra đúng bảng trong story bible (fixture).
