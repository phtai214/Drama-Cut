# F04 · Quét series + Thư viện (S1) + bước 1 Wizard (ghép tập)

## Làm
- `services/scan.js`: quét folder video (mp4/mov), sắp xếp tự nhiên, suy ra label tập từ tên file (`1.mp4`→E1, `2_A.mp4`→E2.1, `2_B`→E2.2, `2_.mp4`→E2); quét folder SRT, ghép theo số; phát hiện: tên lệch, thiếu SRT, fps khác số đông, file trùng số. Cho user sửa map (`PUT /api/series/:id/mapping`).
- `services/probe.js`: ffprobe song song tối đa 3 (thời lượng, fps, kích thước).
- Ghi `.dramacut/series.json`, thêm vào `knownSeries`.
- Poster: frame ở ~40% tập giữa của khoảng body (tạm, F06 làm tốt hơn), thumbnail mỗi tập 1 frame.
- **S1 Thư viện** đầy đủ (lưới thẻ kính, lọc, sắp xếp, inspector danh sách tập, nền poster mờ, empty state).
- **Wizard bước 1** (S2) dùng dữ liệu thật: bảng ghép, ô cảnh báo vàng, sửa map, đánh dấu nhánh phụ, tên phim + mã + original/supplied.

## Nghiệm thu
- [ ] Test scan với cây file giả lập đúng các ca của Gold Digger (`2_.mp4`, `2_A` dùng sub `2_2.srt`, `2_B` nhánh phụ, fps 23.976 vs 24).
- [ ] Mở folder Gold Digger thật: bảng ghép đúng, cảnh báo đúng.
- [ ] S1 đẹp ở mọi theme/ngôn ngữ, Playwright screenshot.
