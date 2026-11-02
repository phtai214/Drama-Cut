# Changelog

## F03b · Xuất Premiere XML + chọn định dạng (02/11/2026)
- Builder xuất **Premiere XML** (FCP7 xmeml v4) cho mỗi body và creative, giống từng byte bản Python mới (trừ `<uuid>`). EDL giữ làm tùy chọn, ra đúng như bản cũ.
- Chọn định dạng xuất XML / EDL / SRT trong Cài đặt, mặc định XML + SRT.
- Thư mục xuất mặc định `~/Downloads/claude_output` (tên ASCII vì Premiere lỗi với đường dẫn có emoji/chữ Hàn): đổi bằng hộp thoại macOS, mở trong Finder, cảnh báo khi đường dẫn có ký tự lạ, báo lỗi khi không ghi được.
- Golden chuyển sang `build_cuts.py` bản XML, thêm plan `gd_batch03` (Batch03 thật); báo cáo đổi "EDL length" thành "Timeline length".
- `<SHOW>_All.xml`: import cả batch một lần, mỗi body một bin (body chung + creative của nó).
- Số body theo số video: ≤4 video 1 body ~4:00; từ 5 video B1 3:00–3:30 + B2 ~6:30, chia đôi số video, loại A/B/C chia đều giữa hai body. Bộ soát kế hoạch kiểm độ dài từng body, số video và độ đều của từng body, tên output khớp tập body.
- Hook AI (loại C) mặc định chừa 10s đầu.
- Sửa: Cài đặt không còn gửi lại mãi một giá trị server đã từ chối.
- Test: 161 unit test, 153 test Playwright (thêm 18 ảnh mục Xuất).

## F03 · Builder EDL/SRT + kiểm plan (02/11/2026)
- Builder JS `server/src/services/builder/` (timecode, srt, edl, report, index) port 1-1 từ `engine-reference/build_cuts.py`: fps theo từng clip, khoảng trống đầu cho hook AI loại C, body B1/B2, scenario, xuống dòng sub không mồ côi, cảnh báo CLIPPED / dropped sliver / body ngoài min–max. Dựng trong bộ nhớ, lỗi thì dừng trước khi ghi file nào.
- Golden test: 4 plan mẫu Gold Digger (2 legacy, mixed fps, A/B/C + B1/B2 sub 1 dòng) ra EDL (CRLF), SRT (UTF-8), CutPlan.md, Report.csv (BOM) khớp từng byte với bản Python. `npm run golden:update` sinh lại đáp án bằng python3.
- `plan-validate.js` + `schemas/plan.schema.json`: kiểm cấu trúc rồi luật nghiệp vụ (tập chỉ đi tới, thời gian trong tập chỉ tăng, body/hook A trong khoảng body, hook B trong khoảng trả phí, OUT ≤ thời lượng, body trong min–max, đúng B1/B2, tỉ lệ A:B:C, tên không trùng). Lỗi có mã luật + câu tiếng Việt, `formatErrors` ra danh sách gửi lại Claude.
- Test: 122 unit test (thêm 52).

## F02 · Server nền tảng + Cài đặt + kiểm tra môi trường (01/11/2026)
- Server: settings ở `~/Library/Application Support/DramaCut/settings.json` (ghi nguyên tử, kiểm giá trị, sao lưu khi file hỏng), lỗi API thống nhất `{error, code}`, log gọn mỗi request, SSE `/api/events` có heartbeat.
- Kiểm tra môi trường: ffmpeg, ffprobe, whisper-cli, model Whisper, Claude Code và trạng thái đăng nhập (`claude auth status`), có timeout và lệnh cài khi thiếu.
- Hộp thoại chọn folder macOS; `/api/media` phát file có Range, chỉ trong folder phim đã đăng ký.
- Màn **Cài đặt** đầy đủ: hồ sơ, chỉ tiêu theo phim, giao diện (thêm độ trong suốt, giảm trong suốt, mật độ, giảm chuyển động), công cụ. Tự lưu lên server, đồng bộ giữa các tab, không mất thay đổi khi reload hay mất server.
- Badge Claude trên thanh trên và chỉ tiêu ở cuối sidebar dùng dữ liệu thật.
- Test: 70 unit test, 131 test Playwright (186 ảnh), e2e chạy trên cổng và thư mục settings riêng.

## F01 · sửa sau góp ý (01/11/2026)
- Tooltip trên thanh trên và sidebar thu gọn không còn bị vùng làm việc che (thứ tự lớp).
- Ô chọn ngôn ngữ thành menu kính xổ xuống (Tiếng Việt / 한국어 / English, có dấu tích), nhãn KO đổi thành **KR**. Mọi ô chọn dùng chung component `menu-select` (bỏ `<select>` gốc của macOS).
- Phím tắt nhận theo phím vật lý: `[` `]` `⌘1–7` chạy ngay lần bấm đầu khi bật bộ gõ Telex hoặc tiếng Hàn.
- Đổi sáng/tối đồng loạt trong một khung hình (tắt transition lúc đổi), mesh vẽ bằng gradient thay cho blur 80px: đo ~92ms + 200ms chuyển màu → ~33ms.
- Nút thu gọn/mở sidebar nằm trong sidebar (cạnh logo); bỏ nút trùng ở thanh trên.
- Kính/Trong/Đặc khác nhau rõ hơn (độ trong, độ mờ, độ đậm mesh); menu và toast cũng đổi theo chế độ; Đặc tắt hẳn mesh. Dải sáng theo con trỏ trên kính đã hoạt động.

## F01 · Nền tảng + design system + shell (01/11/2026)
- Chốt hướng thể hiện **"Sổ dựng"** (kính chỉ ở khung, vùng làm việc nền đặc, bảng thẳng cột, thước thời lượng tập là điểm nhấn). Ảnh tham chiếu trong `docs/design-refs/`.
- Repo: `package.json` gốc với `dev` (server + web), `test`, `e2e`, `lint`, `build`. Server Express `127.0.0.1:4317` có `GET /api/health`; Vite proxy `/api`.
- Token SCSS (màu, chữ, khoảng cách, bo, bóng, motion, kính), theme sáng/tối/hệ thống, chế độ hiển thị Kính/Trong/Đặc, tôn trọng `prefers-color-scheme`, `prefers-reduced-motion`, `prefers-reduced-transparency`.
- Font tự host: Geist, Geist Mono, Pretendard (chỉ tải khi có chữ Hàn).
- i18n vi/ko/en đổi ngay không reload, lưu lựa chọn; hash router 7 màn + `#/dev/components`; store pub/sub; phím tắt `[` `]` `⌘1–7`.
- Shell: sidebar (thu gọn được), top bar (breadcrumb, giao diện, ngôn ngữ, chỗ cho trạng thái job và Claude), inspector, nền mesh động.
- Component: Button, Field, Select, Segmented, Toggle, Slider, Tabs, Badge, Tooltip, Skeleton, Empty state (minh họa line-art riêng mỗi màn), Kbd, Toast.
- Test: 18 unit test (Vitest), 7 test hành vi + 72 ô ma trận chụp màn hình (Playwright).
