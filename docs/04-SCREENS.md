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
- Phím: `⌘K` palette (mọi màn, kể cả khi đang gõ; Studio cắt bằng `B`), `⌘1..7` chuyển màn, `?` bảng phím tắt (đọc từ sổ phím, nhóm của màn đang mở đứng đầu), `⌘Z/⇧⌘Z` undo/redo, `[`/`]` đóng mở sidebar/inspector. Tab đầu tiên: "Bỏ qua tới nội dung".

## S1 · Thư viện series (#/library)
- **Bảng phim** (hướng Sổ dựng, chốt ở F04 thay cho lưới thẻ): poster nhỏ + tên + "GD · Original · 35 tập", thanh "đã phân tích x/y", thời lượng, số tập cảnh báo, creative / chỉ tiêu, ngày cập nhật (ẩn khi vùng làm việc hẹp). Chỉ tiêu chưa có folder là một hàng "Chưa chọn folder video" + nút "Quét folder". Folder mất (ổ rời) vẫn hiện, có cảnh báo.
- Thanh công cụ (mẫu shadcn Data Table Toolbar): tìm, lọc nhiều lựa chọn có số đếm (Loại: original/supplied; Trạng thái: thiếu chỉ tiêu / cần chú ý / chưa quét), Xóa lọc + "x / y". Sắp xếp bằng bấm tiêu đề cột (tăng → giảm → bỏ). Hạn chót (deadline) chưa có dữ liệu.
- Nút chính "Thêm series" (hoặc phím N) → **hộp thoại** (không chuyển trang): Tên phim là ô gõ có gợi ý (folder phim trong `~/Downloads` kèm số tập + tên đã dùng; tìm theo chữ đầu "gd", theo từ, không dấu; ↑↓ Enter), Folder video (tự điền từ gợi ý, kèm folder SRT; hoặc Chọn folder…, hoặc để sau), Số video (4 / 6 / 10 hoặc gõ, hiện luật body ngay dưới), Mã + Loại. Nút "Thêm & quét" / "Thêm chỉ tiêu" / "Cập nhật chỉ tiêu". Xong ở lại Thư viện, chọn sẵn hàng vừa thêm.
- Mỗi hàng phim có nút "Tạo output" (hiện ở hàng đang chọn/rê chuột), double click vẫn mở. Thêm phim xong, toast có nút "Tạo output".
- Chỉ tiêu sửa tại chỗ trong Inspector; menu "…" có Mở bảng ghép tập, Quét lại, Xóa chỉ tiêu, Bỏ khỏi Thư viện. Hàng chỉ tiêu chưa có folder → "Quét folder" mở hộp thoại với tên + số sẵn, folder trùng tên chọn sẵn.
- Chọn hàng → Inspector: đường dẫn, mã + loại, thước thời lượng tập (rê chuột lên một tập → hover card: thumbnail, file, thời lượng, fps, SRT), "Cần chú ý" (fps lệch liền nhau gộp một dòng), batch đã làm, nút "Tạo output" + "Quét lại".
- Nền: poster phim đang hover (hoặc đang chọn) làm mờ 60px, lộ qua lớp kính.
- Trống: minh họa line-art + "Thêm series đầu tiên".

## S2 · Wizard tạo output (#/wizard), 4 bước, thanh bước ở trên, lưu nháp tự động
**Vào từ thanh bên (#/wizard)**: danh sách phim trong Thư viện để chọn, phim mở gần nhất lên đầu (cột "Mở lần cuối"), có ô tìm; không có nút Thêm series (thêm ở Thư viện). Mở một phim → `#/wizard/:id`; đầu trang ghi tên phim + nút "Đổi phim".
**Bước 1 · Nguồn**: dòng **Chỉ tiêu** (sửa được) + luật chia body; nút chọn folder video (hộp thoại macOS) → bảng tập (label, file, thời lượng, fps, SRT ghép được), ô vàng nếu tên lệch / fps khác / thiếu SRT, sửa map ngay trong bảng (dropdown file). Nút chọn folder SRT (đặt sau folder video). Đánh dấu tập nhánh phụ (bad ending) để loại. Tên phim + mã (GD) + loại original/supplied. F20: hàng **Phụ đề** `File SRT | Sub cứng` (quét tự nhận, ghi "Tự nhận: 10/32 khung có chữ sub"); phim sub cứng ẩn hàng folder SRT, cột SRT ghi "Sub cứng", bước 3 không có chip SRT / Sub dịch / khối chia dòng sub, bước 4 ghi "Đọc sub (OCR)".
**Bước 2 · Chọn tập**: dải thumbnail tất cả tập. **RangeDual "Body"** (mặc định nửa đầu) và **RangeDual "Hook trả phí"** (mặc định trống, user kéo). Hiện tổng thời lượng thô của khoảng body. Cảnh báo nếu khoảng hook chồng khoảng body.
**Bước 3 · Yêu cầu**: chế độ **Đầy đủ / Chỉ xuất hook** (chỉ xuất hook: không body, không loại C, thư mục `<SHOW>_Hooks<NN>`); số video (stepper) → **Donut A:B:C** tự chia, kéo để chỉnh; bảng body (số video, A/B/C mỗi body, min/max ô mm:ss + thanh kéo hai đầu); định dạng xuất (mặc định Cài đặt); độ dài hook AI (giây); toggle "Time" (overlay timer); sub: ký tự/dòng, 1 dòng hay 2 dòng (xem trước câu mẫu wrap ngay); mức gợi cảm tối đa cho hook C (romance/hot/very hot, có ghi chú feedback lead); ô ghi chú tự do cho Claude.
**Bước 4 · Xem lại**: tóm tắt; số tập đọc SRT / số tập xem ảnh; ước tính thời gian (đo + Whisper + Claude) và mức dùng quota (thấp/vừa/cao); danh sách cảnh báo (body có thể không đủ min, fps lệch → nhắc Interpret Footage, thiếu SRT → sẽ chạy Whisper); dòng "Xuất vào `<outputRoot>/<SHOW>_BatchNN` · XML + SRT [Đổi]"; nút "Phân tích & tạo output". F18: khối **Tập sẽ phân tích** (thước một hàng: ô đặc = xem ảnh + đọc SRT, gạch = chỉ đọc SRT, mờ = bỏ qua; các đoạn tập bằng mono; nhắc khi còn body Tự động). Bước 3: khối Xuất có chip **Sub dịch** EN · JP · KR · CN, khối Claude có hàng **Dịch sub** (chỉ hiện khi có chọn ngôn ngữ). Nháp tự lưu theo phim; thanh bước bấm được khi các bước trước hợp lệ, chân trang ghi lý do khi nút Tiếp bị khóa.

## S3 · Hàng đợi (#/queue)
- Danh sách job (mới nhất trên). Mỗi job: tên phim, batch, trạng thái, thời gian.
- Chi tiết job: bảng tập, mỗi tập 4 chấm tiến độ **Đo → Frame → Thoại → Claude**, có % và thời gian. Thanh tổng có dải sáng chạy.
- Log dạng terminal thu gọn (stream từ SSE, lọc theo tập).
- Nút: tạm dừng, hủy, chạy lại tập lỗi. Ước tính "còn ~4 phút".
- Xong → toast + thông báo hệ thống macOS → nút "Mở Studio".

## S4 · Studio kết quả (#/studio/:jobId), màn demo chính
- Trái: danh sách timeline: **B1** (và **B2** khi từ 5 video) (body chung) rồi các creative (badge A/B/C, scenario, độ dài). Chọn để mở.
- Giữa trên: **Player** (nền đặc) phát thẳng video gốc theo đoạn, sub vẽ chồng (sửa xong phát ngay, F09); thanh điều khiển nổi (kính) có play, J/K/L, nhảy tới điểm cắt trước/sau, tốc độ.
- Giữa dưới: **Timeline** nền đặc: track Hook (A/B màu, C sọc chéo "AI hook 10s"), track Body tô màu theo tập (E3 / E4…), track Sub (khối câu, câu bị cắt ngang gạch đỏ), track Sóng âm. Thước timecode mono. Rê chuột → thumbnail + câu thoại. Kéo mép đoạn để chỉnh, **bám điểm đổi shot gần nhất** (hiện vạch hút). Zoom bằng pinch / ⌘+.
- **So sánh B1 | B2** cạnh nhau (toggle).
- Inspector: đoạn đang chọn (src IN/OUT, tập, lý do chọn, frame IN và OUT), cảnh báo QA, ghi chú Claude (assumptions, edgeTrims).
- Thanh trên: undo/redo, trạng thái lưu, chọn sub 1/2 dòng (xem lại ngay), **Bản kiểm** (render 540p có sub, F12), "…" (Về bản Claude), Xuất.
- Timeline vẽ dần khi load; đổi creative có chuyển cảnh mượt.

## S5 · Hook Lab (#/hooks), xưởng sản xuất hook (F16, thay Kanban của F10)
- **Trên**: tìm + lọc Phim / Loại / Mức độ có số đếm, Xóa lọc. **Trái**: danh sách hook theo Phim › Batch (ảnh, loại A/B/C, tên creative mono, chip trạng thái Ý tưởng · Đang gen · Xong, chấm sáng khi đang gen); vùng hẹp (Inspector mở ở 1280/1440) thu thành cột ảnh 64px, rất hẹp thành dải ngang. ↑↓ chọn.
- **Giữa, hook C: Xưởng hook AI**, 6 chặng như Wizard (chặng khóa có lý do, Quay lại / Tiếp):
  1. *Ý tưởng*: brief Claude (tiêu đề, ý tưởng, start frame, nhịp, overlay, nối cliffhanger) + bảng nhân vật (mỗi người 3 ảnh toàn thân · outfit · mặt cận cắt bằng Vision; bối cảnh 1 ảnh khung gốc; chọn lại frame ±3s, cắt lại).
  2. *Phương án*: chat với Claude trong tool (chữ chạy dần, gợi ý nhanh, ⌘Enter gửi, chọn model có logo Claude + effort 5 nấc + mức tốn); thẻ phương án (brief + Claude đề xuất), chọn → prompt ảnh/video theo phương án.
  3. *Ảnh khởi đầu*: model / tỉ lệ / độ phân giải / số ảnh theo danh mục Higgsfield thật, ảnh ref gửi kèm có số = `@Image1…`, prompt sửa được; Gen → báo giá credit → xác nhận → tiến độ 5 pha + trạng thái job + nhật ký; lưới kết quả chọn được, xem lớn, gen lại.
  4. *Video*: như chặng 3, ảnh vào là ảnh khởi đầu đã chọn, thêm thời lượng theo model.
  5. *Chấm điểm* (không bắt buộc): Virality Predictor của Higgsfield. Dải 3 bước Chọn clip → Higgsfield phân tích → Xem kết quả; chọn ≤4 video ≤15s; thẻ điểm realtime (vòng Engagement, Virality, Hold rate, Hook mạnh nhất, đường điểm theo giây có vạch đỉnh, não 5 vùng); xếp hạng + huy hiệu "Higgsfield gợi ý"; "Dùng video này để xuất".
  6. *Xuất*: điểm của video đang chọn (nếu đã chấm); tên file ASCII không ghi đè vào `<batch>/<V>/AI_Hook/`, Mở trong Finder; xong hook chuyển Xong + Đã dùng (ăn mừng).
  Huy hiệu Higgsfield (đã/chưa kết nối) ở đầu: bấm xem cách nối + Kiểm tra lại.
- **Giữa, hook A/B**: player đoạn nguồn lớn, tập / đoạn / độ dài, loại cảnh, vì sao chọn, Mở creative trong Studio.
- **Inspector**: trạng thái, mức độ / loại cảnh, đã dùng, prompt + negative (copy), ảnh ref (chọn lại frame, xuất PNG), ghi tài liệu hook. Hook C không lặp lại brief (đã ở chặng Ý tưởng).

## S6 · Báo cáo & Export (#/reports)
- Tab **Creative**: bảng như sheet lead: Phim, Output, Loại, Scenario, Body, Tập body, Hook ep, Body length, EDL length, Cliffhanger, Batch, Ngày. Nút "Copy cột Scenario", "Xuất CSV", lọc theo phim/tuần.
- Tab **Đặt tên export**: chọn folder Output → bảng xem trước tên mới (ID tự tăng từ nextExportId, thời lượng ffprobe, editor, ngày) → xác nhận đổi. Lịch sử đổi tên.
- Tab **Quét ngược**: chọn video export → tool so frame với tập gốc → bảng scenario thực tế (hook AI / payoff / tập dùng / end card).
- Tab **Thống kê**: biểu đồ cột A/B/C theo phim, số video theo tuần, tiến độ chỉ tiêu.

## S7 · Cài đặt (#/settings)
- Thanh mục bên trái (Hồ sơ · Xuất · Giao diện · Công cụ · Dữ liệu), bấm để cuộn tới, mục đang xem sáng; vùng làm việc hẹp thì thành hàng tab ngang dính trên.
- Hồ sơ: tên editor (dùng trong tên file); chỉ tiêu chỉ còn số tóm tắt + nút Mở Thư viện (quản lý ở Thư viện từ 03/11/2026).
- Xuất (F18): thêm **Sub dịch** (chip EN · JP · KR · CN) và **Ký tự mỗi dòng** từng ngôn ngữ; Công cụ › khối Claude có hàng Dịch sub. Hộp Xuất Studio: chip ngôn ngữ, mỗi ngôn ngữ một dòng đủ / thiếu n tập (nhãn tập), nút chính đổi thành "Dịch n tập rồi xuất", thanh tiến độ khi đang dịch. Hàng đợi: chặng thứ 5 **Dịch sub**.
- Xuất (F03b): mặc định chung. Thư mục xuất (mặc định `~/Downloads/claude_output`, nút Đổi thư mục + Mở trong Finder, cảnh báo vàng khi đường dẫn có ký tự ngoài ASCII), định dạng XML · EDL · SRT là một nhóm nút bật/tắt trên một hàng (mặc định XML + SRT, luôn giữ ít nhất XML hoặc EDL). Đổi riêng cho từng batch ở dòng "Xuất vào … [Đổi]" lúc xuất (Wizard bước 4, Studio).
- Giao diện: theme, ngôn ngữ, chế độ hiển thị (Glass/Clean/Solid), thanh trượt độ trong suốt, giảm độ trong suốt, mật độ, giảm chuyển động.
- Công cụ: trạng thái ffmpeg / whisper-cli + model / claude CLI (đăng nhập?) với nút kiểm tra lại và hướng dẫn cài; timeout Claude; model Whisper.
- Dữ liệu: bảng phim trong Thư viện (mã, folder, số tập, chỉ tiêu, lần quét, trạng thái; Mở trong Finder, Quét lại, Bỏ khỏi Thư viện có xác nhận), tên phim đã lưu (chip ×, Xóa hết), nơi tìm gợi ý `~/Downloads` + Tìm lại. Xóa cache phân tích (F06) đặt ở đây và ở menu "…" của Thư viện.

## Thành phần toàn cục
Command palette (⌘K: "tạo output Jared", "mở batch 03", "đổi tối", "copy scenario"; nhóm Gần đây · Màn này · Thao tác · Phim · Batch · Creative · Đi tới · Giao diện), toast góc phải dưới (tối đa 3, gộp câu trùng), thông báo macOS khi job xong, bảng phím tắt (`?`), skeleton khi tải, empty state có hướng dẫn, autosave nháp wizard.
