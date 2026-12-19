# F20 · Phim có phụ đề cứng: danh sách việc

Kế hoạch: `tasks/F20-plan.md`. Nhánh dự kiến `feat/F20-burned-subs`. Chờ Trace duyệt trước khi code.

## Phần 0: Sửa fps 25 trong sequence 30 (chờ Trace đồng ý, commit riêng `fix(scan)`)
- [x] **T0 · Hạ ngưỡng realtime**: `scan/warnings.js` `REALTIME_RATIO` 1.5 → 1.1 (23.976↔24 vẫn Interpret). Đạt: 8 tập 25 fps của Bound by the Blood Pendant thành `realtime`; Gold Digger không đổi; `npm run golden:update` sạch. (XS)

## Phần 1: Đọc sub trên hình (rủi ro cao nhất, làm trước)
- [x] **T1 · CLI OCR Vision**: `server/tools/ocr.swift` + `analyze/ocr.js` (biên dịch một lần, thử SDK như `person.js`). Vào: danh sách ảnh; ra: `[{text, box, conf}]`. Không biên dịch được → lỗi `OCR_UNAVAILABLE` (job báo lỗi, không đoán).
  Đạt: test với runner giả; chạy thật trên 3 ảnh có chữ trả đúng chữ. Test: `npx vitest run server/test/ocr.test.js`. (S)
- [x] **T2 · Ảnh → cue**: `analyze/burned-subs.js`. ffmpeg lấy frame 6 fps dải 50–90% chiều cao → OCR → gộp frame liên tiếp cùng chữ (so giống ≥ 0.8) → cue `{s,e,t}`; bỏ chữ đứng yên > 60% tập; ghi `transcripts/Ex.ocr.srt`.
  Đạt: clip fixture tự tạo (3 câu biết trước mốc) ra đúng 3 cue, lệch mốc ≤ 1/6s; watermark bị bỏ. Đo thời gian thật 1 tập. (M)

### Kiểm tra 1
- [x] `npm test` xanh. Chạy thật EP1 + EP15 (25 fps) của Bound by the Blood Pendant: in cue OCR cạnh video, tự xem 10 câu ngẫu nhiên đúng mốc. Ghi tốc độ vào STATUS.

## Phần 2: Nối vào phim, pipeline, job
- [x] **T3 · Cờ `subSource` + gợi ý**: `series.schema.json`, `series-service.js` (PUT), `scan/warnings.js` (burned không báo `no-srt`), `analyze/burned-detect.js` (5 frame × 2 tập đầu, chạy nền sau quét).
  Đạt: folder không SRT có chữ → `subGuess.burned = true`; Gold Digger vẫn `srt`, không đổi cảnh báo. (S)
- [x] **T4 · Bước speech dùng OCR**: `transcript.js` phim burned đọc bằng OCR, không gọi Whisper; `pipeline/index.js`; `episode.schema.json` `transcript: 'ocr'`; cache hết hạn khi đổi `subSource`; `estimate.js` thêm giây OCR.
  Đạt: test pipeline với OCR giả ghi `cues`; đổi cờ thì chạy lại; OCR lỗi thì bước báo lỗi + Thử lại, không gọi Whisper. (M)
- [x] **T5 · Job + xuất không SRT**: `jobs/request.js`/`index.js` (burned: `formats` bỏ `srt`, `subLangs` rỗng), `digest.js` (`subs=burned`), `export.js`/`export-parts.js`/`auto-export` không ghi `.srt`; skill `drama-ua-cut` thêm đoạn sub cứng.
  Đạt: export test phim burned chỉ có `.xml`; phim thường giữ nguyên từng byte; `npm run golden:update` → `git status fixtures/` sạch. (M)

### Kiểm tra 2
- [x] Job thật Bound by the Blood Pendant từ Wizard tới Xuất: XML import Premiere đúng, không có SRT, điểm cắt không cắt ngang câu sub trên hình (xem 5 điểm nối). Review với Trace. → Đã chạy 19/12/2026 (job `2026-12-19_BBBP_b01`, plan đạt lần đầu, 0 CLIPPED, chỉ XML). Import Premiere: chờ Trace.

## Phần 3: Giao diện + ảnh
- [x] **T6 · Wizard**: công tắc nguồn phụ đề ở bước 1 (+ dòng gợi ý "Thấy chữ trong video, có thể là sub cứng"), cột SRT → "Sub cứng", bước 3 ẩn chip dịch, bước 4 ghi "Không xuất SRT · đọc sub bằng OCR". i18n vi/ko/en. (M)
- [x] **T7 · Studio + Thư viện**: `live-video.js` không vẽ sub với phim burned; hộp Xuất không có dòng SRT; nhãn "Sub cứng" ở Thư viện/Inspector. (S)
- [x] **T8 · Ảnh không dính sub**: `frame-score.js` `pickFrame` bỏ giây có cue OCR; `hookgen/cast.js` ưu tiên frame ngoài cue. Đạt: test hàm thuần với cue giả. (S)
- [x] **T9 · Playwright** Wizard/Studio/Thư viện ở 1280/1440/1920 × sáng/tối × vi/ko/en, tự xem ảnh, sửa lỗi trình bày. (M)

### Kiểm tra cuối
- [x] `npm test`, `npm run lint`, `npm run e2e` màn liên quan.
- [x] Viết `docs/features/F20-burned-subs.md`, cập nhật `docs/02`, `docs/04`, `STATUS.md`, `CHANGELOG.md`; commit `feat(F20): …`.
