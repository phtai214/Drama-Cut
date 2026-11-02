# F09 · Studio: chỉnh sửa + QA + Xuất EDL_Cuts

## Làm
- Kéo mép đoạn trên timeline; **bám điểm đổi shot** gần nhất (±0.5s, hiện vạch hút), giữ luật 1-frame offset (OUT sớm ≥0.1s, IN muộn ≥0.05s so với scene); không cho kéo cắt ngang câu thoại (hiện cảnh báo, giữ phím Option để bỏ qua).
- Thêm/xóa đoạn, đổi body của creative, đổi hook (chọn từ beats `payoff/hook` của tập). Mọi chỉnh sửa qua `plan-validate`.
- `state/undo-redo.js` (⌘Z / ⇧⌘Z), lưu plan (`PUT /api/results/:jobId/plan`), **Build lại** (nhanh, không gọi Claude).
- `services/qa.js`: frame tại mọi IN và OUT−1 frame, phát hiện frame đen/trắng tại điểm cắt, đoạn < 1s, hình đứng > 0.5s ở đuôi; hiện dạng dải ảnh trong Inspector + badge cảnh báo trên timeline.
- **Xuất**: ghi `<outputRoot>/<SHOW>_Batch<NN>/` (mặc định `~/Downloads/claude_output`, XML + SRT, xem F03b) đúng cấu trúc docs/02 (không ghi đè: nếu tồn tại thì hỏi), cập nhật `series.nextV/nextBatch`, cập nhật story bible (phần "Output đã giao").

## Nghiệm thu
- [ ] Undo/redo đúng qua 20 thao tác.
- [ ] Kéo mép bám shot đúng; validator chặn vi phạm luật.
- [ ] File xuất import được vào Premiere (kiểm tra thủ công lần đầu, ghi kết quả vào STATUS.md).
