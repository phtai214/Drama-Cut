# Kế hoạch F19 · Section Hook AI riêng, nhiều model (Claude + ChatGPT + Gemini)

Trạng thái: **bản nháp, chờ Trace duyệt** (17/12/2026). Chưa code.
Phác thảo giao diện: `docs/design-refs/F19-ai-hooks-sketch.html` (mở bằng trình duyệt, có nút Sáng/Tối).
Danh sách việc: `tasks/F19-todo.md` (không ghi đè `tasks/todo.md` vì còn 2 mục kiểm tra của F18 chưa tick).

## Vấn đề hiện tại (đã soát code)
- Ý tưởng hook AI (loại C) chỉ sinh ra **bên trong job**: `activeTasks()` ở `server/src/services/jobs/claude-tasks.js:37` chỉ chạy việc `ai` khi `ratio.C > 0`, và chế độ **chỉ xuất hook** (`mode: 'hooks'`) trả về `['hooks']`, nên không bao giờ có hook AI.
- Xưởng hook AI (F16, `server/src/services/hookgen/`) bám vào `jobId + hookId` của một hook C có sẵn trong `hooks.json` (`ctx()` báo `NOT_AI_HOOK` nếu không phải C). Không có job có hook C thì không vào được.
- Chỉ có Claude (`claude-runner.js`). Không có ChatGPT, Gemini.
- Dữ liệu phân tích đã có sẵn theo **phim**, không theo job: `.dramacut/episodes/<Ex>.json` (cues, summary, beats, sheets, thumb), `.dramacut/story-bible.md`. Đây là nguyên liệu cho section mới.

## Mục tiêu
Một màn riêng **Hook AI** (`#/ai-hooks`, `#/ai-hooks/:seriesId`): chọn phim đã phân tích → gửi cùng một gói ngữ cảnh cho nhiều model song song → so ý tưởng cạnh nhau → cho các model chấm chéo → chọn, tinh chỉnh bằng chat → xuất brief hoặc chuyển sang Xưởng gen Higgsfield (F16). Không cần tạo job, không phụ thuộc chế độ xuất.

## Quyết định kiến trúc
1. **Dùng gói thuê bao qua CLI chính chủ, không dùng API key**, giống cách tool đang gọi `claude`:
   - Claude: `claude` CLI (đã có, `claude-runner.js`).
   - ChatGPT: **Codex CLI** `codex exec --json -m <model> -i <ảnh> --skip-git-repo-check`, đăng nhập bằng tài khoản ChatGPT (máy này đã có: `codex-cli 0.167.0`, "Logged in using ChatGPT"). Lượt dùng tính vào gói ChatGPT Pro.
   - Gemini: **Gemini CLI** `@google/gemini-cli` (bản mới nhất 0.74.0, **máy chưa cài**), đăng nhập "Login with Google" bằng tài khoản có Google AI Pro.
   - Không tự động hóa giao diện web chatgpt.com / gemini.google.com: dễ vỡ và trái điều khoản. Tool không đọc hay lưu token của các CLI; kiểm đăng nhập bằng lệnh trạng thái của chính CLI.
2. **Lớp provider chung** `server/src/services/llm/`: mỗi provider một file, cùng giao diện `run({ prompt, images, model, effort, resume, signal, onDelta }) → { text, sessionId, usage }`. Cờ CLI dò bằng `--help` như `claude-runner` (đổi bản CLI không làm vỡ ngầm). Cờ cụ thể của `codex`/`gemini` kiểm lại bằng tài liệu chính thức lúc làm T2/T3.
3. **Một gói ngữ cảnh cho mọi model** (`ai-hooks/context.js`) để so công bằng: story bible, tóm tắt + beats từng tập, sub rút gọn trong khoảng tập chọn, 8–12 ảnh contact sheet chọn lọc, luật hook từ skill `drama-ua-cut`. Có giới hạn độ dài; inspector hiện đúng những gì được gửi.
4. **Một schema ý tưởng chung** (`schemas/ai-idea.schema.json`), trùng các trường hook C đang dùng (`title, tag, kind: fight|kiss|sexy, idea, startFrame, beats, refs[{who, ep, t}], cliffLink, videoPrompt`). Model trả JSON trong khối ```json như `reply.js` đang làm; sai schema thì hỏi lại 1 lần, vẫn sai thì báo lỗi trên cột đó, cột khác chạy tiếp.
5. **Lưu theo phim**: `<series>/.dramacut/ai-hooks/<sessionId>.json` (ngữ cảnh đã chọn, các lượt, ý tưởng, điểm chéo, đã chọn). Ghi nguyên tử bằng `store.js`. Không động vào `hooks.json` của job.
6. **Chạy song song có giới hạn**: mỗi provider 1 lượt cùng lúc; tiến độ + chữ chạy dần qua SSE (`aihooks:*`), hủy được từng cột.
7. **Phân tích không cần Claude**: phim chưa phân tích thì cho chạy riêng các bước `measure / frame / speech` (đã có trong pipeline) qua một chế độ job mới `mode: 'analyze'` không có bước Claude. Đây là phần "phân tích folder xong rồi mới lên ý tưởng".
8. **Nối sang Xưởng gen (F16)**: ý tưởng đã chọn → tạo hook C "rời" (gắn `seriesId`, không gắn job) để mở Xưởng hook AI sẵn có (ảnh ref nhân vật, Higgsfield, chấm Virality, xuất). Làm ở Phần 3 vì phải nới `ctx()` của hookgen.

## Phạm vi
- Làm: màn Hook AI, 3 provider, song đấu, chấm chéo, chat tinh chỉnh 1 model, xuất brief `.md` + PNG ref, chế độ phân tích không Claude, nối sang Xưởng gen.
- Không làm: gen ảnh/video bằng Gemini/ChatGPT (Imagen, Sora…), đổi luồng job cũ, sửa skill `drama-ua-cut`.

## Rủi ro
| Rủi ro | Mức | Cách xử lý |
|---|---|---|
| Cờ CLI `codex`/`gemini` đổi giữa các bản | Cao | Dò `--help` khi chạy, test với CLI giả (như `fixtures/claude/fake-claude.js`), lỗi rõ "cần cập nhật CLI" |
| Gói thuê bao có giới hạn lượt / bị chặn tạm | Trung bình | Bắt lỗi rate limit, hiện trên cột, các model khác chạy tiếp; đếm lượt trong inspector |
| Gemini CLI chỉ đọc ảnh qua `@đường-dẫn` trong thư mục cho phép | Trung bình | Chép ảnh chọn lọc vào thư mục tạm của phiên, chạy CLI với `cwd` đó |
| Model trả JSON sai schema | Trung bình | Hỏi lại 1 lần, rồi báo lỗi cột; giữ chữ thô để xem |
| Mỗi editor trong team phải tự đăng nhập 2 CLI mới | Thấp | Thêm vào `CaiDat.command` + `docs/TEAM.md`, màn Cài đặt có nút "Đăng nhập" mở Terminal |
| Codex CLI chạy được lệnh shell | Trung bình | Luôn `--sandbox read-only`, `cwd` là thư mục tạm, prompt chỉ yêu cầu viết chữ |

## Câu hỏi cần Trace chốt
1. Cho phép cài Gemini CLI (`npm i -g @google/gemini-cli`) và tự đăng nhập bằng tài khoản Google AI Pro trên máy này (và máy team)?
2. Model mặc định từng hãng: Claude Opus · high, ChatGPT `gpt-5` (hoặc bản mới nhất Codex có) · high, Gemini Pro mới nhất. Có đúng ý không?
3. Phần 3 (nối sang Xưởng gen Higgsfield) làm luôn trong F19 hay tách F20?
4. Ngữ cảnh mặc định: khoảng tập miễn phí của phim (như body) hay cả phim?
