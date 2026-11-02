# 04 · Màn hình

## Khung chung (Shell)
```
┌──────────┬──────────────────────────────────────────────┬───────────────┐
│ Sidebar  │ Top bar: breadcrumb · chấm trạng thái job ·  │               │
│ (kính,   │ ô tìm/⌘K · theme · ngôn ngữ · Claude ✓        │  Inspector    │
│ thu gọn  ├──────────────────────────────────────────────┤  (kính, đóng  │
│ được)    │                                              │  mở được,     │
│ Thư viện │              Vùng làm việc                   │  chi tiết mục │
│ Tạo mới  │                                              │  đang chọn)   │
│ Hàng đợi │                                              │               │
│ Studio   │                                              │               │
│ Hook Lab │                                              │               │
│ Báo cáo  │                                              │               │
│ Cài đặt  │                                              │               │
│ ── quota │                                              │               │
└──────────┴──────────────────────────────────────────────┴───────────────┘
```
- Sidebar dưới cùng: thanh **quota** theo phim (Gold Digger 4/4 ✓, Jared 2/6…), lấy từ Settings › Chỉ tiêu.
- Top bar: breadcrumb `Gold Digger › Batch 03 › GD_V9`, chấm trạng thái job đang chạy (click mở Hàng đợi), nút theme (sáng/tối/hệ thống), chọn ngôn ngữ VI/KO/EN, badge Claude (đã đăng nhập / cần đăng nhập).
- Phím: `⌘K` palette, `⌘1..7` chuyển màn, `?` bảng phím tắt, `⌘Z/⇧⌘Z` undo/redo, `[`/`]` đóng mở sidebar/inspector.

## S1 · Thư viện series (#/library)
- **Bảng phim** (hướng Sổ dựng, chốt ở F04 thay cho lưới thẻ): poster nhỏ + tên + "GD · Original · 35 tập", thanh "đã phân tích x/y", thời lượng, số tập cảnh báo, creative / chỉ tiêu, ngày cập nhật (ẩn khi vùng làm việc hẹp). Chỉ tiêu chưa có folder là một hàng "Chưa chọn folder video" + nút "Quét folder". Folder mất (ổ rời) vẫn hiện, có cảnh báo.
- Thanh công cụ (mẫu shadcn Data Table Toolbar): tìm, lọc nhiều lựa chọn có số đếm (Loại: original/supplied; Trạng thái: thiếu chỉ tiêu / cần chú ý / chưa quét), Xóa lọc + "x / y". Sắp xếp bằng bấm tiêu đề cột (tăng → giảm → bỏ). Hạn chót (deadline) chưa có dữ liệu.
- Nút chính "Thêm series" → mở Wizard bước 1.
- Chọn hàng → Inspector: đường dẫn, mã + loại, thước thời lượng tập (rê chuột lên một tập → hover card: thumbnail, file, thời lượng, fps, SRT), "Cần chú ý" (fps lệch liền nhau gộp một dòng), batch đã làm, nút "Tạo output" + "Quét lại".
- Nền: poster phim đang hover (hoặc đang chọn) làm mờ 60px, lộ qua lớp kính.
- Trống: minh họa line-art + "Thêm series đầu tiên".

## S2 · Wizard tạo output (#/wizard), 4 bước, thanh bước ở trên, lưu nháp tự động
**Bước 1 · Nguồn**: nút chọn folder video (hộp thoại macOS) → bảng tập (label, file, thời lượng, fps, SRT ghép được), ô vàng nếu tên lệch / fps khác / thiếu SRT, sửa map ngay trong bảng (dropdown file). Nút chọn folder SRT (đặt sau folder video). Đánh dấu tập nhánh phụ (bad ending) để loại. Tên phim + mã (GD) + loại original/supplied.
**Bước 2 · Chọn tập**: dải thumbnail tất cả tập. **RangeDual "Body"** (mặc định nửa đầu) và **RangeDual "Hook trả phí"** (mặc định trống, user kéo). Hiện tổng thời lượng thô của khoảng body. Cảnh báo nếu khoảng hook chồng khoảng body.
**Bước 3 · Yêu cầu**: số video (stepper) → **Donut A:B:C** tự chia, kéo để chỉnh; body min/max (ô mm:ss + slider, tự do); độ dài hook AI (giây); toggle "Time" (overlay timer); sub: ký tự/dòng, 1 dòng hay 2 dòng (xem trước câu mẫu wrap ngay); mức gợi cảm tối đa cho hook C (romance/hot/very hot, có ghi chú feedback lead); ô ghi chú tự do cho Claude.
**Bước 4 · Xem lại**: tóm tắt; số tập đọc SRT / số tập xem ảnh; ước tính thời gian (đo + Whisper + Claude) và mức dùng quota (thấp/vừa/cao); danh sách cảnh báo (body có thể không đủ min, fps lệch → nhắc Interpret Footage, thiếu SRT → sẽ chạy Whisper); nút "Phân tích & tạo output".

## S3 · Hàng đợi (#/queue)
- Danh sách job (mới nhất trên). Mỗi job: tên phim, batch, trạng thái, thời gian.
- Chi tiết job: bảng tập, mỗi tập 4 chấm tiến độ **Đo → Frame → Thoại → Claude**, có % và thời gian. Thanh tổng có dải sáng chạy.
- Log dạng terminal thu gọn (stream từ SSE, lọc theo tập).
- Nút: tạm dừng, hủy, chạy lại tập lỗi. Ước tính "còn ~4 phút".
- Xong → toast + thông báo hệ thống macOS → nút "Mở Studio".

## S4 · Studio kết quả (#/studio/:jobId), màn demo chính
- Trái: danh sách timeline: **B1** (và **B2** khi từ 5 video) (body chung) rồi các creative (badge A/B/C, scenario, độ dài). Chọn để mở.
- Giữa trên: **Player** (nền đặc) phát preview 540p có sub; thanh điều khiển nổi (kính) có play, J/K/L, nhảy tới điểm cắt trước/sau, tốc độ.
- Giữa dưới: **Timeline** nền đặc: track Hook (A/B màu, C sọc chéo "AI hook 10s"), track Body tô màu theo tập (E3 / E4…), track Sub (khối câu, câu bị cắt ngang gạch đỏ), track Sóng âm. Thước timecode mono. Rê chuột → thumbnail + câu thoại. Kéo mép đoạn để chỉnh, **bám điểm đổi shot gần nhất** (hiện vạch hút). Zoom bằng pinch / ⌘+.
- **So sánh B1 | B2** cạnh nhau (toggle).
- Inspector: đoạn đang chọn (src IN/OUT, tập, lý do chọn, frame IN và OUT), cảnh báo QA, ghi chú Claude (assumptions, edgeTrims).
- Thanh trên: undo/redo, "Build lại", "Render preview", "Xuất ra EDL_Cuts", chọn sub 1/2 dòng (xem lại ngay).
- Timeline vẽ dần khi load; đổi creative có chuyển cảnh mượt.

## S5 · Hook Lab (#/hooks)
- Bảng Kanban 3 cột: Ý tưởng → Đang gen → Xong. Thẻ kính: tiêu đề, loại A/B/C, tag mức độ, creative gắn với, ảnh ref thu nhỏ.
- Mở thẻ: ý tưởng, start frame, nhịp theo giây, overlay, prompt (nút copy), negative, ảnh tham chiếu (nhân vật + bối cảnh, nút xuất PNG full-res), liên kết cliffhanger. Loại A/B: đoạn nguồn + nút xem trong player.
- Lọc theo phim, loại, mức độ. Đánh dấu "đã dùng".

## S6 · Báo cáo & Export (#/reports)
- Tab **Creative**: bảng như sheet lead: Phim, Output, Loại, Scenario, Body, Tập body, Hook ep, Body length, EDL length, Cliffhanger, Batch, Ngày. Nút "Copy cột Scenario", "Xuất CSV", lọc theo phim/tuần.
- Tab **Đặt tên export**: chọn folder Output → bảng xem trước tên mới (ID tự tăng từ nextExportId, thời lượng ffprobe, editor, ngày) → xác nhận đổi. Lịch sử đổi tên.
- Tab **Quét ngược**: chọn video export → tool so frame với tập gốc → bảng scenario thực tế (hook AI / payoff / tập dùng / end card).
- Tab **Thống kê**: biểu đồ cột A/B/C theo phim, số video theo tuần, tiến độ chỉ tiêu.

## S7 · Cài đặt (#/settings)
- Hồ sơ: tên editor (dùng trong tên file), chỉ tiêu theo phim.
- Xuất (F03b): thư mục xuất (mặc định `~/Downloads/claude_output`, nút Đổi thư mục + Mở trong Finder, cảnh báo vàng khi đường dẫn có ký tự ngoài ASCII), định dạng XML / EDL / SRT (mặc định XML + SRT, luôn giữ ít nhất XML hoặc EDL).
- Giao diện: theme, ngôn ngữ, chế độ hiển thị (Glass/Clean/Solid), thanh trượt độ trong suốt, giảm độ trong suốt, mật độ, giảm chuyển động.
- Công cụ: trạng thái ffmpeg / whisper-cli + model / claude CLI (đăng nhập?) với nút kiểm tra lại và hướng dẫn cài; timeout Claude; model Whisper.
- Dữ liệu: danh sách phim đã biết, xóa cache phân tích của một phim (chỉ trong `.dramacut/`, có xác nhận).

## Thành phần toàn cục
Command palette (⌘K: "tạo output Jared", "mở batch 03", "đổi tối", "copy scenario"), toast góc phải dưới, thông báo macOS khi job xong, bảng phím tắt (`?`), skeleton khi tải, empty state có hướng dẫn, autosave nháp wizard.
