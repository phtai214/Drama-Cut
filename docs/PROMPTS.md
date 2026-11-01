# Prompt dán vào Claude Code (theo thứ tự)

Mở Terminal → `cd ~/Desktop/dramacut-studio` → `claude`. Làm **từng feature một**. Xong một feature: `/clear` rồi mới sang feature kế (để context sạch, đỡ tốn token).

## 0. Lần đầu (một lần)
```
Đọc CLAUDE.md, docs/SETUP-GUIDE.md và toàn bộ docs/ (00 → 04, features/, STATUS.md). Chưa code gì.
Kiểm tra môi trường: node -v, ffmpeg -version, whisper-cli --help, claude --version, git --version, codegraph status; skill frontend-design, agent-skills, drama-ua-cut đã nạp chưa; MCP codegraph đã kết nối chưa.
Tóm tắt lại: mục tiêu tool, kiến trúc, thứ tự 12 feature, những điểm còn mơ hồ hoặc rủi ro, và câu hỏi cần tôi trả lời trước F01.
```

## 1. Mẫu cho mỗi feature (đổi F0X)
```
Làm F0X theo docs/features/F0X-*.md. Tạo nhánh feat/F0X.
/plan  → đọc CLAUDE.md, docs/00–04 phần liên quan, docs/STATUS.md; dùng codegraph để xem code đã có (không đọc cả thư mục).
        Viết kế hoạch: file tạo/sửa theo cây thư mục docs/01, API, state, component, edge case, test, rủi ro. DỪNG chờ tôi duyệt.
```
Sau khi bạn duyệt:
```
/build  → làm đúng kế hoạch đã duyệt, từng bước nhỏ, mỗi bước có test. Không làm lấn feature sau.
```
```
/test  → chạy unit test + e2e. Với UI: Playwright screenshot 1280/1440/1920 × light/dark × vi/ko/en (× glass/solid). Tự xem ảnh, đối chiếu docs/03 + checklist chống AI slop, sửa lỗi trình bày.
```
```
/review rồi /code-simplify  → rà chất lượng, bảo mật (path traversal, lệnh shell), hiệu năng; làm gọn code. Báo tôi danh sách đã sửa.
```
```
Cập nhật docs/STATUS.md + CHANGELOG.md, commit, merge feat/F0X vào main. Báo tôi: đã làm gì, cách tôi tự kiểm tra trong app, nợ còn lại.
```

## 2. Riêng F01: chọn hướng thể hiện
```
Bước 0 của F01: dùng skill frontend-design + docs/03, dựng 2–3 phương án cho màn Thư viện (dữ liệu thật Gold Digger trong fixtures), cùng màu trắng/xanh/đen + Liquid Glass, khác cách thể hiện. Chụp light + dark, đặt cạnh nhau, giải thích khác biệt. DỪNG cho tôi chọn.
```

## 3. Khi UI chưa đạt
```
Màn <tên> đang trông chung chung / giống template. Dùng frontend-design + docs/03 (Liquid Glass, một màu nhấn, lưới 8pt, dữ liệu thật, hướng đã chốt) và docs/04 mục <Sx>.
Liệt kê 5 vấn đề lớn nhất kèm ảnh chụp, đề xuất cách sửa, chờ tôi duyệt rồi sửa. Không đổi stack, không thêm thư viện UI.
```

## 4. Khi có lỗi
```
Lỗi: <mô tả + cách tái hiện>. Dùng debugging-and-error-recovery: tìm nguyên nhân gốc (codegraph để lần theo luồng gọi, đọc log, viết test tái hiện), báo nguyên nhân + cách sửa, chờ duyệt, rồi sửa kèm test chống tái phát.
```

## 5. Khi context dài / chậm
- `/compact` khi một feature quá dài; `/clear` giữa các feature.
- Nhắc: "Dùng codegraph thay vì đọc file" nếu thấy Claude mở nhiều file.
