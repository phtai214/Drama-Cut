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

## Đợt 2 (Trace góp ý 07/11/2026)
- **Rail thu gọn**: viên nhãn che mất giọt tròn. Giờ giọt + thân viên nằm chung lớp lọc metaball SVG `#dc-goo` (`lib/liquid.js`), nối bằng cổ mềm như mẫu Trace gửi; viền sáng + quầng xanh là `drop-shadow` sau lọc nên ôm cả khối; chữ ở lớp riêng không bị lọc. Thân viên dài theo chữ (`--pill-w`).
- **Viền chạy** chuyển từ poster ra quanh cả card xem trước ở trang chọn phim, thêm biến thể `data-trail="glow"` (quầng sáng mờ chạy cùng vệt).
- **Intro khi mở / tải lại app** (`components/shell/intro.js`, `brand-paths.js`, `_intro.scss`, tham khảo animate-ui.com): lưới mảnh + quầng xanh/hồng, dấu DramaCut vẽ nét rồi tô màu, 8 chữ ghép lần lượt (mờ → nét, trồi lên), dòng giới thiệu giãn chữ, thanh nạp + % mono; ~2,1s sau logo bay đúng về logo ở sidebar (thu gọn: về dấu), app hiện ra từ mờ sang rõ. Bấm chuột / phím bất kỳ để bỏ qua. Không chạy khi giảm chuyển động, tắt ở Cài đặt › Giao diện (pref `intro`, chỉ lưu máy này), hay trình duyệt tự động (trừ `?intro`).
- **Số liệu Thư viện chạy sau intro** (`lib/intro-gate.js`): số KPI + tổng chỉ tiêu "giải mã" (chữ số nhảy ngẫu nhiên rồi đếm lên, khóa dần từ trái), cột sparkline mọc lần lượt, thanh tập đã phân tích + thanh chỉ tiêu chạy từ 0, khối vào so le. Hiệu ứng CSS dừng chờ khi `html[data-intro]`.

## Đợt 3 (Trace góp ý 07/11/2026)
- **Intro**: dài thêm ~1,5s (rời màn ở 3,6s), chữ ghép chậm hơn (0,9s/chữ, cách 120ms, ease expo-out), logo to như animate-ui (`clamp(420px, 46vw, 720px)`), khoảng cách logo · dòng giới thiệu · thanh nạp đều 32px. Thanh nạp là viên kính có lề, vệt xanh → hồng có quầng sáng và dải sáng trắng chạy dọc. Hết dư ảnh khi đáp: logo thật ở sidebar ẩn suốt intro, logo intro bay 0,9s rồi đổi sang logo thật trong cùng khung hình (không fade); app chỉ mờ → rõ, không co giãn để chỗ đáp đứng yên.
- **Favicon** cắt sát dấu (viewBox 50×50 quanh dấu) nên to hơn trên tab; PNG 32 + apple-touch dựng lại.
- **Nền sao lấp lánh** (`components/shell/sparkles-bg.js`, ý tưởng Sparkles của shadcn.io, tự viết bằng canvas vì code gốc là bản Pro): bụi xa + chấm gần có quầng lấp lánh lệch nhịp và trôi lên chậm, 2–4 tia 4 cánh bật ra xoay rồi tắt; điểm gần con trỏ sáng lên và dạt ra rồi về chỗ (lò xo); bấm vào khoảng trống bung 3 tia. Màu token `--spark-*` (tối: xanh băng + tia trắng; sáng: xanh brand đậm). Vùng làm việc trong ~40–45% để sao lộ ở khoảng trống, thẻ/panel giữ nền đặc. Tắt ở chế độ Đặc, khi tắt ở Cài đặt › Giao diện (pref `sparkles`, chỉ lưu máy này); giảm chuyển động chỉ vẽ khung tĩnh; ẩn tab / cửa sổ không được chọn thì dừng vẽ; ~45 khung hình/giây, DPR tối đa 1,5.
- **Sửa**: bảng Thư viện ở 1440 có Chi tiết bị ép cột tên còn 44px (mất tên phim): vùng bảng < 900px thì ẩn cột phụ (Thời lượng, Batch, Cập nhật), cột tên tối thiểu 160px.

## Đợt 4 (Trace góp ý 07/11/2026)
- **"Vòng hồng" sau intro**: không phải intro sót lại mà là đốm hồng của mesh (mesh-c) lộ ra khi vùng làm việc trong hơn cho nền sao → bật nền sao thì bỏ hẳn mesh (Trace: không giữ đốm nào).
- **Bong bóng chữ của pet**: kính trong sáng (nền trắng mờ + blur, viền sáng, quầng xanh), chữ đậm tối luôn đọc được ở cả hai theme.
- **Cài đặt**: tiêu đề + thanh mục đứng yên, chỉ cột nội dung (`.settings__body`) cuộn; dạng hẹp thanh mục thành hàng tab cũng đứng yên. Cột nội dung `position: relative` để phần tử absolute bên trong không làm vùng ngoài cuộn.
- **Hàng đợi** (thiết kế lại phần hiển thị, dữ liệu SSE + nút giữ nguyên):
  - Thẻ job (`job-list.js`): poster phim, trạng thái, thanh + %, còn lại / giờ tạo, viền chạy khi đang chạy, ←→ chuyển.
  - Bảng theo dõi trực tiếp (`job-stages.js`): vòng % gradient (phát sáng khi chạy), 4 chặng Đo → Frame → Thoại → Claude (logo Claude) nối bằng đường tiến độ, mỗi chặng xong/tổng + thanh + trạng thái, dòng "Đang làm" có chấm nhấp nháy, thời gian đã chạy tự tăng mỗi giây, còn lại.
  - Lưới tập (`episode-grid.js`): ô mỗi tập có 4 vạch bước, ô đang chạy viền xanh + %, lỗi viền đỏ, tập chỉ đọc chữ vạch sọc; rê thấy chi tiết từng bước, bấm lọc log. Nút Lưới | Bảng (nhớ trên máy), Bảng là bảng 4 chấm cũ.
  - Log: mở sẵn, lọc nhanh Tất cả / Lỗi / Claude có số đếm, chỉ báo "Đang theo dõi", nút "Xuống dòng mới" khi đã cuộn lên, nền terminal.
  - Hàm thuần mới ở `queue-model.js`: `stageStats`, `elapsedMs`, `currentActivity`, `tileStatus`, `filterLogKind`; `formatSeconds` có giờ.
- **Báo cáo › Creative**: dải 4 thẻ tóm tắt chạy theo bộ lọc (`creative-summary.js`: số creative / tổng + phim · batch, thanh tỉ lệ A/B/C bấm để lọc nhanh, trạng thái giao có chấm màu, tổng + trung bình thời lượng). Dòng chỉ hook hiện loại A/B lấy từ tên + chữ "hook" (lọc Loại cũng tính).
- **Báo cáo › Thống kê**: hàng KPI (tuần này + xu hướng, đã giao, số phim, chỉ tiêu % có thanh), các khối thành thẻ; theo tuần cả hàng có số trên đầu cột và cột mọc lên; theo phim + chỉ tiêu cạnh nhau khi rộng.
- **Sau đợt 4**: bật nền sao thì ẩn cả nền poster phim làm mờ (`.backdrop`, chính là vệt màu Trace thấy sau intro; đo bằng Playwright, có e2e); intro rời màn ở 2,6s (bớt 2 lần 0,5s, các nhịp rút theo); đường tiến độ giữa các chặng Hàng đợi tính theo chặng xong + % chặng đang chạy, tối đa tới tâm icon Claude (trước tràn ra ngoài khung khi 4 chặng xong); chặng Claude hiện % cập nhật theo SSE.
- **Intro đáp hai pha** (Trace gửi video 08/11/2026: lớp phủ tan ngay khi logo bay nên logo lớn lơ lửng trên app đang hiện + quầng xanh còn sót → chớp / dư ảnh): (1) lưới + quầng tắt bằng animation CSS `intro-out` (animation vào có fill `both` thắng lệnh làm mờ bằng JS), logo bay 0,8s và đáp đúng logo sidebar trên nền vẫn che kín; (2) nền tan 0,45s cùng lúc app mờ → rõ (450ms), logo intro giữ nguyên chỗ, chỉ đổi sang logo thật khi nền tan hết; số liệu Thư viện chạy sau đó. Kiểm bằng video Playwright (`recordVideo`) tách 15 khung/giây.
