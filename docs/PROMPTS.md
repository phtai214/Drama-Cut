# Prompt dán vào Claude Code (tab Code trong app Claude)

## Chuẩn bị mỗi lần làm
1. Mở app Claude → tab **Code**.
2. Thanh bên trái → **New session** (dấu +) → môi trường **Local** → **Open folder…** → chọn `Desktop/dramacut-studio`.
3. Ngay dưới khung nhập có ô **chế độ** (permission mode). Mình dùng 2 chế độ:
   - **Plan**: Claude chỉ đọc và lập kế hoạch, **không sửa file**. Dùng khi lên kế hoạch.
   - **Accept edits**: Claude được sửa file trong repo (lệnh Terminal vẫn hỏi anh trước). Dùng khi code, test, sửa.
4. **Mỗi feature = 1 phiên mới.** Xong F01 thì bấm New session cho F02. Tiến độ nằm trong repo + `docs/STATUS.md`, không mất.
5. Claude hỏi xin chạy lệnh (npm, git, ffmpeg…) → đọc qua, bấm **Allow**. Thấy lệnh xóa thư mục ngoài repo, đẩy lên mạng (git push) → bấm **Deny** và hỏi lại mình.

Ký hiệu: 🅿 = chuyển sang chế độ **Plan** trước khi dán, ✎ = chuyển sang **Accept edits** trước khi dán.

---

## 0. Phiên đầu tiên (một lần) · 🅿
```
Đọc CLAUDE.md, docs/SETUP-GUIDE.md và toàn bộ docs/ (00 → 04, features/, STATUS.md). Chưa code gì.
Kiểm tra môi trường bằng lệnh: node -v, ffmpeg -version, whisper-cli --help, claude --version, git --version, codegraph status.
Cho tôi biết: skill frontend-design và drama-ua-cut đã nạp chưa; các skill của agent-skills (planning, incremental implementation, testing, code review, code simplification, git workflow, debugging) có dùng được không; tool MCP codegraph có dùng được không.
Tóm tắt: mục tiêu tool, kiến trúc, thứ tự 12 feature, điểm còn mơ hồ hoặc rủi ro, câu hỏi cần tôi trả lời trước F01.
```
Trả lời các câu hỏi của Claude. Nếu nó báo thiếu công cụ nào, chép nguyên câu báo gửi mình.

---

## 1. Mỗi feature (F02 → F12), đổi `F0X` thành số feature

### Bước 1 · Lập kế hoạch · phiên mới · 🅿
```
Làm F0X theo docs/features/F0X-*.md.
Đọc CLAUDE.md, phần liên quan trong docs/00–04 và docs/STATUS.md. Dùng codegraph để xem code đã có (không đọc cả thư mục).
Dùng skill lập kế hoạch của agent-skills nếu có. Viết kế hoạch: nhánh git feat/F0X, file tạo/sửa theo cây thư mục docs/01, API, state, component, edge case, cách test, rủi ro.
Chưa sửa file nào. Dừng chờ tôi duyệt.
```
Duyệt theo checklist trong `docs/SETUP-GUIDE.md` (Phần D). Chưa ổn thì nhắn: "Sửa kế hoạch: …".

### Bước 2 · Code · ✎
```
Kế hoạch đã duyệt. Tạo nhánh feat/F0X rồi làm đúng kế hoạch, từng bước nhỏ, mỗi bước có test và chạy test ngay.
Không làm lấn sang feature sau, không thêm thư viện ngoài stack. Xong báo tôi danh sách bước đã làm.
```

### Bước 3 · Test · ✎
```
Chạy toàn bộ unit test và e2e.
Với UI: Playwright chụp màn hình 1280/1440/1920 × light/dark × vi/ko/en (× glass/solid). Tự xem ảnh, đối chiếu docs/03 và checklist chống AI slop, sửa lỗi trình bày. Báo tôi kết quả và ảnh nào cần tôi xem.
```

### Bước 4 · Anh tự xem app
```
Chạy app ở chế độ dev (npm run dev) và mở cho tôi xem trong khung Preview / trình duyệt.
Nói tôi cần bấm thử những gì để kiểm tra F0X.
```
Bấm thử theo hướng dẫn. Thấy lỗi thì dùng prompt mục 4. Muốn tự mở: trình duyệt → http://localhost:5173.

### Bước 5 · Rà soát và làm gọn · ✎
```
Rà soát code F0X (dùng skill code review + code simplification của agent-skills nếu có): chất lượng, bảo mật (path traversal, lệnh shell), hiệu năng, code thừa. Làm gọn mà không đổi hành vi, chạy lại test. Báo tôi danh sách đã sửa.
```

### Bước 6 · Đóng feature · ✎
```
Cập nhật docs/STATUS.md và CHANGELOG.md, commit, merge feat/F0X vào main (không push lên mạng).
Báo tôi: đã làm gì, cách tôi tự kiểm tra trong app, nợ còn lại, feature tiếp theo.
```
Xong → **New session** cho feature kế.

---

## 2. Riêng F01 (feature đầu, có bước chọn giao diện)

### Bước 0 · Chọn hướng thể hiện · phiên mới · ✎
```
Làm F01 theo docs/features/F01-*.md. Trước tiên làm Bước 0 (chọn giao diện): git init nếu chưa có, tạo nhánh feat/F01.
Dùng skill frontend-design + docs/03, dựng 2–3 phương án cho màn Thư viện (dữ liệu thật Gold Digger trong fixtures), cùng màu trắng/xanh/đen + Liquid Glass, khác cách thể hiện.
Mở cho tôi xem từng phương án (Preview), chụp light + dark, giải thích khác biệt. Dừng cho tôi chọn.
```
Chọn: "Lấy phương án 2" hoặc "Lấy 1, nhưng thẻ phim như phương án 3". Claude ghi vào mục "Hướng thể hiện đã chốt" trong `docs/03`.

Sau đó làm tiếp F01 như mục 1, bắt đầu từ **Bước 1 · Lập kế hoạch** (cùng phiên, chuyển sang 🅿).

---

## 3. Làm tiếp khi phiên bị gián đoạn (mất mạng, tắt máy, làm dở bên Terminal) · 🅿
```
Đọc docs/STATUS.md, git status và git log -10. Cho tôi biết đang ở feature nào, bước nào, việc gì làm dở, và bước tiếp theo. Chưa sửa gì.
```

## 4. Khi có lỗi · 🅿 rồi ✎
```
Lỗi: <mô tả, bấm gì thì bị, chụp màn hình nếu có>.
Tìm nguyên nhân gốc (dùng skill debugging của agent-skills nếu có; codegraph lần theo luồng gọi, đọc log, viết test tái hiện). Báo nguyên nhân + cách sửa, chờ tôi duyệt.
```
Duyệt → chuyển ✎ → "Sửa theo cách đã nêu, kèm test chống tái phát."

## 5. Khi UI chưa đạt · 🅿 rồi ✎
```
Màn <tên> đang trông chung chung / giống template. Dùng frontend-design + docs/03 (Liquid Glass, một màu nhấn, lưới 8pt, dữ liệu thật, hướng đã chốt) và docs/04 mục <Sx>.
Liệt kê 5 vấn đề lớn nhất kèm ảnh chụp, đề xuất cách sửa, chờ tôi duyệt. Không đổi stack, không thêm thư viện UI.
```

## 6. Khi Claude làm lấn phạm vi
```
Dừng. Chỉ làm phạm vi F0X theo docs/features/F0X. Liệt kê phần đã làm ngoài phạm vi và hoàn tác.
```

## 7. Mẹo
- Phiên chạy lâu, Claude chậm hoặc quên → gõ `/compact`, hoặc làm theo mục 3 trong phiên mới.
- Thấy Claude mở nhiều file → nhắc: "Dùng codegraph thay vì đọc file."
- Gõ `/` để xem lệnh có sẵn. Nếu thấy `/plan`, `/build`, `/test`, `/review`, `/code-simplify` thì dùng thay câu tương ứng ở trên cũng được (vẫn chọn đúng chế độ 🅿/✎).
- Không dán file lớn vào chat, chỉ đưa đường dẫn. Ảnh chụp chỉ gửi khi cần chỉ lỗi giao diện.
- Không mở Terminal `claude` và tab Code cùng lúc trên cùng repo.
