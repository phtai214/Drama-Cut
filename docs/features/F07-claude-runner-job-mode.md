# F07 · Gọi Claude Code (skill JOB mode) → plan.json + hooks.json → build

## Làm
- Đảm bảo `.claude/skills/drama-ua-cut/SKILL.md` trong repo là bản mới nhất (có "Chế độ JOB").
- `services/claude-runner.js`: kiểm tra cờ bằng `claude --help`, chạy `claude -p "/drama-ua-cut JOB <job.json>" --output-format stream-json --verbose --add-dir <seriesDir> --permission-mode acceptEdits --allowedTools "Read,Write,Edit,Glob,Grep" --max-turns 60` với cwd = repo; đọc stream, đẩy log + "Claude đang xem E5…" qua SSE; timeout từ settings; nhận `PLAN_OK <path>`.
- Sau đó `plan-validate.js`. Có lỗi → chạy lại **1 lần** với prompt `"/drama-ua-cut JOB <job.json> FIX <errors.json>"`. Vẫn lỗi → job trạng thái "cần xem", hiện lỗi trong Studio.
- Hợp lệ → builder (F03) build vào `jobs/<id>/build/` (chưa ghi EDL_Cuts), lưu summary.
- Lỗi đăng nhập / không có `claude` → thông báo rõ + link màn Cài đặt.
- Chấm "Claude" trong S3 chạy thật.

> Đã làm khác spec (03/11/2026): `--add-dir <.dramacut>` thay vì cả folder video, `--permission-mode default` + Write/Edit chỉ trong `.dramacut/`, `--max-turns 120` (Trace chốt). Chi tiết: `docs/01-ARCHITECTURE.md` mục Gọi Claude Code.

## Nghiệm thu
- [ ] Mock runner (fixture stream-json) cho test tự động.
- [ ] Chạy thật 1 job Gold Digger: ra plan hợp lệ, đúng số body và số video mỗi body theo `request.bodies`, đúng tỉ lệ A:B:C chia đều giữa các body, build không CLIPPED.
- [ ] Không bao giờ ghi ra ngoài `.dramacut/` và `EDL_Cuts/`.
