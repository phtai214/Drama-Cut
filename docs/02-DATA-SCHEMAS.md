# 02 · Dữ liệu và định dạng file

Mọi thời gian trong JSON là **giây nguồn** (float, 2–3 số lẻ) trừ khi ghi khác. Label tập dạng `"E1"`, `"E2.1"`. JSON Schema đặt ở `server/src/schemas/`, validate ở mọi chỗ đọc/ghi.

## series.json (`.dramacut/series.json`)
```json
{
  "id": "gd", "title": "Mistaken for a Gold Digger", "code": "GD",
  "kind": "original",                       // original | supplied
  "videoDir": "/Users/…/Video(영상)", "srtDir": "/Users/…/SRT", "srtLang": "en",   // F18: ngôn ngữ SRT gốc (en|ja|ko|zh|null), nhận lúc quét
  "seqFps": [24, 1],
  "editor": "trace",
  "nextV": 7, "nextBatch": 3, "nextHooks": 1,   // POST /api/jobs giữ chỗ (nextExportId chuyển sang settings, F11)
  "episodes": [
    { "label": "E1", "n": 1, "file": "1.mp4", "srt": "1.srt", "dur": 87.40,
      "fps": [24000, 1001], "w": 1080, "h": 1920,
      "branch": false,                       // true = nhánh bad ending, loại khỏi body (user đánh dấu)
      "realtime": false,                     // lệch > 1.1 lần seqFps (50/60 trong 24, 25 trong 30): builder giữ thời gian thật, không Interpret
      "thumb": "thumbs/1.jpg",               // 144x256, frame ở 40% tập (F04, tạm tới F06)
      "size": 172407180, "mtimeMs": 1783876116000,   // file không đổi thì quét lại không đo lại
      "labelManual": false, "srtManual": false,       // user sửa tay: quét lại giữ nguyên
      "warn": [],                            // unlabeled | dup-number | probe-failed | no-srt | name-mismatch | srt-too-long | fps-differs | fps-realtime
      "status": { "probe": true, "scenes": false, "edges": false, "sheets": false, "transcript": "srt", "understood": false } }   // transcript: srt | whisper | ocr
  ],
  "srtFiles": [ { "file": "2_2.srt", "label": "E2.2", "lastEnd": 86.377 } ],   // mọi SRT trong srtDir + câu thoại cuối
  "orphanSrts": [],                          // SRT không ghép với tập nào
  "subSource": "srt",                        // F20: "burned" = sub in sẵn trong hình (OCR, không SRT, không Whisper); thiếu = "srt"
  "subSourceManual": false,                  // editor chọn ở Wizard bước 1: quét lại không tự đổi
  "subGuess": { "burned": true, "hits": 10, "samples": 32, "at": "…" },   // gợi ý lúc quét (2 tập × 16 khung, ≥ 4 khung có chữ)
  "poster": "thumbs/poster.jpg", "scannedAt": "2026-11-02T16:48:43.881Z", "version": 1
}
```
- Nhãn từ tên file: `1`→E1, `2_`/`2_0`→E2, `2_A`/`2_1`→E2.1, `2_B`/`2_2`→E2.2 (bỏ tiền tố E/EP/Episode, số 0 đầu). Tên khác (`trailer`, `1_eng`) không có nhãn.
- Ghép SRT: theo số tập; trong một nhóm cùng số thử mọi cách ghép, chọn cách mà câu thoại cuối không vượt thời lượng video quá 1s (Gold Digger: `2_A.mp4` ↔ `2_2.srt`, `2_B.mp4` ↔ `2_1.srt`), hòa thì ưu tiên đúng nhãn. `name-mismatch` khi nhãn đọc từ tên SRT khác nhãn tập. `seqFps` = fps nhiều tập nhất. Schema: `server/src/schemas/series.schema.json`.

## episodes/E3.json
```json
{
  "label": "E3", "file": "3.mp4", "dur": 133.07, "fps": [24000, 1001],
  "frames": 3190,                            // ffprobe -count_packets → clips[*].frames của plan
  "scenes": [5.01, 6.46, 8.47],              // điểm đổi shot (giây), từ scene detect 0.3
  "edges": {
    "headIn": 0.0,                           // IN đề xuất sau màn đen/flash/recap
    "tailOut": 132.95,                       // OUT đề xuất trước freeze/đen/lặng
    "freeze": [[131.2, 133.07]], "black": [], "silence": [[130.8, 133.0]]
  },
  "sheets": ["sheets/E3_1.jpg", "sheets/E3_2.jpg"],     // 1 fps, ô thứ i = giây (trang-1)*72 + i, số giây ghi ở góc
  "hookSheets": { "key": "<vân tay>|<spec>", "files": ["sheets/E3_h_1.jpg"] },   // chỉ tập trong job.hookScan
  "thumb": "thumbs/3.jpg", "thumbAt": 63,    // frame đẹp nhất trong 20–70% tập (frame-score.js)
  "transcript": "srt", "srtFile": "/…/Subtitle(자막[srt])/3.srt",   // whisper: "transcripts/E3.srt"; ocr (F20): "<cache>/transcripts/E3.ocr.srt"
  "cues": [{ "s": 3.753, "e": 5.005, "t": "Not here either." }],
  "summary": "Marcus tìm sếp; Sophia băng bó vết thương; Victoria xé áo Sophia.",   // Claude điền
  "beats": [                                                                          // Claude điền
    { "t": 112.8, "end": 126.3, "kind": "payoff", "score": 9, "desc": "Victoria xé áo Sophia" },
    { "t": 128.6, "end": 133.0, "kind": "cliff",  "score": 8, "desc": "Someone please help me" }
  ]
}
```
`kind`: `hook` | `payoff` | `cliff` | `dead` (đoạn dư nên bỏ) | `recap` | `flashback` (F17: hồi tưởng, giữ trong body).
- `cache`: `{ measure|frame|hook|cues: { v, key } }`. `key` = `size:mtime` của video (cues từ SRT: của file SRT). Bước nào có `v` = `STEP_VERSION` hiện tại, đúng `key` và file ảnh/SRT còn đủ thì hàng đợi bỏ qua. Schema: `server/src/schemas/episode.schema.json`.
- `headIn`/`tailOut`: gộp đen + đứng hình + lặng chạm mép đầu/cuối, kẹp theo cue đầu/cuối để không cắt vào thoại.
- F17: digest in `shots` 2 số lẻ và dòng `quiet:` = khoảng không thoại ≥ 2s giữa hai câu (trong headIn–tailOut), tính từ `cues` (`cuts/segments.js` `quietGaps`); phim luôn có nhạc nền nên không đo bằng âm lượng. Claude giữ các đoạn này trong body.

## state.json (`.dramacut/jobs/<jobId>/state.json`), hàng đợi ghi
```json
{
  "version": 1, "jobId": "2026-11-03_GD_b04", "seriesId": "mgd", "title": "Mistaken for a Gold Digger",
  "show": "GD", "batch": "Batch04", "mode": "full", "createdAt": "…",
  "status": "running",                      // queued | running | paused | canceled | error | done (plan đạt, đã build nháp) | review (plan cần xem) | analyzed (job trước F07: máy xong, chưa chạy Claude)
  "startedAt": "…", "finishedAt": null, "eta": 96,   // giây còn lại
  "claude": { "status": "done", "pct": 1, "ms": 412000, "error": null, "code": null, "outcome": "done" },
  "subs": { "status": "running", "pct": 0.63, "ms": null, "error": null },   // F18: Dịch sub cả job (na khi job không chọn ngôn ngữ); lỗi không làm job thành error   // bước Claude cả job; code: CLAUDE_LOGIN | CLAUDE_MISSING | CLAUDE_FLAGS | CLAUDE_TIMEOUT | CLAUDE_FAILED | CLAUDE_NO_PLAN; outcome: done | review
  "tasks": [{ "ep": "E1", "step": "speech" }, "…", { "ep": "E1", "step": "measure" }, { "ep": "E1", "step": "frame" }, { "ep": null, "step": "claude" }],
  "episodes": [{
    "label": "E1", "dur": 87.38, "srt": true, "view": true,
    "steps": {                              // pending | running | done | cached | error | na (không cần)
      "measure": { "status": "done", "pct": 1, "ms": 9120, "error": null },
      "frame": { "status": "running", "pct": 0.42, "ms": null, "error": null },
      "speech": { "status": "done", "pct": 1, "ms": 12, "error": null },
      "claude": { "status": "done", "pct": 1, "ms": null, "error": null }      // Claude đã đọc/xem tập này (running = đang xem); theo state.claude khi xong/lỗi
    }
  }]
}
```
- Thứ tự `tasks` theo spec F06: đọc SRT mọi tập → Đo + Frame các tập `episodesToView` → Whisper cho tập thiếu SRT.
- Khởi động server: job `running` về `queued`, bước `running` về `pending`, chạy tiếp. Job có `job.json` mà chưa có `state.json` (tạo trước F06) hiện ở trạng thái `paused`, không tự chạy. State trước F07 (Claude `waiting`) được thêm `claude` + task Claude; job `analyzed` giữ nguyên tới khi user bấm "Lên plan với Claude".
- `analyze.log` thêm mã của bước Claude: `claude-read` | `claude-view` | `claude-write` | `claude-say` | `claude-fix` | `built`; `finished` có note `done` | `review` | `error` | `analyzed`.

## result.json (`.dramacut/jobs/<jobId>/result.json`), bước Claude ghi (F07)
```json
{
  "version": 1, "status": "done",          // done | review
  "at": "…",
  "attempts": [{ "kind": "job", "subtype": "success", "ok": true, "turns": 41, "costUsd": 1.9, "ms": 409000,
                 "marker": { "ok": true, "path": "…/plan.json" }, "denials": [] }],   // kind: job | fix
  "errors": [],                            // validatePlan cuối (gồm mục level 'warning')
  "reason": "…",                           // review do PLAN_FAIL
  "buildError": "…",                       // review do builder từ chối plan
  "summary": [], "warnings": [], "clipped": ["GD_V7_E3-7: CLIPPED '…' 3.mp4@25.7"], "files": ["GD_B1/GD_B1.xml", "…"]
}
```
- `errors.json` (gửi Claude khi FIX): `{ errors: [lỗi chặn], text: formatErrors(...) }`.
- `analyze.log` cạnh bên: mỗi dòng `{ t, ep, step, code, note }`, `code`: queued | start | done | cached | error | stopped | paused | resumed | canceled | retry | finished.

## job.json (`.dramacut/jobs/<jobId>/job.json`), do wizard tạo
```json
{
  "version": 1,
  "jobId": "2026-11-03_GD_b04", "createdAt": "2026-11-03T02:12:00.000Z",
  "seriesId": "mgd",
  "seriesDir": "/Users/…/Video(영상)", "cacheDir": "/Users/…/Video(영상)/.dramacut",
  "outDir": "/Users/…/Downloads/claude_output/GD_Batch04",   // chỉ xuất hook: …/GD_Hooks01
  "show": "GD", "batch": "Batch04", "nextV": 7, "seqFps": [24, 1],
  "subSource": "burned",                     // F20, chỉ có khi phim sub cứng: request.formats đã bỏ "srt", subLangs rỗng
  "request": {
    "mode": "full",                         // full | hooks (chỉ xuất hook: không body, không loại C)
    "count": 4, "ratio": { "A": 2, "B": 1, "C": 1 },
    "bodies": [                             // body theo loại hook (09/11/2026, body-plan.js): mỗi body một loại A/B/C,
      { "name": "B1", "type": "A", "min": 225, "max": 255, "outputs": 2, "range": ["E1", "E6"] },
      { "name": "B2", "type": "B", "min": 225, "max": 255, "outputs": 1, "range": null },
      { "name": "B3", "type": "C", "min": 225, "max": 255, "outputs": 1, "range": null }
    ],                                      // mặc định mỗi loại một body; range null = Claude tự chọn trong bodyRange; mode hooks: []
                                            // tổng outputs các body loại t = ratio[t]; job cũ không có type/range
    "bodyRange": ["E1", "E10"], "hookRange": ["E12", "E15"],   // hookRange null khi không có loại B
    "aiHookLen": 10, "timer": true,         // mode hooks: aiHookLen 0
    "sub": { "maxChars": 32, "singleLine": false },
    "intensityMax": "hot",                  // romance | hot | very hot
    "formats": ["xml", "srt"],              // mặc định settings.exportFormats, đổi theo job
    "subLangs": ["ja", "ko", "zh"],         // F18, không bắt buộc: sub dịch thêm (en|ja|ko|zh); có thì kèm "subsClaude": { model, effort }
    "notes": "ghi chú tự do của user",
    "claude": {                             // F15, không bắt buộc (job cũ không có → lấy settings.claudeTasks)
      "hooks": { "model": "sonnet", "effort": "medium" },   // model: fable | opus | sonnet | haiku
      "body": { "model": "sonnet", "effort": "low" },       // effort: low | medium | high | xhigh | max
      "ai": { "model": "haiku", "effort": "medium" }        // việc liền nhau cùng cấu hình chạy chung 1 lượt
    }
  },
  "episodesToRead": ["E1", "…", "E30"],     // đọc SRT (chữ): mọi tập dùng được (bỏ nhánh phụ)
  "episodesToView": ["E1", "…", "E10", "E12", "…", "E15"],   // contact sheet: body ∪ hook (mode hooks: = hookScan.episodes); F18: body = hợp khoảng tập riêng của các body khi body nào cũng đã kéo khoảng, còn body Tự động thì cả bodyRange
  "hookScan": {                             // luật hook A/B 03/11/2026: Claude quét sheet trước khi chọn hook
    "episodes": ["E1", "…", "E10", "E12", "…", "E15"],       // A>0: khoảng body; B>0: khoảng trả phí
    "sheet": { "fps": 0.5, "w": 108, "h": 192, "tile": [10, 8] }
  }
}
```
- Schema: `server/src/schemas/job.schema.json`. Số Batch/Hooks = max(`series.nextBatch`/`nextHooks`, folder `<SHOW>_BatchNN` lớn nhất đã có trong thư mục xuất + 1), giữ chỗ ngay khi tạo job (job hủy để lại số trống). `nextV` giữ chỗ `count` số V (mode hooks không giữ).
- `outRoot` (tùy chọn, trong body POST): thư mục xuất riêng cho batch này, mặc định `settings.outputRoot`.

## plan.json, do Claude (skill JOB mode) ghi, builder đọc
Trùng schema của `engine-reference/build_cuts.py`, thêm vài trường mô tả:
```json
{
  "show": "GD", "fps": [24, 1], "outdir": "<outDir>", "timer": true,
  "body_min": 210, "body_max": 360,
  "afade": 0,                              // F17: fade âm thanh (frame sequence) ở mỗi điểm cắt trong XML; mặc định 0 = tắt (chưa ổn trong Premiere)
  "sub": { "max_chars": 32, "single_line": false },
  "clips": { "3.mp4": { "srt": "<abs>/3.srt", "dur": 133.07, "label": "E3", "fps": [24000, 1001] } },
  "bodies": {
    "B1": [["3.mp4", 25.74, 34.15], ["3.mp4", 37.08, 59.14]],
    "B2": [["5.mp4", 0.0, 8.30]]
  },
  "outputs": [
    { "name": "GD_V7_E3-7", "type": "A", "body": "B1",
      "hook": { "segments": [["3.mp4", 112.8, 126.3]], "desc": "Payoff E3: Victoria xé áo" },
      "cliff": "E7: Sophia chìm dưới hồ", "notes": ["bỏ cảnh biển E3 22.1–25.7"] },
    { "name": "GD_V9_E5-9", "type": "C", "body": "B2",
      "hook": { "ai_len": 10, "desc": "AI: phòng y tế, Victoria mở cửa", "hookId": "h3" } }
  ],
  "assumptions": ["…điều Claude tự quyết khi không hỏi được user…"],
  "edgeTrims": { "E7": { "tailOut": 92.40, "why": "freeze 92.4–92.46" } }
}
```

## hooks.json
```json
[
  { "hookId": "h3", "output": "GD_V9_E5-9", "type": "C", "tag": "hot", "status": "idea",
    "title": "Giường phòng y tế lúc tàu chòng chành", "cliffLink": "E9 bình hoa rơi",
    "idea": "…", "startFrame": "…", "beats": ["0–3s …", "3–5s …"], "overlay": "",
    "prompt": "@Image1 = … (EN)", "negative": "…",
    "refs": [ { "who": "Sophia", "ep": "E8", "t": 110.5 }, { "who": "location: medical bay", "ep": "E8", "t": 108.5 } ] },
  { "hookId": "a1", "output": "GD_V7_E3-7", "type": "A", "source": { "ep": "E3", "t": 112.8, "end": 126.3 }, "why": "…" }
]
```
- Schema `server/src/schemas/hooks.schema.json`. Claude ghi; Hook Lab (F10) chỉ sửa: `status` (`idea` | `gen` | `done`, thiếu = `idea`), `tag` (chỉ C: `romance` | `hot` | `very hot`), `used` (đã dùng), `order` (thứ tự trong cột Kanban, F12), `scene` (chỉ A/B: `kiss` | `fight` | `sexy` | `rescue` | `slap` | `caught` | `other`; từ F12 skill ghi sẵn, job cũ thiếu thì tool đoán từ `why`), và `refs[*].t` khi chọn lại frame (lần đầu chọn lại lưu `t0` = giây Claude chọn, khoảng chọn luôn ±3s quanh `t0`).
- Tên ảnh ref: `<who không dấu, ≤4 từ>_<ep>_<giây>.png` (`Jared (mặt nạ bạc…)` @ E2 64 → `Jared_mat_na_bac_E2_64.png`).
- F16 bỏ Kanban: `order` vẫn đọc được nhưng UI không ghi nữa. `status` tự đổi: bắt đầu gen → `gen`, xuất hook AI → `done` + `used: true`.

## Xưởng hook AI (F16): `.dramacut/jobs/<jobId>/hookgen/<hookId>/session.json`
```json
{ "version": 1, "jobId": "2026-11-03_JEM_b02", "hookId": "c1", "stage": "image",
  "claude": { "sessionId": "<id claude --resume>", "model": "sonnet", "effort": "medium" },
  "messages": [ { "id": "m1", "role": "user", "text": "…", "at": "…" },
                { "id": "m2", "role": "assistant", "text": "…", "options": ["o1"], "model": "sonnet", "effort": "medium", "error": null } ],
  "options": [ { "id": "brief", "from": "brief", "title": "…", "idea": "…", "beats": [], "imagePrompt": "…", "videoPrompt": "…" } ],
  "chosen": "o1", "prompts": { "image": "…", "video": "…" },
  "gen": { "image": { "model": "gpt_image_2_6", "ratio": "9:16", "res": "2k", "count": 2 },
           "video": { "model": "seedance_2_5", "ratio": "9:16", "res": "1080p", "count": 1, "duration": 10 } },
  "runs": [ { "id": "r…", "kind": "image", "status": "done", "params": {…}, "prompt": "…", "inputs": ["cast:Jared_mat_na_bac_face.png"],
              "jobIds": ["<job Higgsfield>"], "assets": [ { "file": "image_r…_1.png", "kind": "image", "jobId": "…", "url": "https://…" } ],
              "cost": 2, "error": null, "steps": [ { "t": "…", "code": "call.generate_image" } ], "startedAt": "…", "finishedAt": "…" } ],
  "picks": { "image": "image_r…_1.png", "video": null }, "uploads": { "Jared_mat_na_bac_face.png": "<media_id Higgsfield>" },
  "exports": [ { "at": "…", "dir": "…/JEM_Batch02/JEM_V3_E1-3/AI_Hook", "files": ["JEM_V3_E1_3_AI_Hook_start.png", "JEM_V3_E1_3_AI_Hook.mp4"] } ] }
```
- Đợt 4: `exportTarget: { mode: 'batch' | 'custom', dir, sub }` (mặc định batch), `recentDirs: [≤4 thư mục]`.
- Đợt 2: `stage` thêm `score`; `runs[*].kind` thêm `score` (`params: { file, dur }`, `score: { engagement, virality, holdRate, retentionRisk, hookStrength, peakSec, brain{vision,sound,memory,attention,language}, timeline[{t,v}] }` thang 0–100, `raw` = kết quả thô cắt ≤20KB); `scoreBest` = video Higgsfield gợi ý.
- Schema `server/src/schemas/hookgen.schema.json`. `runs[*].status`: `quoting` | `quoted` (chỉ báo giá) | `uploading` | `generating` | `downloading` | `done` | `error` | `canceled` | `interrupted` (server khởi động lại giữa lượt). Kết quả tải về `hookgen/<hookId>/assets/`. Tham số theo `services/hookgen/catalog.js` (số liệu `models_explore` thật).
- Ảnh nhân vật: `.dramacut/jobs/<jobId>/refs/cast/<who ≤4 từ>_{full,outfit,face}.png` + `cast.json` `{ <slug>: { who, ep, t, vision, shots: { full, outfit, face } } }`; ref bối cảnh (`location: …`) chỉ có `full` = khung gốc.

## Output (giống batch đã giao, docs/00)
```
~/Downloads/claude_output/<SHOW>_Batch<NN>/      (đường dẫn ASCII; batch cũ ở <folder video>/EDL_Cuts/)
  <SHOW>_All.xml                                (cả batch: mỗi body một bin chứa body chung + các creative dùng nó)
  <SHOW>_B1/ <SHOW>_B1.xml  <SHOW>_B1.srt  (.edl nếu chọn EDL)
  <SHOW>_B2/ …
  <SHOW>_V7_E3-7/ <name>.xml  <name>.srt  (<name>_Hook.md nếu loại C)  <name>_JP.srt <name>_KR.srt … (F18, theo subLangs)
  _Refs/ <Nhan_vat>_E8_110.5.png …
  _Docs/ <SHOW>_CutPlan.md  <SHOW>_Report.csv  <SHOW>_Hook_Ideas.md
```
- **XML (đầu ra chính, từ F03b)**: FCP7 xmeml v4 theo bố cục Premiere tự xuất. 1 track video + 2 track audio mono có link. `<in>/<out>` theo frame gốc của clip tính từ đầu file, record theo `seqFps`, `<pathurl>` = `file://localhost` + đường dẫn tuyệt đối percent-encode. Plan cần `srcdir` và `clips[*].frames`. Chi tiết: `docs/features/F03b-xml-export.md`.
- **EDL (tùy chọn, `plan.edl`)**: CMX3600, `FCM: NON-DROP FRAME`, 1 track `B`, source TC từ 00:00:00:00 theo frame **gốc của clip** (clip fps), record theo `seqFps`, dòng `* FROM CLIP NAME: <file thật>`. Loại C: record bắt đầu ở `ai_len` giây. CRLF.
- **SRT**: re-time theo record (giây = frame/seqFps), wrap không mồ côi (mỗi dòng ≥2 chữ, ≤`max_chars`, tối đa 2 dòng, tránh kết dòng bằng the/of/to…, câu dài tách cue theo tỉ lệ ký tự). UTF-8.
- **Sub dịch (F18)**: `<name>_<EN|JP|KR|CN>.srt` cùng mốc thời gian từng câu với SRT gốc (dịch theo câu của tập rồi cắt/căn như bản gốc). Ngắt dòng: en như SRT gốc; ko theo từ, không mở dòng bằng danh từ phụ thuộc; ja/zh theo ký tự, không mở dòng bằng dấu câu/trợ từ; ≤ `settings.subMaxChars[lang]` ký tự, tối đa 2 dòng. Cache `.dramacut/subs/<nhãn>.json` = `{ key, source, langs: { ko: [câu…] } }` (key = băm cues, SRT đổi thì dịch lại), `subs/_meta.json` = `{ source, glossary }`.
- **Report.csv** (UTF-8 BOM): Output, Type, Scenario, Body, Hook, Hook ep, Body eps, Body length, EDL length (đổi thành "Timeline length" ở F03b), Cliffhanger.
- Golden test: `fixtures/plans/*.json` → `fixtures/expected/<tên>/`, sinh bằng `npm run golden:update` (chạy `engine-reference/build_cuts.py`, bản XML từ F03b). Builder JS khớp từng byte; riêng `.xml` so sau khi bỏ `<uuid>` (ngẫu nhiên, script ghi rỗng vào đáp án).
- **Xuất từ Studio (F09)**: thư mục mặc định = `job.outDir` (gốc chọn ở Wizard), đổi gốc được trong hộp Xuất; có rồi thì `<tên>_2`, `_3`… (không ghi đè). Định dạng theo `job.request.formats`, không có thì `settings.exportFormats`. Story bible thêm tiểu mục dưới `## Output đã giao` (thư mục, từng timeline: loại, scenario, độ dài). Chỉ xuất hook: `<SHOW>_HooksNN/<SHOW>_Hook<A|B><n>_E<tập>_<Mo_ta>/`.
- Định dạng timeline ghi ra theo `settings.exportFormats` (mặc định `xml` + `srt`, có thể thêm `edl`). Plan không quy định thì như Python: XML + SRT, EDL khi `plan.edl`. CutPlan.md + Report.csv luôn có.

## Tên video export
`video<ID>_hypereels_en_<giây làm tròn>s_1080x1920_<editor>_<ddmmyy>.mp4`, ID tăng từ `nextExportId`. Xếp thứ tự theo số Output trong tên file gốc (sort tự nhiên, bỏ dấu `_`). Đổi bằng "không ghi đè", hiện bảng xem trước, user xác nhận mới đổi. Ghi lịch sử vào story bible.
- **F11 (Trace chốt 05/11/2026)**: `nextExportId` là **một bộ đếm chung mọi phim** trong `settings.json` (ID HypeReels chạy chung), không để trong series.json; lần đầu `null` → bảng xem trước hỏi ID bắt đầu (sửa tay được mỗi lần). `<w>x<h>` lấy từ ffprobe (video chuẩn là 1080x1920). File đã có dạng `video<ID>_hypereels_…` bỏ qua; tên đích đã có → xung đột, không đổi file đó.
- Lịch sử: `<appSupport>/export-renames.json` `[{id, at, dir, seriesId, editor, items: [{id, from, to, secs}], failed, prevNextId, nextId, undoneAt}]`. Story bible: mục `## File export đã đặt tên`, mỗi lần một tiểu mục bảng `| ID | File cũ | Thời lượng |` + "ID tiếp theo"; hoàn tác thêm tiểu mục "Hoàn tác …" (chỉ chèn, không sửa chữ cũ).

## Quét ngược (F11)
Port `engine-reference/match_outputs.py`: khung 4 fps, cắt 10–70% chiều cao, 18×32 xám, tương quan chuẩn hóa ≥ 0.8, nhiễu `??` < 2s / tập lóe < 1.5s gộp vào đoạn trước. Khác Python: cùng tập mà giây nguồn lùi > 4s hoặc tới > 15s thì tách đoạn (payoff lấy từ chính tập mở body). So hai tầng (ảnh 6×8 lấy 64 ứng viên rồi so đủ) cho kết quả giống so hết. Khung tập gốc cache `.dramacut/match/<label>.u8` + `.json` (`{key: size-mtime, frames, file}`).
Vai trò: đoạn không khớp ở đầu = `ai-hook`, ở cuối = `end-card`, ở giữa = `unknown`; body = chuỗi đoạn khớp ở cuối đi tới liên tục (tập tăng, giây nguồn tăng, cho chồng 4s); đoạn khớp trước body = `payoff`. Scenario như builder: `Hook AI + Time + E5` / `Pay Off E3 + Time + E3` (`+ Time` theo ô "Có overlay Time"). Bản ghi `<appSupport>/matches/<id>.json` `{id, at, seriesId, title, show, timer, status, pct, videos: [{file, name, exportId, status, dur, segments, auto, scenario, scenarioManual?, edited, type, aiLen, payoff, bodyEps, bodyLen, endCard}]}`.

## Settings (`~/Library/Application Support/DramaCut/settings.json`)
`{ editor, quotas: [{ title, target, seriesId? }] (thêm/sửa ở Thư viện; seriesId gắn khi có folder, chưa gắn thì ghép theo tên), recentTitles: [tên phim đã nhập, mới nhất trước, ≤50], recentSeries: [{ id, at }] (phim mở ở Tạo output, mới nhất trước, ≤50), lang: "vi|ko|en", theme: "light|dark|system", display: "glass|clean|solid", density: "comfy|compact", transparency: 0–100, reduceTransparency, knownSeries: [videoDir…], whisperModel, claudeTimeoutMin, claudeMaxTurns: 30–300 (mặc định 120, F12), claudeTasks: { hooks, body, ai: { model, effort } } (F15, mặc định cả 3 Sonnet · medium; thay claudeModel của F14, file cũ tự chuyển), whisperThreads: 1–8 (mặc định 4, F12), notifyDone: true (thông báo macOS khi job xong, F12), outputRoot: "/Users/…/Downloads/claude_output", exportFormats: ["xml","edl","srt"] (tập con, cần xml hoặc edl, mặc định ["xml","srt"]), nextExportId: số | null (F11), subLangs: [] (F18, en|ja|ko|zh), subMaxChars: { en: 32, ja: 16, ko: 18, zh: 16 } (8–42), subsClaude: { model, effort } (mặc định sonnet · low) }`
