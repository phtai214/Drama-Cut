# 01 · Kiến trúc

## Sơ đồ
```
Trình duyệt (localhost:5173)  ── HTTP /api + SSE /api/events ──►  Server Node (127.0.0.1:4317)
  web/  Vite + SCSS + JS                                          server/
                                                                    ├─ ffprobe / ffmpeg   (đo, cắt frame, preview)
                                                                    ├─ whisper-cli        (SRT khi thiếu)
                                                                    ├─ claude -p          (Claude Code CLI, skill drama-ua-cut JOB mode)
                                                                    └─ builder (JS)       (plan.json → EDL + SRT + CutPlan + Report)
                                         đọc/ghi
                         ◄──────────────────────────────►  <folder video phim>/
                                                              .dramacut/   (cache + story bible + jobs)
                                                              EDL_Cuts/    (đầu ra cho Premiere)
```

## Cây thư mục repo
```
dramacut-studio/
├─ CLAUDE.md                     quy tắc cho Claude Code
├─ README.md                     cài đặt + chạy (người mới)
├─ DramaCut.command              double-click: kiểm tra máy → cài/build lần đầu → server :4317 → mở trình duyệt (F12)
├─ CaiDat.command                cài công cụ một lần (Homebrew, Node, ffmpeg, Whisper, Claude Code, model)
├─ CHANGELOG.md
├─ package.json                  scripts: dev, test, lint, e2e
├─ .claude/skills/drama-ua-cut/SKILL.md   skill nghiệp vụ, server gọi `claude -p` (JOB mode)
├─ .claude/skills/frontend-design/        skill thiết kế UI (Apache-2.0, docs/03 ưu tiên hơn)
├─ skills-src/                   bản gốc các skill (setup.sh chép vào .claude/skills/)
├─ scripts/setup.sh              kiểm tra công cụ, tải model, git init, codegraph init
├─ scripts/doctor.js             `npm run doctor`: kiểm tra máy chỉ đọc (dùng env-check), ✓/✗ + lệnh sửa (F12)
├─ .codegraph/                   index codegraph (không commit)
├─ docs/                         spec (file này), STATUS.md, SETUP-GUIDE.md, PROMPTS.md, design-refs/
├─ engine-reference/             build_cuts.py (chuẩn đối chiếu), match_outputs.py
├─ fixtures/                     dữ liệu thật để test (SRT Gold Digger, plan mẫu, EDL/SRT kỳ vọng)
├─ server/
│  ├─ src/
│  │  ├─ index.js                khởi động Express, mount routes, SSE hub
│  │  ├─ config.js               cổng, đường dẫn, settings user (~/Library/Application Support/DramaCut/settings.json)
│  │  ├─ routes/                 system.js · series.js · jobs.js · results.js · hooks.js · reports.js · media.js
│  │  ├─ services/
│  │  │  ├─ env-check.js         kiểm tra ffmpeg, ffprobe, whisper-cli, model, claude CLI + đăng nhập
│  │  │  ├─ folder-picker.js     hộp thoại chọn folder macOS (osascript)
│  │  │  ├─ scan/                quét folder: labels.js (tên → E2.1), pair-srt.js (ghép theo độ dài thoại), warnings.js, index.js
│  │  │  ├─ series-store.js      đọc/ghi .dramacut/series.json (ajv, hàng đợi theo folder)
│  │  │  ├─ series-service.js    quét + đăng ký knownSeries + sửa map + thumbnail nền
│  │  │  ├─ probe.js             ffprobe (thời lượng, fps, kích thước)
│  │  │  ├─ tool-run.js          spawn ffmpeg/whisper-cli: AbortSignal, % từ -progress, -threads 2, VideoToolbox
│  │  │  ├─ analyze/
│  │  │  │  ├─ scenes.js         scene detect (0.3, trên ảnh 144×256)
│  │  │  │  ├─ edges.js          freeze/black/silence 4s đầu + 8s cuối → headIn/tailOut (không cắt vào thoại)
│  │  │  │  ├─ contact-sheet.js  contact sheet 1 fps 12×6 + sheet quét hook, số giây vẽ bằng sharp
│  │  │  │  ├─ frame-score.js    chấm ô sheet (nét, tương phản, sáng vừa, + có mặt người) → thumbnail/poster
│  │  │  │  ├─ faces.js          nhận diện mặt từng ô sheet bằng Vision (server/tools/faces.swift, tự biên dịch; không có thì bỏ qua)
│  │  │  │  ├─ sheets.js         thumbnail + poster lúc quét (F04)
│  │  │  │  ├─ transcript.js     đọc SRT / chạy whisper-cli khi thiếu
│  │  │  │  └─ episode-file.js   đọc/ghi episodes/Ex.json, dấu vân tay cache
│  │  │  ├─ pipeline/            index.js (chạy 1 bước, bỏ qua khi cache còn), job-state.js (state.json), eta.js, smooth-pct.js (% Frame/Whisper mượt),
│  │  │  │                       plan-step.js (bước Claude: chạy skill → kiểm plan → sửa 1 lần → build nháp → result.json)
│  │  │  ├─ notify.js            thông báo macOS khi job xong (tắt được: settings.notifyDone)
│  │  │  ├─ claude-runner.js     gọi `claude -p` (stream-json), kiểm cờ, quyền ghi chỉ trong .dramacut, timeout, hủy, lưu log
│  │  │  ├─ claude-stream.js     stream-json → sự kiện (đọc/xem tập nào, ghi file, PLAN_OK/PLAN_FAIL, chưa đăng nhập)
│  │  │  ├─ plan-validate.js     kiểm plan.json theo schema + luật nghiệp vụ
│  │  │  ├─ builder/
│  │  │  │  ├─ timecode.js       frame/TC/SRT time
│  │  │  │  ├─ srt.js            parse + re-time + wrap không mồ côi
│  │  │  │  ├─ edl.js            CMX3600
│  │  │  │  ├─ report.js         scenario, CutPlan.md, Report.csv
│  │  │  │  └─ index.js          build(plan) → files
│  │  │  ├─ preview/             graph.js (lệnh ffmpeg) · index.js (cache, SSE) · ffmpeg-full.js (tìm ffmpeg có libass)
│  │  │  ├─ results/             index.js (dữ liệu Studio) · peaks.js · frame-grab.js
│  │  │  ├─ qa.js                frame tại điểm cắt, cảnh báo (F09)
│  │  │  ├─ export.js            Xuất từ Studio · export-hooks.js (chỉ hook) · export-bible.js (story bible)
│  │  │  ├─ hooks/               Hook Lab (F10): index.js (đọc/sửa hooks.json mọi job) · refs.js (ảnh ref PNG full-res, xem trước 270px) · docs.js (<V>_Hook.md, Hook_Ideas.md) · scene.js (đoán loại cảnh A/B)
│  │  │  ├─ export-rename.js     đặt tên video export, ID tăng dần
│  │  │  └─ match-outputs.js     quét ngược video export → scenario
│  │  ├─ queue.js                hàng đợi job bền (state.json), 1 bước máy một lúc + làn Claude riêng (1 Claude một lúc), tạm dừng/hủy/chạy lại/ẩn
│  │  ├─ host-guard.js · heavy-lock.js   chặn Host/Origin lạ · khe việc nặng dùng chung (F12)
│  │  ├─ store.js                đọc/ghi `.dramacut/*.json` an toàn (ghi file tạm rồi rename)
│  │  └─ schemas/                JSON Schema: series, episode, job, plan, hooks
│  └─ test/                      vitest + golden tests builder
└─ web/
   ├─ index.html
   ├─ vite.config.js             proxy /api → 4317
   └─ src/
      ├─ main.js                 khởi động, theme, i18n, router
      ├─ router.js               hash router: #/library #/wizard #/wizard/:seriesId #/queue #/queue/:jobId #/studio/:batch #/hooks #/reports #/settings
      ├─ state/                  store nhỏ (pub/sub), undo-redo.js, drafts.js (autosave localStorage)
      ├─ lib/                    api.js · sse.js · motion.js · shortcuts.js (sổ phím tắt) · commands.js (sổ lệnh ⌘K) · liquid.js · tooltip-edge.js · format.js · i18n.js · theme.js
      ├─ i18n/                   vi.json · ko.json · en.json
      ├─ components/             shell/ (sidebar, topbar, inspector) · ui/ (button, field, slider, range-dual, donut, table, toast, modal, palette, skeleton, empty-state, tabs, badge, tooltip)
      ├─ screens/                library/ · wizard/ · queue/ · studio/ · hook-lab/ · reports/ · settings/
      └─ styles/
         ├─ tokens/              _color.scss · _type.scss · _space.scss · _radius.scss · _shadow.scss · _motion.scss · _glass.scss
         ├─ themes/              _light.scss · _dark.scss · _modes.scss (glass / clean / solid)
         ├─ base/                _reset.scss · _typography.scss · _layout.scss
         ├─ components/          một file mỗi component
         ├─ screens/             một file mỗi màn hình
         └─ main.scss
```

## Dữ liệu trong folder phim
```
<folder video>/
  .dramacut/
    series.json                   thông tin phim + map tập (docs/02)
    story-bible.md                bộ nhớ truyện (skill đọc/ghi)
    episodes/E3.json              kết quả đo từng tập
    sheets/E3_1.jpg …             contact sheet 1 frame/giây (144x256, 12x6), số giây ở góc ô
    sheets/E3_h_1.jpg …           sheet quét hook theo job.hookScan (0.5 fps, 108x192, 10x8, nhãn E3@42)
    thumbs/E3.jpg, poster.jpg     thumbnail
    transcripts/E3.srt            SRT do Whisper tạo (nếu thiếu)
    jobs/<jobId>/                 job.json · state.json (hàng đợi) · analyze.log (ndjson) · plan.json · hooks.json · claude.log.ndjson (stream thô)
                                  errors.json (lỗi gửi Claude sửa) · result.json (kết quả bước Claude) · plan.prev.json · build/ (build nháp)
                                  plan.claude.json (bản Claude, giữ khi Studio sửa lần đầu, F09) · exports.json (các lần Xuất từ Studio)
                                  refs/<Ten>_E8_110.5.png (ảnh ref Hook Lab xuất, chép vào <batch>/_Refs/ khi batch đã/được xuất; F10)
    previews/<name>.<hash>.mp4    preview 540p có sub (hash theo đoạn + sub + video; F08)
    peaks/E3.json · frames/E3_<f>.jpg  sóng âm + ảnh frame cho Studio (F08)
  EDL_Cuts/<SHOW>_Batch<NN>/      đầu ra (docs/02 mục Output)
  EDL_Cuts/_archive_old_names/
```

## API (server)
| Method | Path | Việc |
|---|---|---|
| GET | /api/system/env | trạng thái ffmpeg/whisper/claude, phiên bản |
| POST | /api/system/pick-folder | mở hộp thoại macOS, trả đường dẫn |
| GET/PUT | /api/settings | editor name, ngôn ngữ, theme, display mode, density, `nextExportId` (bộ đếm ID video export chung mọi phim, F11) |
| GET | /api/series | danh sách phim đã biết (đọc settings.knownSeries) |
| GET | /api/series/folders | gợi ý folder phim trong ~/Downloads (sâu 2 cấp, ≥3 file tên theo số tập, chỉ đọc tên file; giữ 30s, `?refresh=1`) cho hộp thoại Thêm series |
| POST | /api/series/scan | {videoDir, srtDir?} → series.json (map tập, mismatch); chọn nhầm folder cha thì quét folder con có tập; thiếu srtDir thì tự tìm folder SRT cạnh bên; thêm vào knownSeries; thumbnail chạy nền (SSE series-thumbs) |
| GET | /api/series/:id | series + trạng thái phân tích từng tập |
| PUT | /api/series/:id | sửa tên, mã, loại (original/supplied); id không đổi |
| PUT | /api/series/:id/mapping | sửa map tập ↔ file ↔ srt |
| POST | /api/series/remove | {videoDir} bỏ khỏi knownSeries (không xóa file) |
| POST | /api/series/reveal | {videoDir} mở folder phim trong Finder, chỉ folder có trong knownSeries |
| POST | /api/jobs/preview | Wizard bước 4: job sẽ tạo (batch, outDir, tập đọc/xem) + ước tính, không ghi gì |
| POST | /api/jobs | tạo job từ wizard: kiểm yêu cầu (400 `VALIDATION` kèm `fields: [{step, field, code}]`), giữ số Batch/V trong series.json, ghi job.json, đưa vào hàng đợi → `{job, estimate, state}` |
| GET | /api/jobs | state của mọi job (mới nhất trên) |
| GET | /api/jobs/:id | `{state, job, logs, result}` (≤500 dòng log cuối; `result` = result.json của bước Claude hoặc null) |
| POST | /api/jobs/:id/pause · /resume · /cancel · /retry · /hide | đổi trạng thái → `{state}`; sai trạng thái → 409 `JOB_STATE`. Tạm dừng/hủy dừng ngay ffmpeg/claude đang chạy, bước đó quay về chờ. Retry: bước lỗi về chờ; job `analyzed` (trước F07) / `review` thì chạy lại cả bước Claude; job `done` không retry. Hide (F12): job xong/hủy/lỗi gắn `hidden` (Hàng đợi không hiện, dữ liệu giữ nguyên); job đang chạy → 409 |
| POST | /api/series/:id/clear-cache | xóa `episodes/` + `sheets/` (giữ transcripts, thumbs, jobs, story-bible); đang có job chạy → 409 `JOB_RUNNING` |
| GET | /api/events | SSE: `job` (cả state), `job-progress` {jobId, ep, step, pct, eta}, `job-log` {jobId, entry}, `job-done` {jobId, status}; F04 thêm series, series-scan, series-thumbs; F12 thêm `plan-saved` {jobId, rev} (tab khác đang mở Studio cùng job tự tải lại) |
| GET | /api/results/:jobId | Studio (F08): `{job, result, plan (gọn, `clips[*].path` = file gốc để player phát thẳng), timelines: [{name, kind, type, body, leadIn, len, segments, pieces, cues, summary}], episodes, rev, errors, edit}`; plan thiếu/hỏng → `timelines: []` + `buildError` |
| GET | /api/results/:jobId/peaks/:clip | sóng âm clip trong plan `{rate: 100, data: base64 0–255}`, cache `.dramacut/peaks/` |
| GET | /api/results/:jobId/frame?clip&f | JPEG 270px đúng frame `f` (fps gốc của clip), cache `.dramacut/frames/` |
| PUT | /api/results/:jobId/plan | Studio (F09): `{rev, bodies, outputs, sub}` → ghép vào plan.json (thêm clip tập mới, lần đầu chép `plan.claude.json`) → trả dữ liệu Studio mới (timeline, `rev`, `errors`, `edit`); rev cũ → 409 `PLAN_CHANGED`, job đang chạy → 409 `JOB_STATE`, sai cấu trúc → 400 |
| POST | /api/results/:jobId/plan/restore | về bản Claude (`plan.claude.json`) |
| POST | /api/results/:jobId/preview/:name | preview 540p có sub: `ready` (có file) hoặc bắt đầu render → `rendering`; SSE `preview-progress` {jobId, name, pct}, `preview-done` {jobId, name, status, file \| code}; thiếu libass → 503 `PREVIEW_NO_LIBASS` |
| GET | /api/results/:jobId/qa/:name | QA mỗi event: `{points: [{index, clip, label, recIn, recOut, fIn, fOut, issues: black-in/out, white-in/out, short, freeze-tail}]}` |
| POST | /api/results/:jobId/export/check | thư mục sẽ ghi, đã có chưa (+ gợi ý `_2`), lỗi chặn, định dạng; không ghi gì |
| POST | /api/results/:jobId/export | `{outRoot?, hooksOnly?, newFolder?}` → ghi `<gốc>/<SHOW>_BatchNN/` (hoặc `_HooksNN`) từ một lần buildPlan; lỗi chặn → 422 `EXPORT_BLOCKED`; folder có rồi → 409 `EXPORT_EXISTS` + `suggestion`; cập nhật nextV/nextBatch/nextHooks (chỉ tăng), story bible "Output đã giao", `jobs/<id>/exports.json` |
| POST | /api/results/:jobId/export/reveal | `{dir}` mở Finder, chỉ thư mục job này đã xuất |
| GET | /api/hooks | hook của mọi job done/review: `{jobs: [{jobId, title, show, batch, seriesId, createdAt, batchDir}], hooks: [...hooks.json + status/used mặc định, scene đoán cho A/B, refs[*].file, media {path, fps} cho A/B]}` (F10) |
| PUT | /api/hooks/:jobId/:hookId | `{status?, tag?, scene?, used?, order?}` (order: thứ tự trong cột, F12) ghi vào hooks.json (giữ mọi trường khác); sai → 400; job đang chạy → 409 `JOB_STATE` |
| GET | /api/hooks/:jobId/frame?ep&t | ảnh xem trước 270px của tập @ giây (thẻ, chọn lại frame) |
| POST | /api/hooks/:jobId/refs | `{hookId, index?, t?}` xuất PNG full-res (bỏ index = mọi ref của hook); `t` chọn lại trong ±3s quanh frame Claude chọn (lưu `t`, giữ `t0`), ngoài khoảng → 400 `BAD_TIME` |
| POST | /api/hooks/:jobId/docs | ghi `<V>/<V>_Hook.md` + `_Docs/<SHOW>_Hook_Ideas.md` vào batch đã xuất; chưa xuất → 409 `NOT_EXPORTED` (Xuất ở Studio tự kèm tài liệu + ảnh ref) |
| GET | /api/reports | Báo cáo (F11): `{rows, batches, quota, stats: {byFilm, byWeek}, issues}`. Dòng = Report.csv dựng lại từ plan.json của job done/review (ngày = lần xuất batch đầy đủ gần nhất) + batch cũ `<videoDir>/EDL_Cuts/*` và `<outputRoot>/<MÃ>_*` có `_Docs/*_Report.csv` (bỏ thư mục đã thuộc job). `delivered`, `hooksOnly`, `week` (ISO). Chỉ tiêu đếm creative đã giao, không tính chỉ xuất hook; ghép theo seriesId hoặc tên. File hỏng → mục `issues`, không mất cả bảng |
| GET | /api/exports/videos?dir= | video .mp4/.mov trong folder (tên, kích thước) để chọn quét ngược |
| POST | /api/exports/rename/preview | `{dir, startId?, seriesId?}` → bảng tên mới (sort tự nhiên bỏ `_`, ffprobe làm tròn giây, ID từ `startId` hoặc `settings.nextExportId`, editor, ddmmyy), trạng thái `ok/conflict/error/named`, `token`; không ghi gì. Thiếu editor → 400 `NO_EDITOR`, thiếu ID → 400 `NO_START_ID` |
| POST | /api/exports/rename | `{dir, startId?, token, seriesId?}` → tính lại xem trước (folder đổi → 409 `PREVIEW_STALE`), đổi không ghi đè (link rồi xóa tên cũ), `nextExportId` chỉ tăng, lịch sử `export-renames.json`, story bible mục "File export đã đặt tên" |
| GET | /api/exports/renames | lịch sử đổi tên (mới trước, ≤200) |
| POST | /api/exports/renames/:id/undo | trả tên cũ (không ghi đè); bộ đếm lùi lại khi đây là lần mới nhất và chưa ai dùng ID mới; lần hai → 409 `ALREADY_UNDONE` |
| POST | /api/exports/renames/:id/reveal | mở folder của lần đổi tên trong Finder (chỉ folder có trong lịch sử) |
| POST | /api/exports/match | `{seriesId, files[], timer}` → bản ghi quét `matches/<id>.json`, chạy nền lần lượt; SSE `match-progress` {id, pct, stage, file?, label?}, `match-done` {id, status} |
| GET | /api/exports/matches · /api/exports/match/:id | các lần quét (≤50) / một lần quét: `videos[*].segments [{label, t0, t1, src0, src1, role}]`, `scenario`, `type`, `aiLen`, `payoff`, `bodyEps`, `endCard`, `auto` (vai trò máy tính) |
| POST | /api/exports/match/:id/cancel | hủy lần quét đang chạy |
| PUT | /api/exports/match/:id/videos/:i | sửa tay `{roles?, scenario?, timer?, reset?}` → scenario tính lại; `scenarioManual` thắng chữ máy; đang chạy → 409 |
| GET | /api/media?path=… | stream file (Range) cho video/ảnh, chỉ trong folder đã đăng ký |

## Gọi Claude Code (claude-runner.js, F07)
- Bước Claude là task cuối hàng của job (`{ep: null, step: 'claude'}`), chỉ chạy khi mọi bước máy xong không lỗi. Trước khi gọi: `env-check` (refresh) phải thấy `claude` đã cài + đã đăng nhập, không thì bước lỗi `CLAUDE_MISSING` / `CLAUDE_LOGIN` (màn Hàng đợi chỉ sang Cài đặt), không tốn token.
- Cờ đọc từ `claude --help` (cache theo lần chạy server); thiếu cờ bắt buộc → `CLAUDE_FLAGS`. Lệnh (Claude Code 2.1.316):
  `claude -p "<prompt>" --output-format stream-json --verbose --add-dir "<.dramacut>" --permission-mode default --allowedTools Read Glob Grep --settings '{"permissions":{"allow":["Write(//<.dramacut>/**)","Edit(//<.dramacut>/**)"]}}' --disallowedTools Bash WebFetch WebSearch --strict-mcp-config --max-turns <settings.claudeMaxTurns, mặc định 120>`
  Luật ghi đi qua `--settings` từ F12: `--allowedTools` tách chuỗi sai khi đường dẫn có `) ` (vd. `Video(영상) Batch`) và Claude bị từ chối ghi (đã thử thật 05/11/2026; `--settings` cho ghi trong `.dramacut`, vẫn chặn ghi ra ngoài). CLI không có cờ `--settings` thì quay về `--allowedTools`.
  với `cwd` = thư mục repo (để nạp `.claude/skills/drama-ua-cut`). Spawn không qua shell.
- **Chỉ ghi trong `.dramacut/`**: `--add-dir` là `.dramacut` (Claude không cần đọc video), luật Write/Edit giới hạn đường dẫn (ký tự glob như `[실사]` được escape; cấp cả dạng Unicode NFC lẫn NFD vì tên thư mục chữ Hàn trên macOS là NFD còn Claude ghi NFC), `permission-mode default` ở `-p` nên mọi ghi ngoài luật bị từ chối (đã thử: ghi vào cwd → `permission_denials`). `--max-turns` không có trong help nhưng vẫn nhận (đã thử: `error_max_turns`). Trần 120 (Trace chốt 03/11/2026, spec ghi 60): job thật 4 video đã dùng ~49 lượt.
- Prompt: `"/drama-ua-cut JOB <job.json>"`. Skill ghi `plan.json`, `hooks.json`, cập nhật `story-bible.md`, in dòng cuối `PLAN_OK <path>` (hoặc `PLAN_FAIL <lý do>` → job "cần xem"). Plan của lần trước đổi tên `plan.prev.json` trước khi chạy để không kiểm nhầm.
- Stream-json lưu thô vào `claude.log.ndjson`; sự kiện gọn (Claude đọc `episodes/E5.json`, xem `sheets/E5_*.jpg`, ghi file, câu nói) thành log `claude-read|claude-view|claude-write|claude-say` và chấm Claude từng tập. Timeout `settings.claudeTimeoutMin` (mặc định 15): SIGTERM, 5s sau SIGKILL. Tạm dừng/hủy dừng tiến trình ngay.
- Sau khi xong: `validatePlan(plan, {request: job.request})`. Mục `level: 'warning'` chỉ là nhắc. Có lỗi chặn → `errors.json` + chạy lại **1 lần** `"/drama-ua-cut JOB <job.json> FIX <errors.json>"`. Vẫn lỗi → job `review` (cần xem). Đạt → `buildPlan` theo `request.formats` vào `jobs/<id>/build/` (chưa ghi thư mục xuất; xuất thật ở F09), `result.json` ghi summary, cảnh báo, `CLIPPED`.

## Công cụ ngoài cần cài (README hướng dẫn)
`brew install ffmpeg whisper-cpp`, model `ggml-large-v3-turbo.bin` (tải một lần), Node 22, Claude Code (`npm i -g @anthropic-ai/claude-code`, đăng nhập tài khoản Team). Feature F02 kiểm tra và hướng dẫn trong màn Cài đặt.

## Hiệu năng
- Hàng đợi chạy **1 bước máy một lúc** (bước Claude ở làn riêng, chạy song song bước máy của job khác; F12), ffmpeg `-threads 2` đặt **trước `-i`** (giới hạn cả phần giải mã) + `-filter_threads 2`, giải mã bằng VideoToolbox trên macOS, sharp 2 luồng. Đo trên Gold Digger E1–E4 (5,2 phút video): 82s, CPU trung bình ~40%; chạy lần 2 lấy từ cache gần như tức thì. Whisper (`-t` = `settings.whisperThreads`, mặc định 4) chỉ chạy khi thiếu SRT, ~30s mỗi phút video.
- Contact sheet nhỏ (144x256). Preview 540p, CRF 30, x264 veryfast 2 luồng: 4 phút ~14s (JEM thật). Burn sub cần ffmpeg có libass (`brew install ffmpeg-full`, keg-only, pipeline vẫn dùng `ffmpeg`).
- Web: kính (`backdrop-filter`) tối đa 2 lớp chồng; không đặt kính lên video đang phát.

## Bảo mật + chạy một cổng (F12)
- `server/src/host-guard.js` chạy trước mọi route: `Host` phải là `127.0.0.1` / `localhost` / `[::1]` (cổng nào cũng được) → chống DNS rebinding; có `Origin` thì cũng phải là máy này → chống trang web lạ gọi API (CSRF). Sai → 403 `BAD_HOST` / `BAD_ORIGIN`.
- Có `dist/web` (`npm run build`) thì server phục vụ luôn giao diện ở `http://127.0.0.1:4317` (DramaCut.command, `npm start`); dev vẫn dùng Vite :5173 proxy `/api`.
- `server/src/heavy-lock.js`: một khe "việc nặng" FIFO dùng chung: bước máy của hàng đợi (ffmpeg, Whisper), render Bản kiểm, quét ngược. Bước Claude không vào khe.
- Validator nhận `series` (`readJobSeries(job)`): tập nhánh vào body / hook A → `branch-episode`; thứ tự tập theo map của series. QA (F09) thêm `freeze-in` / `freeze-out` (hai frame liền kề sai khác < 1.2/255), lần QA mới của cùng timeline hủy lần cũ (`QA_SUPERSEDED`).
