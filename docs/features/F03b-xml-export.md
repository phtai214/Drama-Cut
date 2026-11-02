# F03b · Builder xuất Premiere XML (thay EDL làm đầu ra chính)

Quyết định ngày 02/11/2026, đã thử thật với Gold Digger Batch03 trên Premiere 26.5.2.

## Vì sao
- **EDL hỏng trên Premiere 26.5:** khi Import EDL rồi Link Media, clip chạy từ đầu file. Lý do là Premiere lấy Media Start của clip offline = source IN. Tick Align Timecode cũng không sửa được, nên sub lệch.
- **FCP7 XML (xmeml v4)** import thẳng, giữ đúng `<in>/<out>`, không cần Link Media. Thiếu media thì Locate 1 file, Premiere vẫn giữ đúng điểm cắt.
- **Đường dẫn có emoji/chữ Hàn** (ví dụ `4. 🟢[실사]…/Video(영상)`) làm Premiere báo "File Import Failure" khi import XML, và cả khi xuất XML. Vì vậy thư mục xuất phải có tên ASCII, mặc định `~/Downloads/claude_output/<SHOW>_Batch<NN>/`. Video gốc giữ nguyên chỗ cũ, XML trỏ tới bằng đường dẫn tuyệt đối.

## Tham chiếu
- `engine-reference/build_cuts_xml.py`: bản Python mới (giống script trong skill `drama-ua-cut` v6), thêm hàm `write_xml`. EDL chỉ ghi khi `plan.edl = true`. Đổi nhãn "EDL length" → "Timeline length" và "total EDL" → "timeline".
- `fixtures/plans-xml/gd_batch03_xml.json` + `fixtures/expected-xml/gd_batch03/`: đáp án sinh bằng bản Python mới. Cặp V7 (loại A) và V11 (loại C, lead-in 8s) là mẫu test. `GD_B1.xml` trùng (trừ `<uuid>`) với file Trace đã import thành công.
- `engine-reference/build_cuts.py` (bản EDL) và `fixtures/plans` + `fixtures/expected` hiện tại **giữ nguyên** cho tới khi xong F03b, để main không bị đỏ.

## Làm
- `services/builder/xml.js`: port `write_xml`. `<pathurl>` = `file://localhost` + đường dẫn tuyệt đối percent-encode (giữ `/`). `<file>` khai báo đầy đủ ở lần đầu, các lần sau chỉ `<file id/>`. Mỗi đoạn có 1 clip video và 2 clip audio mono (kênh 1, 2) có link. Record theo `seqFps`, source theo fps của clip. Loại C bắt đầu ở `round(ai_len*fps)`.
- Schema plan: thêm `srcdir` (bắt buộc), `clips[*].frames` (ffprobe `-count_packets`, F06 đo sẵn), `width`/`height` (mặc định 1080x1920), `edl` (mặc định false).
- `buildPlan` trả thêm `<name>.xml`. `.edl` chỉ có khi `plan.edl`.
- `report.js`: đổi nhãn như bản Python mới.
- Chuyển `engine-reference/build_cuts_xml.py` thành `build_cuts.py` chính. Cập nhật plan trong `fixtures/plans` (thêm `srcdir`, `frames`, hoặc `"edl": true` cho plan legacy cần giữ EDL), rồi `npm run golden:update` và gộp `plans-xml/` vào luồng golden chung.
- Golden test XML: so từng byte sau khi thay nội dung `<uuid>…</uuid>` bằng rỗng.
- Cài đặt (F02): thêm `outputRoot` (mặc định `~/Downloads/claude_output`, Trace chốt 02/11/2026). Màn Cài đặt có nút "Đổi thư mục" dùng `POST /api/system/pick-folder` (đã có ở F02) + nút "Mở trong Finder". Server kiểm tra thư mục ghi được, tự tạo nếu chưa có. Cảnh báo vàng nếu `outputRoot` hoặc folder video có ký tự ngoài ASCII (vẫn cho lưu). i18n đủ vi/ko/en.
- `job.outDir` (F05) = `<outputRoot>/<SHOW>_Batch<NN>`.

## Nghiệm thu
- [ ] Golden test XML + SRT + CutPlan + Report khớp từng byte với `fixtures/expected-xml/gd_batch03` (XML bỏ `<uuid>`).
- [ ] Plan legacy có `"edl": true` vẫn cho EDL giống hệt bản cũ.
- [ ] Trace import `GD_B1.xml` do tool xuất vào Premiere 26.5: 3 clip 9 → 10 → 11, kết thúc 00:03:23:21, kéo `.srt` vào khớp sub. Ghi kết quả vào STATUS.
