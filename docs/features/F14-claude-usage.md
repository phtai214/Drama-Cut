# F14 · Giảm usage Claude cho job

> Trace báo 06/11/2026: mỗi phim tốn ~20% quota Claude, làm bằng Cowork chỉ ~10%, team phàn nàn. Kế hoạch đã duyệt.

## Vì sao tốn (đo thật JEM Batch02, `claude.log.ndjson`)
- Model Opus (tool không truyền `--model`), ~4,95 USD giá niêm yết; 5,4M token đọc cache, 75k output.
- `episodesToRead` = cả 40 tập, trong khi body E1–E9 và hook E15–E26.
- Claude đọc nguyên `episodes/*.json` (JSON thô), grep 24 lần, Edit 40 file để ghi summary, mở subagent, hẹn giờ.
- Context ~250k token mỗi lượt, mỗi lượt đọc lại toàn bộ.

## Làm
1. **Model**: Cài đặt › Công cụ › "Model cho job": Sonnet (mặc định) · Opus. Lượt FIX luôn Sonnet, effort `low`; lượt JOB effort `medium`. Cờ chỉ thêm khi `claude --help` có.
2. **Phạm vi đọc**: `episodesToRead` = khoảng body ∪ khoảng hook, ±1 tập đệm (`jobs/episodes.js` `padded`). Máy cũng chỉ đo các tập này.
3. **Digest** (`jobs/digest.js` → `<jobDir>/digest.md`): request + mỗi tập (file, srt, frames, fps, realtime, headIn/tailOut, summary, beats, shots làm tròn 0,1s bỏ trùng, cửa sổ đứng hình/đen/lặng, sheets, cues một dòng). Tập chưa có summary được liệt kê; Claude ghi một file `summaries.json`, server gộp vào `episodes/*.json` (`mergeSummaries`), lần sau dùng lại.
4. **Prompt gọn**: `.claude/skills/drama-ua-cut/JOB.md` (~90 dòng: luật cứng, luật hook, schema plan/hooks, FIX) nạp bằng `--append-system-prompt`; prompt `JOB job=<job.json> digest=<digest.md> jobDir=<dir> [FIX <errors.json>]`. Không còn nạp cả SKILL.md 44 KB. Thiếu JOB.md thì gọi `/drama-ua-cut JOB` như cũ. SKILL.md giữ nguyên cho Cowork/chạy tay (thêm ghi chú trỏ tới JOB.md).
5. **Tool**: chỉ `Read` + Write/Edit trong `.dramacut/`; chặn `Bash, WebFetch, WebSearch, Agent, Task, Glob, Grep, ScheduleWakeup, TodoWrite, NotebookEdit`.
6. **Đo**: sự kiện `result` đọc `modelUsage` (token vào/ra/cache) → `result.json.attempts[*].usage` + `model`. Hàng đợi › Inspector job hiện Model · Token · Giá niêm yết.

## Không làm (để sau nếu cần)
- `--max-turns` giữ 120 (chỉ là trần an toàn; turn thừa đã bị chặn bởi tool + digest).
- Ước tính usage trước khi tạo job ở bước Xem lại.

## Nghiệm thu
- [ ] Chạy thật trên bản sao JEM Batch02: plan đạt (lần đầu hoặc sau 1 FIX), token/giá ≤ 1/3 lần trước.
- [ ] Golden không đổi; unit test digest, phạm vi đọc, cờ CLI, usage.
