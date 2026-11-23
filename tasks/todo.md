# F18 · Sub đa ngôn ngữ: danh sách việc

Spec: `docs/features/F18-multilang-subs.md`. Nhánh `feat/F18-multilang-subs` (tách từ `feat/F17-smooth-cuts` vì F17 chưa merge).
Thêm (Trace 22/11/2026): job chỉ phân tích tập body đã kéo chọn + khối Tập sẽ phân tích ở bước 4 — xong.

## Phần 1: Nền (server, chưa có giao diện)
- [x] **T1 · Ngắt dòng ko/ja/zh**: `builder/srt-lang.js` + test. Đạt: không dòng mồ côi, không dấu câu đầu dòng, ≤ ký tự/dòng, tối đa 2 dòng. (S)
- [x] **T2 · Builder xuất `<tên>_<EN|JP|KR|CN>.srt`**: tùy chọn `subs` trong `buildPlan`. Đạt: thời gian bản dịch khớp cue gốc; golden cũ không đổi byte. (S)
- [x] **T3 · Nhận ngôn ngữ gốc + cache**: `subs/langs.js`, `subs/cache.js` + test. Đạt: Gold Digger nhận `en`; SRT đổi thì cache hết hạn. (S)
- [x] **T4 · Dịch bằng Claude**: `subs/translate.js`, `subs/index.js` với runner giả. Đạt: gộp tập, 2 lượt song song, glossary, lượt sửa câu lỗi, đúng số câu. (M)

### Kiểm tra 1
- [x] `npm test` xanh, golden test builder khớp (không chạy lại `golden:update`: builder gốc không đổi).
- [x] Chạy thật 2 tập Gold Digger → JP/KR/CN (EN = bản gốc); ghi token/thời gian.
- [ ] Mở SRT dịch trong Premiere (font CJK) — chưa làm.

## Phần 2: Nối vào job và xuất
- [x] **T5 · Schema + Cài đặt server**: `subLangs`, `subMaxChars`, `subsClaude`, `request.subLangs`. (S)
- [x] **T6 · Bước `subs` trong Hàng đợi** (server + `queue-model`/`job-detail`). Đạt: chạy sau Claude, %, lỗi + Thử lại chỉ dịch phần thiếu. (M)
- [x] **T7 · Xuất**: `export.js`/`export-parts.js` + route `POST /api/results/:id/export/subs` (trạng thái nằm trong `export/check`), lỗi `SUBS_MISSING`. (M)
- [x] **T8 · Whisper `-l auto`**. (XS)

### Kiểm tra 2
- [ ] Job thật từ Wizard đến Xuất ra đủ file 4 ngôn ngữ (đã test bằng service thật + Claude giả; chưa chạy job Claude thật); job cũ xuất như trước (test).

## Phần 3: Giao diện
- [x] **T9 · Cài đặt**: chip ngôn ngữ + ký tự/dòng (Xuất), model Dịch sub (Công cụ). (S)
- [x] **T10 · Wizard › Yêu cầu**: chip ngôn ngữ + hàng Dịch sub trong khối Claude, bước 4 + Inspector hiện ngôn ngữ. (S) Chưa có ước tính số câu cần dịch.
- [x] **T11 · Hộp Xuất Studio**: trạng thái từng ngôn ngữ, "Dịch phần thiếu rồi xuất" có tiến độ. (M)
- [x] **T12 · i18n vi/ko/en + Playwright** 1280/1440/1920 × sáng/tối × 3 ngôn ngữ, tự xem ảnh. (M)

### Kiểm tra cuối
- [x] `npm test`, lint (server + web), e2e các màn liên quan.
- [x] Cập nhật `docs/02`, `docs/04`, `STATUS.md`, `CHANGELOG.md`; commit `feat(F18): …`.
