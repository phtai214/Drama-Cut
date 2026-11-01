# F12 · Hoàn thiện: Command palette, phím tắt, thông báo, Liquid Glass nâng cao, a11y, đóng gói

## Làm
- **Command palette ⌘K** (kính): tìm lệnh + phim + batch + creative; lệnh: tạo output cho phim X, mở batch, đổi theme/ngôn ngữ/display, copy scenario, render preview.
- **Phím tắt** toàn app + bảng `?`. Toast thống nhất. **Thông báo macOS** khi job xong (`osascript display notification`).
- Liquid Glass nâng cao: dải sáng theo con trỏ, viền sáng, phồng lò xo, khúc xạ SVG cho logo/nút chính (fallback), nền poster mờ theo phim, mesh động.
- Rà toàn app: skeleton mọi chỗ tải, empty state mọi danh sách, lỗi có hướng dẫn, mật độ compact.
- Hiệu năng: không quá 2 lớp kính chồng, tắt hiệu ứng nặng khi cửa sổ không focus, đo FPS timeline.
- A11y: focus ring, thứ tự tab, aria cho component, tương phản ≥4.5:1 ở mọi theme/độ trong suốt.
- Đóng gói: `README.md` (cài brew/npm/claude, tải model Whisper, chạy), `DramaCut.command` double-click để mở (khởi động server + mở trình duyệt), script kiểm tra cài đặt lần đầu.

## Nghiệm thu
- [ ] Playwright full suite qua mọi màn × theme × ngôn ngữ × display mode.
- [ ] Người mới làm theo README chạy được trong 15 phút.
- [ ] Demo trọn luồng: Thêm Gold Digger → wizard → phân tích → Studio → xuất → báo cáo → đặt tên export.
