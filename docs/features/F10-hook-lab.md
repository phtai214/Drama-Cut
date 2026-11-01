# F10 · Hook Lab (S5) + ảnh tham chiếu

## Làm
- Đọc `hooks.json` của mọi job → Kanban Ý tưởng / Đang gen / Xong, thẻ kính (tiêu đề, loại, tag mức độ, creative gắn, ảnh ref thu nhỏ). Kéo thả giữa cột (spring motion).
- Chi tiết thẻ: ý tưởng, start frame, nhịp, overlay, prompt + negative (nút copy), liên kết cliffhanger; loại A/B: đoạn nguồn + nút mở trong Player.
- `services/refs.js`: xuất PNG full-res tại các `refs` (tập @ giây) vào `<batch>/_Refs/<Ten>_E8_110.5.png`; cho user chọn lại frame khác bằng thanh trượt quanh thời điểm đó (±3s, xem trước).
- Lọc theo phim / loại / mức độ; đánh dấu đã dùng; ghi `_Docs/<SHOW>_Hook_Ideas.md` + `<V>/<V>_Hook.md`.

## Nghiệm thu
- [ ] Copy prompt đúng nguyên văn; ảnh ref xuất đúng frame.
- [ ] Trạng thái lưu vào hooks.json, mở lại vẫn còn.
