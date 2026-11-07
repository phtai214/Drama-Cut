# F15 · Chọn model + effort Claude theo từng việc, chỉnh giao diện

> Trace yêu cầu 07/11/2026. Kế hoạch đã duyệt (giữ đủ 4 model, dùng logo Claude gốc).

## Model + effort từng việc
- 3 việc: **Chọn hook A/B** · **Dựng body** · **Brief hook AI**. Model: Fable · Opus · Sonnet · Haiku (alias `claude --model`). Effort 5 nấc low → max (`claude --effort`).
- Hàm thuần `server/src/services/jobs/claude-tasks.js`: `activeTasks` (chỉ xuất hook → chỉ chọn hook; A+B = 0 → bỏ chọn hook; C = 0 → bỏ hook AI), `passesFor` (gộp việc liền nhau cùng cấu hình), `PRESETS` (Tiết kiệm / Cân bằng / Chất lượng), `costLevel` (mức tốn tương đối 1–5 cho UI, không phải giá thật).
- Lưu: `job.request.claude` (theo job, Wizard bước Yêu cầu), `settings.claudeTasks` (mặc định, Cài đặt › Công cụ). `claudeModel` cũ tự chuyển.
- Chạy (`pipeline/plan-step.js` + `plan-passes.js`):
  - Một lượt (cả 3 cùng cấu hình) = prompt JOB của F14, không tốn thêm.
  - Nhiều lượt: prompt có `TASKS=…`. Lượt `hooks` ghi `hooks.pick.json`; lượt `body` nhận `picks=` và dùng đúng hook đó; lượt `ai` đọc `digest.slim.md` (chỉ tóm tắt + beats, không shot/cue) + plan.json, ghi `hooks.ai.json`, server gộp vào `hooks.json` và mô tả hook C trong plan. Thiếu file của lượt nào → lỗi `CLAUDE_NO_PLAN`, không chạy lượt sau.
  - FIX vẫn Sonnet · low. `result.json.attempts[*]` có `kind` (`job` | `hooks` | `body` | `ai` | `hooks+body` | `body+ai` | `fix`), `model`, `effort`.
- UI: `components/claude/claude-tasks-panel.js` (đặt sẵn, mỗi việc: model kèm logo Claude + mô tả, thanh effort có chấm nấc, vạch mức tốn), `effort-slider.js`, `ui/claude-mark.js` (logo gốc của Anthropic, path simple-icons CC0; Anthropic không có logo riêng từng model). Dòng cuối nói trước chạy mấy lượt. Xem lại có chip từng lượt; Hàng đợi › Inspector có token/giá từng lượt.

## Chỉnh giao diện
- Logo chữ sáng/tối (`web/public/brand/`), rail thu gọn chỉ dùng dấu; favicon SVG + PNG 32 + apple-touch dựng lại từ dấu.
- Thanh trên: nút Claude = logo Claude (màu khi sẵn sàng, xám + chấm trạng thái khi chưa), bấm mở bảng: trạng thái, phiên bản, gói, mặc định từng việc, lệnh cần chạy, Kiểm tra lại (`shell/claude-status.js`).
- Sidebar mở rộng: mục đang chọn nền phẳng nhạt + vạch xanh bo tròn ngoài mép trái. Rail thu gọn: giọt kính xanh nhạt có viền sáng + quầng xanh, trượt spring và hơi kéo dài khi chạy giữa các icon.
- Thư viện: "Tất cả phim" ngay dưới KPI; chỉ tiêu / hoạt động / tiếp tục làm xuống dưới. Mọi thẻ KPI bấm được + có tooltip: Creative → Báo cáo, Job → Hàng đợi, Cảnh báo → lọc, Tập đã phân tích → sắp bảng; bấm thì cuộn tới bảng và nháy viền. Sửa số "Tập đã phân tích" luôn 0 (server đếm cờ `understood` chưa bước nào ghi → nay = đã đo + có thoại). Job hết chạy thì tải lại danh sách phim (realtime).
- Viền chạy (`components/_border-trail.scss`, CSS thuần theo ý BorderTrail): chỉ thẻ Tiếp tục làm của phim đang có job chạy và poster phim đang chọn ở trang chọn phim. Giảm chuyển động: viền đứng yên.
- Studio: `Home` / `End` về đầu / tới cuối timeline (có trong bảng phím tắt). Player ~56vh (tối đa 680px). Nút lỗi/nhắc: tooltip tóm tắt, bấm mở danh sách ngay dưới nút, "Xem trong Chi tiết" mở Inspector kể cả khi đang đóng.
