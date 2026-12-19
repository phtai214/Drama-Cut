# F20 · Phim sub cứng (sub in sẵn trong video, không có file SRT)

Trace yêu cầu 19/12/2026, phim mẫu **Bound by the Blood Pendant** (`~/Downloads/25.Bound by the Blood Pendant/video`, EP1–EP30, không SRT). Chốt: không cần SRT, không chạy Whisper, xuất body + hook như thường. Kế hoạch chi tiết: `tasks/F20-plan.md`.

## Cách chạy
1. **Cờ cấp phim** `series.subSource = 'srt' | 'burned'` (thiếu = `srt`, phim cũ không đổi). Quét phim không có SRT thì chạy nền `burned-detect.js`: 2 tập đầu × 16 khung (10–85% tập), Vision đọc dải sub, ≥ 4 khung có chữ trên trục sub → tự đặt `burned` và ghi `subGuess { burned, hits, samples, at }`. Editor đổi tay ở Wizard bước 1 (`subSourceManual: true`, tool không tự đổi lại). Phim tự nhận `burned` mà sau đó có SRT → tự về `srt`.
2. **Đọc sub bằng OCR** (bước `speech`, thay Whisper): ffmpeg lấy 6 khung/giây dải 50–90% chiều cao (scale 720) → `dc-ocr` (`server/tools/ocr.swift`, Vision `.accurate`, tự biên dịch như `faces`/`person`) → `ocr-cues.js` gom khung thành cue `{s, e, t}` → `transcripts/<nhãn>.ocr.srt`. Lọc: dòng lệch trục giữa > 6% (thẻ tên nhân vật), khung > 5 dòng (chữ cảnh, giấy tờ), chữ đứng yên > 60% khung (logo), câu chỉ 1 khung. Mốc chính xác ±1/6 s (soi 6 câu EP1 ±0,12 s đều đúng).
3. **Không Whisper, không âm thầm đoán**: máy không biên dịch được Swift → bước lỗi `OCR_UNAVAILABLE`, bấm Thử lại.
4. **Thứ tự**: OCR chạy trước bước đo (như đọc SRT) để kẹp đầu/đuôi tập không cắt vào câu.
5. **Claude không đo lại**: `digest.md` ghi `subs: SUB CỨNG …` + `srt=<file OCR> · sub cứng (OCR), không xuất SRT`; cue OCR nằm trong `cues:` như SRT. Skill `drama-ua-cut` (JOB.md, SKILL.md) thêm đoạn sub cứng.
6. **Không xuất SRT**: job phim `burned` bỏ `srt` khỏi `request.formats`, `subLangs` rỗng, ghi `job.subSource = 'burned'`. Builder không đổi (golden giữ nguyên): `clips[*].srt` vẫn trỏ file OCR để báo `CLIPPED`.
7. **Ảnh**: thumbnail và ảnh ref nhân vật (hook AI) tránh giây có chữ sub; cả đoạn đều có sub thì chọn như cũ.

## Giao diện
- Wizard bước 1: hàng **Phụ đề** `File SRT | Sub cứng` + dòng "Tự nhận: 10/32 khung có chữ sub"; phim sub cứng ẩn hàng folder SRT, cột SRT ghi "Sub cứng".
- Bước 3: chip định dạng không có SRT, không có hàng Sub dịch và khối chia dòng sub; ghi chú "không xuất SRT và không dịch sub".
- Bước 4: "Đọc sub (OCR)", thời gian "đo · đọc sub · Claude", cảnh báo sub cứng, khối Tập sẽ phân tích ghi "đọc sub (OCR)".
- Studio không vẽ lớp sub đè (sub đã có trong hình). Thư viện + Inspector có nhãn "Sub cứng".

## Kèm theo: 25 fps trong sequence 30 (commit riêng `fix(scan)`)
`REALTIME_RATIO` 1,5 → 1,1: 25↔30 dựng thời gian thật, không Interpret (trước đây Interpret làm 8 tập 25 fps của phim mẫu chạy nhanh 20%). 23,976↔24 vẫn Interpret.

## Số đo (Apple Silicon, 19/12/2026)
- OCR một tập 2:20 (840 khung): ~60–66 s, khoảng 25 s cho mỗi phút video (`ESTIMATE.ocrSecPerMin`, `RATE.ocr`).
- EP1: 34 câu, EP15: 35 câu, không dính thẻ tên / chữ cảnh.
