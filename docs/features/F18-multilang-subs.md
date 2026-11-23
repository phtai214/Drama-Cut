# F18 · Sub đa ngôn ngữ: Anh · Nhật · Hàn · Trung

Kế hoạch soạn và Trace duyệt 22/11/2026. Trace yêu cầu: chọn được nhiều ngôn ngữ sub để xuất (Anh, Nhật, Hàn, Trung), xử lý tối ưu.

Trace chốt 22/11/2026:
- Tiếng Trung **giản thể**.
- Tên file `<tên>_EN.srt`, `_JP.srt`, `_KR.srt`, `_CN.srt`.
- Model + effort cho việc dịch chọn được, **giao diện y hệt khối Claude đang có** (dùng lại `claude-tasks-panel`).
- Chạy thật chỉ cần 2 tập.
- Thêm: **job chỉ phân tích đúng các tập đã kéo chọn** (mục "Phân tích đúng tập đã chọn" bên dưới).

## Hiện trạng
- Builder lấy câu thoại từ SRT gốc từng tập (`plan.clips[*].srt`), cắt và căn lại thời gian rồi ghi `<tên>/<tên>.srt` (`builder/index.js` dòng 87 và 153). Phim nói tiếng gì thì sub ra tiếng đó.
- Ngắt dòng (`builder/srt.js` `wrapCue`) chỉ hợp với tiếng Anh: tách theo khoảng trắng, tối đa 32 ký tự, danh sách từ yếu tiếng Anh.
- Whisper khóa cứng `-l en` (`analyze/transcript.js:18`).

## Cách làm (tối ưu)
1. **Dịch theo tập, không dịch theo output.** Nguồn là câu thoại của từng tập (`episodes/<nhãn>.json` › `cues`, đã có sau bước Thoại). Mỗi câu dịch giữ nguyên mốc thời gian của câu gốc, nên builder cắt và căn thời gian bản dịch y hệt bản gốc: không lệch sub, không cần Claude hiểu timeline.
2. **Cache theo phim, dùng lại mãi.** Lưu `.dramacut/subs/<lang>/<nhãn>.json` kèm dấu vân tay SRT nguồn. Batch sau, job sau của cùng phim không dịch lại. SRT gốc đổi thì tự dịch lại tập đó.
3. **Chỉ dịch tập thật sự dùng.** Bước dịch chạy sau bước Claude, chỉ dịch các tập có trong plan (hook + body). Studio thêm đoạn từ tập chưa dịch thì lúc Xuất mới dịch thêm tập đó.
4. **Một lượt Claude cho một tập, ra mọi ngôn ngữ cùng lúc.** Vào: danh sách câu đánh số. Ra: JSON `{ "ko": [...], "ja": [...], "zh": [...] }` đúng số câu. Không dùng tool, không đọc ảnh: rất ít token. Tập ngắn gộp nhiều tập một lượt (≤ ~250 câu/lượt). Chạy 2 lượt song song.
5. **Bảng tên riêng (glossary) cho cả phim.** Lượt đầu xuất kèm cách viết tên nhân vật, cách xưng hô cho từng ngôn ngữ, lưu `.dramacut/subs/glossary.json`. Các lượt sau đọc kèm, nên tên và xưng hô thống nhất giữa các tập. Đọc thêm đoạn tóm tắt nhân vật trong story bible nếu có.
6. **Kiểm kết quả, không tin mù.** Thiếu/thừa câu, câu rỗng, sai chữ viết (vd. bản `ja` không có kana) → lượt sửa chỉ gửi các câu lỗi. Vẫn lỗi thì báo đỏ ở Hàng đợi, không xuất sub hỏng.
7. **Tự nhận ngôn ngữ gốc** bằng chữ viết (Hangul → ko, kana → ja, Hán không kana → zh, còn lại → en). Ngôn ngữ đích trùng ngôn ngữ gốc thì không dịch, chỉ ngắt dòng lại theo luật ngôn ngữ đó.
8. **Model riêng cho việc dịch**: Cài đặt › Công cụ thêm dòng "Dịch sub" (mặc định Sonnet · low; đổi Haiku cho rẻ hơn). Tách khỏi `claudeTasks` để không đụng cách chia lượt plan của F15.

## Phân tích đúng tập đã chọn (Trace yêu cầu thêm 22/11/2026)
- **Lỗi hiện tại**: ở bước 3, mỗi body có khoảng tập riêng, nhưng `jobEpisodes` vẫn lấy cả khoảng body của bước 2 (vd. CKI1 mặc định E1–E27). Job đo, làm contact sheet và cho Claude xem ảnh cả 27 tập dù các body chỉ dùng vài tập.
- **Sửa** (`server/src/services/jobs/episodes.js`): tập body thực dùng = hợp các khoảng riêng của từng body; body nào để "Tự động" mới dùng cả khoảng bước 2. Xem ảnh, quét hook A và đọc SRT (±1 tập đệm như F14) tính trên tập thực dùng. Hook B giữ khoảng trả phí. Web và server dùng chung hàm nên ước tính ở bước 4 khớp job thật.
- **Giao diện bước 4**: khối "Tập sẽ phân tích": dải ô tập (ô nằm trong khoảng đã chọn tô màu theo body/hook, ô bỏ qua mờ) + dòng tóm tắt "Phân tích 10/27 tập · bỏ qua 17 tập ngoài khoảng đã kéo". Ước tính thời gian và quota tính lại theo số đó.

## Ngắt dòng theo ngôn ngữ (`builder/srt-lang.js`)
| Ngôn ngữ | Ký tự/dòng mặc định | Cách ngắt |
|---|---|---|
| en | 32 (như cũ) | Giữ nguyên `wrapCue` hiện tại, golden không đổi |
| ko | 18 | Theo khoảng trắng như tiếng Anh, bỏ danh sách từ yếu tiếng Anh |
| ja | 16 | Theo ký tự; ưu tiên ngắt sau 、。！？ và sau trợ từ; không để dấu đóng đầu dòng (kinsoku); dòng ≥ 3 ký tự |
| zh | 16 | Theo ký tự; ưu tiên ngắt sau ，。！？、；không dấu câu đầu dòng; dòng ≥ 3 ký tự |
Đếm ký tự theo code point như hiện tại. Số ký tự/dòng sửa được ở Cài đặt (từng ngôn ngữ). Tối đa 2 dòng; câu dài tách cue, thời lượng chia theo tỉ lệ ký tự như `wrapCue`.

## Đầu ra
```
<SHOW>_V7_E3-7/
  <tên>.xml
  <tên>.srt          ← sub gốc, giữ nguyên như hiện tại (golden không đổi)
  <tên>_EN.srt       ← mỗi ngôn ngữ đã chọn một file
  <tên>_JP.srt
  <tên>_KR.srt
  <tên>_CN.srt       ← giản thể
```
Tên file ASCII, UTF-8 không BOM. Body `<SHOW>_B1/` cũng có đủ các file ngôn ngữ. Xuất từng phần (F16) cũng vậy.

## Giao diện
- **Cài đặt › Xuất**: dòng "Ngôn ngữ sub" là các chip EN · JA · KO · ZH (chọn nhiều, mặc định chưa chọn = như hiện tại) + số ký tự/dòng từng ngôn ngữ. **Cài đặt › Công cụ**: model + effort cho "Dịch sub".
- **Wizard › Yêu cầu**: cùng hàng chip, mặc định lấy từ Cài đặt, đổi riêng cho job (lưu `job.request.subLangs`). Dòng ước tính thêm số câu cần dịch (đã có cache thì ghi "đã dịch sẵn").
- **Hàng đợi**: bước mới "Dịch sub" mức job (sau Claude), có % theo số câu; lỗi hiện như bước khác, nút Thử lại.
- **Hộp thoại Xuất (Studio)**: liệt kê ngôn ngữ sẽ xuất, trạng thái từng ngôn ngữ (đủ / thiếu n tập). Thiếu thì nút "Dịch phần thiếu rồi xuất" chạy dịch (có tiến độ) rồi xuất. Không chặn xuất XML + sub gốc khi editor bỏ chọn ngôn ngữ thiếu.
- Mọi chữ qua i18n vi/ko/en, token có sẵn, đúng phong cách F13.

## File tạo / sửa
Server
- `server/src/services/subs/lang.js` (mới): danh sách ngôn ngữ, mặc định ký tự/dòng, nhận ngôn ngữ gốc.
- `server/src/services/subs/translate.js` (mới): dựng prompt, gọi `claude -p` (không tool, `--max-turns 2`, model/effort từ Cài đặt), đọc JSON, kiểm lỗi, lượt sửa.
- `server/src/services/subs/cache.js` (mới): đọc/ghi `.dramacut/subs/…` nguyên tử, vân tay nguồn, glossary.
- `server/src/services/subs/index.js` (mới): `ensureSubs(job, { langs, labels, onPct, signal })` gom tập thiếu, chia lượt, chạy 2 song song.
- `server/src/services/builder/srt-lang.js` (mới): ngắt dòng ko/ja/zh. `builder/srt.js` không đổi.
- `server/src/services/claude-runner.js`: chế độ `lean` (thay system prompt mặc định bằng câu ngắn, `--tools ""`) cho lượt dịch.
- `server/src/services/builder/index.js`: tùy chọn `subs: [{ lang, maxChars, cues: { <clip>: cues } }]` → thêm file `<tên>_<EN|JP|KR|CN>.srt`; không truyền thì kết quả giữ nguyên byte.
- `server/src/services/pipeline/job-state.js`, `pipeline/index.js`: bước `subs` mức job sau `claude` (chỉ khi `request.subLangs` có ngôn ngữ).
- `server/src/services/export.js`, `export-parts.js`: nạp cues đã dịch, lỗi `SUBS_MISSING` (422, kèm danh sách tập) khi còn thiếu.
- `server/src/routes/jobs.js`: `POST /api/jobs/:id/subs` (dịch phần thiếu, tiến độ qua SSE), `GET /api/jobs/:id/subs` (trạng thái từng ngôn ngữ).
- `server/src/schemas/settings.js` + `job.schema`: `subLangs: []`, `subMaxChars: { en, ja, ko, zh }`, `subsClaude: { model, effort }`, `request.subLangs`.
- `server/src/services/analyze/transcript.js`: Whisper `-l auto` thay `-l en` (phim gốc tiếng Hàn/Trung nghe đúng).

Web
- `web/src/screens/settings/output-section.js`, `tools-section.js`; `web/src/screens/wizard/step-request.js` (+ `wizard-model.js`); `web/src/screens/queue/queue-model.js`, `job-detail.js`; `web/src/screens/studio/export-dialog.js`; `web/src/state/prefs.js`; `web/src/i18n/{vi,ko,en}.json`.

Docs: `docs/02-DATA-SCHEMAS.md`, `docs/04-SCREENS.md` (phần liên quan), `STATUS.md`, `CHANGELOG.md`.

## Edge case
- Tập không có câu thoại → bỏ qua, không gọi Claude.
- Câu dịch dài hơn khung → tách cue như `wrapCue`, không cắt chữ.
- Tên/nhãn trong ngoặc, tiếng hét "Ah!", nhạc ♪ → giữ, không dịch ký hiệu.
- Claude hết lượt / mất đăng nhập / timeout → bước `subs` lỗi, cache phần đã xong vẫn giữ, Thử lại chỉ dịch phần còn thiếu.
- Hai job cùng phim dịch cùng lúc → khóa theo phim (hàng ghi của series), không dịch trùng.
- Editor đổi ngôn ngữ ở Studio sau khi job xong → hộp Xuất dịch thêm.
- Job cũ trước F18 → không có `subLangs`, xuất như cũ.

## Cách test
- Vitest: nhận ngôn ngữ; ngắt dòng ja/zh/ko (kinsoku, không dòng mồ côi, ≤ ký tự); đọc JSON dịch + lượt sửa với runner giả; cache theo vân tay; builder thêm file ngôn ngữ đúng thời gian với cue gốc; **golden cũ không đổi**; export báo `SUBS_MISSING`.
- Chạy thật 1 lần trên Gold Digger (2–3 tập) để đo token/thời gian, mở SRT trong Premiere kiểm font CJK hiện đúng.
- Playwright: Cài đặt, Wizard, Hàng đợi, hộp Xuất ở 1280/1440/1920 × sáng/tối × vi/ko/en.

## Ngoài phạm vi (ghi nợ nếu cần)
- Xem/sửa sub dịch ngay trong Studio (player chỉ hiện sub gốc).
- Ngôn ngữ khác ngoài 4 ngôn ngữ trên (thêm sau chỉ cần thêm vào `lang.js` + luật ngắt).
- Dịch chữ trên hình (text burn-in), lồng tiếng.

## Sub gốc lấy sẵn (Trace chốt 22/11/2026)
- Phim thường gửi sẵn SRT tiếng Anh: quét phim tự nhận ngôn ngữ SRT gốc (`series.srtLang`, lấy từ lần đọc SRT sẵn có, không đọc thêm file) và dùng luôn làm `<tên>.srt`.
- Chip của ngôn ngữ gốc khóa, ghi "Gốc"; chọn trùng ngôn ngữ gốc (vd. EN mặc định ở Cài đặt) thì bỏ qua: không dịch, không ghi file `_EN.srt` trùng. Ngôn ngữ khác mặc định không chọn = chỉ sub gốc; cần thì bật JP/KR/CN (hoặc EN khi phim gốc không phải tiếng Anh).
- Phim quét trước F18 chưa có `srtLang` (Wizard chưa khóa chip tới khi quét lại); server vẫn tự nhận ngôn ngữ gốc từ câu thoại khi dịch/xuất nên không bao giờ dịch hay xuất trùng.

## Kết quả (22/11/2026)
- Dịch thật Gold Digger E1+E2 (42 câu) → JP/KR/CN, Sonnet · low: 1 lượt Claude, 18–20s. Chi phí giá niêm yết: 0,1495 USD khi chạy như job thường (system prompt + tool của Claude Code ~15k token) → **0,0234 USD** với chế độ lean, chất lượng như nhau.
- Ngắt dòng trên câu thật: `アレクサンダー様ご本人が / 夕食にいらっしゃる、`, `크루즈선에서 / 일하는 게 꿈이었는데…`, `别担心,我们会让你住得很舒服。`.
- Phân tích đúng tập đã chọn (fixture GD, 3 body kéo E1–E3 / E5–E6 / E8–E9, hook E20–E25): xem ảnh 23 → 14 tập, đọc SRT 26 → 19 tập, ước tính ~20 → ~13 phút.
- Quyết định khi làm: lỗi dịch sub không làm job thành `error` (plan vẫn dùng được, hộp Xuất dịch nốt); tập không có câu thoại tính là đã dịch; dịch đọc thẳng `cues` của tập (không qua schema cả file) như Studio.
