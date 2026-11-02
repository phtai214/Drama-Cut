# F05 · Wizard bước 2–4 + tạo job.json + lưu nháp

## Làm
- **Bước 2**: dải thumbnail tập, `RangeDual` Body (mặc định nửa đầu, bỏ nhánh phụ) và Hook trả phí; tổng thời lượng thô khoảng body; cảnh báo chồng khoảng.
- **Bước 3**: stepper số video → **Donut A:B:C** (quy tắc làm tròn trong `docs/00`, kéo chỉnh, tổng luôn = số video); số body và độ dài **từng body** (mặc định `defaultBodies(count)` ở `server/src/services/body-plan.js`: ≤4 video 1 body ~4:00, từ 5 video B1 3:00–3:30 + B2 ~6:30, chia đôi số video; mm:ss + slider, min < max) kèm bảng loại A/B/C mỗi body (`spreadTypes`); aiHookLen (mặc định 10s); định dạng xuất (mặc định từ `settings.exportFormats`); toggle Time; sub (ký tự/dòng, 1/2 dòng, **xem trước wrap trực tiếp** bằng hàm wrap của F03 dùng chung qua `shared/`); mức gợi cảm tối đa; ghi chú.
- **Bước 4**: tóm tắt, số tập đọc SRT / xem ảnh, ước tính thời gian (công thức đơn giản theo tổng phút + có Whisper không) và mức quota (thấp/vừa/cao theo số tập xem ảnh), cảnh báo (body có thể < min sau khi trừ ~3s/tập, fps lệch → nhắc Interpret Footage, thiếu SRT → Whisper).
- `POST /api/jobs` ghi `.dramacut/jobs/<jobId>/job.json` (schema docs/02), tính `nextV`, `batch`, `outDir`. Chưa chạy gì (F06 làm).
- Nháp wizard tự lưu (localStorage theo series), khôi phục khi mở lại. Chuyển bước có motion trượt + fade, validate từng bước.

## Nghiệm thu
- [ ] Unit test chia tỉ lệ: 10→4/3/3, 6→2/2/2, 4→2/1/1, 7, 3, 1.
- [ ] job.json hợp lệ schema.
- [ ] Không thể sang bước sau khi dữ liệu sai; thông báo lỗi rõ, đủ 3 ngôn ngữ.
