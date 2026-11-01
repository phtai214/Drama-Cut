# F06 · Pipeline phân tích máy + Hàng đợi (S3)

## Làm
- `queue.js`: hàng đợi bền (lưu trạng thái trong job folder, khởi động lại server vẫn tiếp tục), 1 việc nặng một lúc, hủy, chạy lại bước lỗi, sự kiện SSE `{jobId, ep, step, pct, eta}`.
- Các bước theo thứ tự cho mỗi job:
  1. **Đọc SRT** mọi tập trong `episodesToRead` → `episodes/Ex.json.cues` (rẻ).
  2. Với `episodesToView`: `analyze/scenes.js` (scene 0.3), `analyze/edges.js` (freezedetect n=0.003 d=0.4, blackdetect d=0.1 pix_th=0.10, silencedetect -38dB d=0.7 ở 8s cuối và 4s đầu → `headIn/tailOut` đề xuất), `analyze/sheets.js` (contact sheet 1 fps 144x256 tile 12x6 có số giây, thumbnail, poster đẹp hơn: frame có mặt rõ, sáng vừa).
  3. `analyze/transcript.js`: tập thiếu SRT → `whisper-cli -m <model> -l en -osrt`, lưu `transcripts/Ex.srt`.
  4. (F07) Claude.
- Cache: bước nào đã có kết quả và file video không đổi (mtime + size) thì bỏ qua.
- **S3 Hàng đợi** đầy đủ: danh sách job, chi tiết theo tập với 4 chấm tiến độ, log terminal thu gọn lọc theo tập, ETA, tạm dừng/hủy/chạy lại, toast khi xong (Claude step để trống chờ F07).

## Nghiệm thu
- [ ] Test edges trên clip mẫu (tạo bằng ffmpeg: video có 1s đứng hình cuối, 0.2s đen đầu) → headIn/tailOut đúng.
- [ ] Chạy thật trên Gold Digger E1–E4: cache hoạt động (chạy lần 2 gần như tức thì).
- [ ] Máy không bị treo; ffmpeg `-threads 2`.
