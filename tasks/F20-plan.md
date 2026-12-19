# F20 · Phim có phụ đề cứng (sub in sẵn trong video, không có file SRT)

Trạng thái: **Trace duyệt 19/12/2026 ("triển khai đi em, f20 luon"), đã làm**. Kết quả: `docs/features/F20-burned-subs.md`.

## Bối cảnh: hiện tool làm gì khi không có SRT

| Chỗ | Hiện tại | Vấn đề với phim sub cứng |
|---|---|---|
| Quét (`scan/warnings.js`) | Mỗi tập báo `no-srt` (vàng) | Báo lỗi sai: phim này vốn không cần SRT |
| Pipeline (`analyze/transcript.js`) | Whisper nghe tiếng → `transcripts/Ex.srt` | Giờ Whisper đoán theo **tiếng nói**, không theo **chữ trên hình**. Tiếng thường là Trung/Hàn còn sub là tiếng Anh: Claude đọc bản Whisper khác ngôn ngữ với sub; mốc câu lệch với lúc chữ hiện/tắt |
| Luật "không cắt ngang câu" (builder `CLIPPED`, `edges.js` kẹp đầu/đuôi) | Dựa vào cue SRT | Cue Whisper lệch với sub trên hình → điểm cắt có thể làm chữ lóe lên nửa câu |
| Xuất (`builder` + `export.js`, `auto-export.js`) | Luôn có `.srt` mỗi timeline | Kéo SRT vào Premiere là **sub chồng 2 lớp** |
| Studio (`live-video.js` `drawSub`) | Vẽ sub chồng lên video | Chồng lên sub cứng |
| Sub dịch F18 | Dịch SRT gốc | Không có SRT gốc; bản dịch đè lên sub cứng cũng chồng chữ |
| Ảnh thumbnail/poster, ảnh ref Hook Lab (`frame-score.js`, `hookgen/cast-crop.js`) | Chọn frame đẹp | Có thể chọn frame dính chữ sub → ảnh ref hook AI xấu |

Kết luận: **cắt được ngay hôm nay** (Whisper đã có), nhưng sai ở 3 chỗ quan trọng: mốc câu, file SRT thừa gây chồng sub, và cảnh báo sai.

## Phim mẫu: Bound by the Blood Pendant (Trace gửi 19/12/2026)
`~/Downloads/25.Bound by the Blood Pendant/video/EP1–EP30.mp4`, không có folder SRT. Đã kiểm:
- 1440×2560 h264, không có luồng sub trong file → sub in thẳng vào hình. Sub tiếng Anh, chữ trắng, giữa khung theo chiều ngang, nằm khoảng **62–80% chiều cao**, 1–4 dòng.
- Có **thẻ tên nhân vật** ("Mira", chữ to + gạch xanh) ở khoảng 35% chiều cao → phải lọc, không phải thoại.
- Thử Vision `.accurate` trên 12s EP1 (2 fps, chỉ cắt nửa dưới khung): đọc đúng 7/7 câu, chỉ sai dấu câu ("A waiter?" → "A waiter!"), không dính thẻ tên. 24 ảnh mất 3,4s.
- **fps lẫn**: 22 tập 30 fps, 8 tập 25 fps (EP3, 4, 11, 14, 15, 22, 23, 24). Luật hiện tại coi 25 trong sequence 30 là "lệch nhỏ" → Interpret → 8 tập này **chạy nhanh 20%** trong Premiere. Xem câu hỏi mở.
- Folder phim đã có sẵn `output/free`, `output/paid`, `output/AI`.

## Hướng làm (chốt theo Trace 19/12/2026: không SRT, không Whisper, xuất body + hook)

1. **Phim có cờ nguồn sub**: `series.subSource = 'srt' | 'burned'` (thiếu = `'srt'`, phim cũ không đổi). Editor bật ở Wizard bước 1. Tool **gợi ý** `burned` khi folder không có SRT và OCR thử vài frame thấy chữ ở vùng sub.
2. **Đọc sub trên hình bằng OCR** (macOS Vision, cùng kiểu `faces.swift` / `person.swift` đã có: CLI Swift tự biên dịch vào `server/tools/.bin/`). Lấy frame 6 fps ở dải dưới khung hình → nhận chữ → gộp frame liên tiếp cùng chữ thành cue `{s, e, t}` → ghi `transcripts/Ex.ocr.srt`. Cue này dùng cho mọi chỗ đang dùng cue: Claude đọc thoại, luật không cắt ngang câu, kẹp đầu/đuôi tập, cảnh báo `CLIPPED`.
   - Lọc chữ không phải sub: chữ đứng yên gần cả tập (logo, watermark, "EP 3"), chữ ngoài dải sub.
   - **Không dùng Whisper** cho phim `burned`. OCR lỗi (máy không biên dịch được Swift) → job dừng ở bước đó, báo lỗi rõ + nút Thử lại, không âm thầm đoán.
   - OCR chạy cục bộ trên máy, không tốn usage Claude, ước ~1 phút/tập 2 phút (đo thật ở T2).
3. **Không xuất SRT** cho phim `burned`: xuất **body + hook** dạng XML (+ EDL nếu bật), y như hiện tại chỉ bớt `.srt`; tắt chọn ngôn ngữ dịch (F18). Builder **không đổi** (golden giữ nguyên): chỉ bỏ `srt` khỏi `formats` ở tầng job/xuất, `clips[*].srt` vẫn trỏ file OCR để builder tính cảnh báo `CLIPPED`.
4. **Studio**: không vẽ sub chồng cho phim `burned`; danh sách câu vẫn hiện (đọc từ OCR) để biết câu nằm đâu khi chỉnh điểm cắt.
5. **Ảnh**: frame chọn làm thumbnail/poster/ref nhân vật ưu tiên lúc **không có chữ sub** (đã biết từ cue OCR).
6. **Claude không tự đo lại** (Trace 19/12/2026, để đỡ tốn token): tool chạy ffmpeg + OCR trước, ghi kết quả vào `episodes/Ex.json` (`cues`, `scenes`, `edges`), rồi `digest.md` gom sẵn cho Claude như phim có SRT (F14). Claude chỉ đọc 1 file digest + contact sheet, không chạy ffmpeg/OCR, không mở video. Cue OCR vào thẳng mục `cues:` của digest; dòng `srt=` đổi thành `subs=burned (OCR, không xuất SRT)`.
7. **Prompt Claude (JOB mode)**: digest ghi `subs=burned (OCR)`; skill `drama-ua-cut` thêm 1 đoạn: sub cứng → không ghi SRT, cắt bám cue OCR, chọn hook không cần sub sạch. (CLAUDE.md cho sửa skill khi feature yêu cầu.)

## Quyết định kiến trúc
- Cờ ở **cấp phim**, không cấp tập: một bộ phim giao về hoặc có SRT hoặc in sẵn. Tập nào có SRT ghép được vẫn đọc SRT (rẻ, chính xác hơn) — xem câu hỏi mở 3.
- OCR chạy **trong bước `speech` của pipeline** (thay chỗ Whisper), cache theo `size:mtime` + `STEP_VERSION.cues` như hiện tại. Không làm chậm bước Quét (gợi ý `burned` chạy nền như thumbnail, SSE `series-thumbs`).
- Không đổi format plan / builder / bản Python tham chiếu → golden test không đụng.
- Không thêm thư viện: Vision qua Swift như 2 CLI đã có; frame lấy bằng ffmpeg.

## Cây file dự kiến
```
server/tools/ocr.swift                         mới · CLI Vision: ảnh → [{text, box, conf}]
server/src/services/analyze/ocr.js             mới · biên dịch + gọi CLI (mẫu person.js)
server/src/services/analyze/burned-subs.js     mới · frame 6fps dải dưới → cue; lọc watermark; ghi transcripts/Ex.ocr.srt
server/src/services/analyze/burned-detect.js   mới · gợi ý burned từ vài frame lúc quét
server/src/services/analyze/transcript.js      sửa · phim burned: OCR, không Whisper
server/src/services/pipeline/index.js          sửa · speech theo subSource
server/src/services/analyze/frame-score.js     sửa · bỏ giây đang có sub
server/src/services/hookgen/cast-crop.js|cast.js sửa · ưu tiên frame không sub
server/src/services/scan/warnings.js           sửa · burned: không báo no-srt
server/src/services/series-service.js          sửa · PUT subSource
server/src/schemas/series.schema.json          sửa · subSource, subGuess
server/src/schemas/episode.schema.json         sửa · status.transcript thêm 'ocr'
server/src/services/jobs/request.js|index.js   sửa · burned: formats bỏ srt, subLangs rỗng
server/src/services/jobs/digest.js             sửa · dòng subs=burned
server/src/services/export.js / export-parts.js sửa · burned: không ghi srt
web/src/screens/wizard/source-panel.js         sửa · công tắc "Phụ đề: File SRT / In sẵn trong video" + gợi ý
web/src/screens/wizard/mapping-table.js        sửa · burned: cột SRT → "Sub cứng"
web/src/screens/wizard/step-request.js|step-review.js sửa · ẩn chip dịch, ghi chú "không xuất SRT"
web/src/screens/studio/live-video.js           sửa · burned: không vẽ sub
web/src/screens/studio/export-dialog.js        sửa · không hiện dòng SRT
web/src/screens/library/*                      sửa · nhãn nhỏ "Sub cứng"
web/src/i18n/{vi,ko,en}.json                   sửa
.claude/skills/drama-ua-cut/SKILL.md (+ skills-src) sửa · đoạn sub cứng
fixtures/burned/                               mới · clip ngắn tự tạo (ffmpeg vẽ chữ bằng sharp) + đáp án cue
docs/02, docs/04, docs/features/F20-burned-subs.md, STATUS.md, CHANGELOG.md
```

## API
- `PUT /api/series/:id` nhận thêm `subSource: 'srt'|'burned'` (đổi thì cache bước `speech` hết hạn).
- `GET /api/series/:id` trả thêm `subGuess: { burned: bool, samples, at }`.
- Không thêm route mới.

## Rủi ro
| Rủi ro | Mức | Cách giảm |
|---|---|---|
| OCR nhận sai chữ (font cách điệu, viền mờ) | Vừa | Chữ chỉ để Claude hiểu truyện + biết mốc câu; mốc quan trọng hơn chữ. Gộp cue theo độ giống chữ (không đòi khớp từng ký tự). Ghi `conf` thấp vào cảnh báo |
| Vị trí sub thay đổi (lên giữa khung khi có chữ chú thích) | Vừa | Dải dò mặc định 50–90% chiều cao (phim mẫu: 62–80%), tự nới nếu tập đầu không thấy chữ; chỉnh tay trong Wizard nếu cần (để sau) |
| Watermark/logo/tên tập bị đọc thành sub | Vừa | Chữ cùng vị trí xuất hiện > 60% số frame của tập thì bỏ |
| Tốc độ: 2 phút × 6 fps = 720 frame/tập | Thấp | Vision `.fast` + chỉ dải dưới, ước ~10–20s/tập trên Apple Silicon; đo thật ở T2, cập nhật `estimate.js` |
| Máy không biên dịch được Swift (lệch SDK như máy Trace) | Thấp | Thử lần lượt SDK như faces/person (đã thử: SDK CommandLineTools chạy được); vẫn lỗi thì job báo lỗi rõ, không dùng Whisper |

## Đã chốt (Trace 19/12/2026)
- Phim mẫu: Bound by the Blood Pendant. Không SRT, không Whisper, xuất body + hook như bình thường.
- Cờ cấp phim (không làm phim lẫn SRT/sub cứng). Không có sub dịch cho phim sub cứng.

## Câu hỏi mở
1. **25 fps trong sequence 30** (8 tập của phim mẫu): em đề xuất coi là lệch lớn → dựng theo thời gian thật (`realtime`, không Interpret, đúng tốc độ). Luật hiện tại chỉ bật realtime khi lệch > 1,5 lần; em hạ ngưỡng xuống 1,1 (23.976↔24 vẫn Interpret như cũ). Thay đổi này ảnh hưởng cả phim thường có 25/30 lẫn — anh đồng ý không? Làm thành commit riêng `fix(scan): …` trước F20.
2. Nhánh: `main` đang có F19 dở chưa commit. Em tạo `feat/F20-burned-subs` và không đụng file F19 — hay anh muốn commit/cất F19 trước?
