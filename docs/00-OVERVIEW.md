# 00 · Tổng quan DramaCut Studio

## Mục đích
Editor nhận chỉ tiêu theo phim (ví dụ: Gold Digger 4 video, Jared's Estranged Mate 6, Bound to the Italian Don 10, Dragon Girl's New Choice 10). Mỗi video quảng cáo (creative) = **[Intro Hook] + [Nội dung chính (body)] (+ end card)**. Tool tự động phần tốn thời gian nhất: xem phim, chọn đoạn, cắt, làm sub, báo cáo. Đầu ra dựng thẳng trong Premiere.

## Khái niệm nghiệp vụ
| Thuật ngữ | Nghĩa |
|---|---|
| Tập miễn phí | Nửa đầu bộ phim (user chọn khoảng, ví dụ E1–E15). Chỉ các tập này được làm **body**. |
| Tập trả phí | Nửa sau. **Chỉ dùng làm hook loại B**, không vào body (tránh spoil). User chỉ định khoảng, ví dụ E20–E25. |
| Body | Chuỗi các đoạn cắt từ tập miễn phí, tập chỉ đi tới, mở bằng cảnh hấp dẫn, kết bằng cliffhanger. Số body theo số video: ≤4 video: **1 body** (B1, ~4:00) cho tất cả; từ 5 video: **2 body**, B1 ngắn (3:00–3:30) và B2 dài (~6:30), mỗi body một nửa số video, loại A/B/C chia đều giữa các body (lệch tối đa 1). Đây là mặc định; Editor có thể thêm body (B3, B4…, Trace chốt 09/11/2026): mỗi body có độ dài và số video riêng, các body khác nhau điểm bắt đầu và cliffhanger.) Thời lượng user nhập (min–max) là **của body**. |
| Loại A | Hook = đoạn payoff/cao trào trong **tập miễn phí**, đặt trước body. |
| Loại B | Hook = đoạn cao trào trong **tập trả phí**. |
| Loại C | Hook do AI tạo (không có trong phim, đúng nhân vật và bối cảnh). Timeline chừa trống `aiHookLen` giây đầu (mặc định 10s). Tool xuất brief + prompt + ảnh tham chiếu. |
| Tỉ lệ | A:B:C = 4:3:3 (10 → 4/3/3, 6 → 2/2/2, 4 → 2/1/1, còn lại làm tròn 40/30/30, ưu tiên A). Sửa tay được. |
| Scenario | Chuỗi báo cáo: `Hook AI + Time + E5`, `Pay Off E7 + Time + E1`. "Time" = overlay đồng hồ "Free for a limited time". |
| Story bible | Bộ nhớ truyện của phim: map tập/file, tóm tắt, nhịp truyện, điểm cắt, đã giao gì. Lưu `<folder video>/.dramacut/story-bible.md`. |

## Luồng người dùng (đúng thứ tự)
1. **Thư viện** → "Thêm series" hoặc chọn phim có sẵn.
2. **Wizard Tạo output** (4 bước):
   1. Folder video → tool quét tập, thời lượng, fps; folder SRT → ghép tập ↔ video ↔ sub, báo tên lệch.
   2. Khoảng tập **body** và khoảng tập **hook trả phí** (thanh trượt hai đầu trên dải thumbnail tập).
   3. Số video → donut A:B:C chỉnh được; body min/max (tự do); độ dài hook AI; timer có/không; sub (ký tự/dòng, 1 dòng hay 2).
   4. Xem lại: số tập sẽ phân tích (chỉ tập đã chọn), ước tính thời gian và quota Claude, cảnh báo (body không đủ dài, fps lệch, thiếu SRT).
3. **Hàng đợi phân tích**: đọc SRT cả bộ (rẻ) → đo + cắt frame + phát hiện đầu/đuôi các tập đã chọn → Whisper chỉ cho tập thiếu SRT → Claude Code (chạy ngầm, skill `drama-ua-cut` chế độ JOB) lên plan B1/B2 + creative + hook brief.
4. **Studio kết quả**: timeline, preview có sub, so sánh B1/B2, chỉnh điểm cắt (bám điểm đổi shot), undo/redo, build lại.
5. **Xuất**: Premiere XML + SRT mỗi creative và các body chung (EDL tùy chọn), thêm `<SHOW>_All.xml` để import cả batch một lần (mỗi body một bin), CutPlan, Report.csv, ảnh tham chiếu → folder `~/Downloads/claude_output/<SHOW>_Batch<NN>/` (đổi được trong Cài đặt, tên phải ASCII).
6. **Hook Lab**: brief hook (loại C), tag mức độ, trạng thái, copy prompt.
7. **Báo cáo & Export**: bảng scenario, copy cột, CSV; đổi tên video export `video<ID>_hypereels_en_<s>s_1080x1920_<editor>_<ddmmyy>.mp4`; quét ngược video export để nhận diện scenario.

## Nguyên tắc tiết kiệm token
- Claude chỉ **đọc chữ** (SRT) cho toàn bộ phim, chỉ **xem ảnh** (contact sheet nhỏ) cho các tập user chọn.
- Mọi thứ máy móc (ffprobe, scene detect, freeze/black/silence, cắt frame, dựng EDL/SRT, render preview) do server làm, không tốn token.
- Kết quả phân tích lưu cache `.dramacut/`. Mở rộng khoảng tập chỉ phân tích phần mới.

## Ngoài phạm vi (không làm)
- Không upload video lên đâu. Không gọi API trả tiền. Claude chạy qua **Claude Code CLI đã đăng nhập tài khoản của user** (đúng điều khoản: dùng Claude Code bản gốc, không lấy token đăng nhập).
- Không tự dựng video thành phẩm cuối (đó là việc trong Premiere). Chỉ render preview độ phân giải thấp để kiểm tra.
