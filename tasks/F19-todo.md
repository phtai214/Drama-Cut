# F19 · Section Hook AI nhiều model: danh sách việc

Kế hoạch: `tasks/F19-plan.md`. Nhánh dự kiến `feat/F19-ai-hooks`. Chờ Trace duyệt trước khi code.

## Phần 1: Nền server (chưa có giao diện)
- [ ] **T1 · Gói ngữ cảnh theo phim**: `server/src/services/ai-hooks/context.js` + test. Đọc `.dramacut/episodes/*.json` + `story-bible.md`, lọc khoảng tập, rút gọn sub, chọn 8–12 ảnh contact sheet, báo phim "sẵn sàng / thiếu gì". Đạt: Gold Digger ra gói < giới hạn ký tự; phim thiếu sheet báo đúng mục thiếu. (S)
- [ ] **T2 · Provider ChatGPT (Codex CLI)**: `services/llm/codex.js` + CLI giả trong `fixtures/`. `--json`, `-i` ảnh, `--sandbox read-only`, dò cờ bằng `--help`, đọc usage, hủy được. Đạt: test với CLI giả; 1 lượt thật nhỏ ra JSON đúng schema. (M)
- [ ] **T3 · Provider Gemini (Gemini CLI)**: `services/llm/gemini.js` + CLI giả. Ảnh qua `@file` trong thư mục tạm, `--output-format stream-json`. Đạt: như T2. Cần Trace cài + đăng nhập trước khi chạy thật. (M)
- [ ] **T4 · Provider Claude dùng chung**: `services/llm/claude.js` bọc `claude-runner.js` (không đổi runner). `services/llm/index.js` danh sách provider + kiểm đăng nhập (`codex login status`, `claude auth status`, Gemini CLI). Thêm vào `/api/system/env`. (S)

### Kiểm tra 1
- [ ] `npm test` xanh, lint sạch. Ba provider chạy cùng một prompt nhỏ, ghi thời gian + usage vào STATUS.

## Phần 2: Song đấu ý tưởng (server + màn mới)
- [ ] **T5 · Schema ý tưởng + phiên lưu theo phim**: `schemas/ai-idea.schema.json`, `ai-hooks/session-store.js`, `ai-hooks/arena.js` (gửi song song, parse JSON, hỏi lại 1 lần, SSE `aihooks:delta/idea/done/error`, hủy từng cột). Route `server/src/routes/ai-hooks.js`. (M)
- [ ] **T6 · Màn Hook AI khung + chọn phim**: `#/ai-hooks` trong `router.js` + sidebar, `web/src/screens/ai-hooks/` (rail phim + nhãn sẵn sàng, thanh ngữ cảnh, dải 3 provider). i18n vi/ko/en. (M)
- [ ] **T7 · Cột song đấu + thẻ ý tưởng**: 3 cột chạy dần, thẻ (kiểu, độ nóng, frame ref E3@42 bấm xem), chọn ★, inspector "Ngữ cảnh gửi đi" + "Đã chọn" + cân kiểu fight/kiss/sexy. (M)

### Kiểm tra 2
- [ ] Chạy thật Gold Digger E1–E11 với Claude + ChatGPT (+ Gemini nếu đã đăng nhập). Playwright 1280/1440/1920 × sáng/tối × vi/ko/en, tự xem ảnh. Review với Trace.

## Phần 3: Chấm chéo, tinh chỉnh, xuất
- [ ] **T8 · Chấm chéo**: mỗi model chấm ý tưởng của model khác theo luật hook (thang 10 + lý do trừ), hiện trên thẻ. (S)
- [ ] **T9 · Chat tinh chỉnh 1 ý tưởng với 1 model**: resume phiên của từng CLI, ô gửi `@tất cả` / `@claude` / `@chatgpt` / `@gemini`. (M)
- [ ] **T10 · Xuất brief**: `<outputRoot>/<SHOW>_AI_Ideas_NN/` gồm `.md` + PNG ref, tên ASCII, không ghi đè. (S)
- [ ] **T11 · Phân tích không Claude**: `mode: 'analyze'` trong Wizard/job (chỉ measure/frame/speech), nút "Phân tích nhanh" trên rail. (M)
- [ ] **T12 · Sang Xưởng gen (F16)** — chờ Trace chốt làm trong F19 hay F20: hook C rời theo `seriesId`, nới `hookgen ctx()`. (L → tách nhỏ khi làm)

### Kiểm tra cuối
- [ ] `npm test`, lint, e2e màn liên quan. Cập nhật `docs/02`, `docs/04` (S8), `docs/features/F19-ai-hooks.md`, `STATUS.md`, `CHANGELOG.md`, `CaiDat.command` + `docs/TEAM.md` (đăng nhập Codex/Gemini). Commit `feat(F19): …`.
