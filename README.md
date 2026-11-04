# DramaCut Studio

Tool local (macOS) cắt creative UA cho phim ngắn nhiều tập → Premiere XML + SRT dựng thẳng trong Premiere, báo cáo scenario, brief hook AI. Phân tích bằng ffmpeg + Whisper + Claude Code (tài khoản của bạn).

## Bắt đầu
Đọc **`docs/SETUP-GUIDE.md`** (hướng dẫn từng bước cài công cụ, plugin agent-skills, codegraph, và quy trình build 12 feature).

## Cài (tóm tắt)
```bash
brew install node ffmpeg whisper-cpp
brew install ffmpeg-full   # tùy chọn: chỉ để render preview 540p có sub (route kiểm cuối); Studio xem không cần (F09)
npm i -g @anthropic-ai/claude-code && claude      # đăng nhập tài khoản Claude (Team)
# tải model Whisper (khoảng 1.6GB) vào ~/Library/Application Support/DramaCut/models/
#   ggml-large-v3-turbo.bin  (hướng dẫn chi tiết trong màn Cài đặt)
npm install -g @colbymchenry/codegraph && codegraph install
bash scripts/setup.sh && bash scripts/setup.sh --model
# trong Claude Code: /plugin marketplace add addyosmani/agent-skills ; /plugin install agent-skills@addy-agent-skills
```
## Chạy
`npm run dev` rồi mở http://localhost:5173 (hoặc double-click `DramaCut.command`).

## Tài liệu
`CLAUDE.md` (quy tắc), `docs/00–04` (spec), `docs/features/` (12 feature theo thứ tự), `docs/PROMPTS.md` (prompt cho Claude Code), `docs/STATUS.md` (tiến độ), `docs/SETUP-GUIDE.md` (cài đặt + quy trình).
