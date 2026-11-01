# F02 · Server nền tảng + Cài đặt + Kiểm tra môi trường (gom: settings, env-check, folder picker, media, SSE)

## Mục tiêu
Server local ổn định, màn Cài đặt (S7) hoạt động thật, biết máy đã đủ công cụ chưa.

## Làm
- `server/src/index.js`: Express trên `127.0.0.1:4317`, JSON body, log gọn, lỗi trả `{error, code}`.
- `config.js` + settings ở `~/Library/Application Support/DramaCut/settings.json` (ghi file tạm rồi rename). Route GET/PUT `/api/settings`.
- `services/env-check.js`: phát hiện `ffmpeg`, `ffprobe`, `whisper-cli` (+ file model), `claude` (phiên bản; đã đăng nhập chưa: chạy `claude -p "ping" --max-turns 1` có timeout ngắn, hoặc cách kiểm tra chính thức nếu có trong `claude --help`). Route `/api/system/env`.
- `services/folder-picker.js`: `osascript -e 'POSIX path of (choose folder with prompt "…")'`. Route `/api/system/pick-folder`.
- `/api/media?path=` stream file có Range, **chỉ cho phép trong folder đã đăng ký** (knownSeries), chống path traversal.
- SSE hub `/api/events` (heartbeat 15s) + `lib/sse.js` phía web tự kết nối lại.
- Màn **Cài đặt (S7)** đầy đủ UI: hồ sơ (tên editor, chỉ tiêu theo phim), giao diện (theme, ngôn ngữ, display mode, slider độ trong suốt map blur 12–32px, giảm trong suốt, mật độ, giảm chuyển động), công cụ (trạng thái + hướng dẫn cài từng cái, nút kiểm tra lại), timeout Claude, model Whisper.
- Badge Claude trên top bar lấy từ env-check.

## Nghiệm thu
- [ ] Unit test: settings đọc/ghi, media chặn path ngoài folder, env-check khi thiếu công cụ.
- [ ] Màn Cài đặt chạy thật, đổi giá trị lưu được.
- [ ] Thiếu ffmpeg/whisper/claude → hiển thị hướng dẫn cài rõ ràng (lệnh brew/npm), không crash.
