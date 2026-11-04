# F09 · Studio: chỉnh sửa + QA + Xuất EDL_Cuts

## Làm
- Kéo mép đoạn trên timeline; **bám điểm đổi shot** gần nhất (±0.5s, hiện vạch hút), giữ luật 1-frame offset (OUT sớm ≥0.1s, IN muộn ≥0.05s so với scene); không cho kéo cắt ngang câu thoại (hiện cảnh báo, giữ phím Option để bỏ qua).
- Thêm/xóa đoạn, đổi body của creative, đổi hook (chọn từ beats `payoff/hook` của tập). Mọi chỉnh sửa qua `plan-validate`.
- `state/undo-redo.js` (⌘Z / ⇧⌘Z), lưu plan (`PUT /api/results/:jobId/plan`), **Build lại** (nhanh, không gọi Claude).
- `services/qa.js`: frame tại mọi IN và OUT−1 frame, phát hiện frame đen/trắng tại điểm cắt, đoạn < 1s, hình đứng > 0.5s ở đuôi; hiện dạng dải ảnh trong Inspector + badge cảnh báo trên timeline.
- **Xuất**: ghi `<outputRoot>/<SHOW>_Batch<NN>/` (mặc định `~/Downloads/claude_output`, XML + SRT, xem F03b) đúng cấu trúc docs/02 (không ghi đè: nếu tồn tại thì hỏi), cập nhật `series.nextV/nextBatch`, cập nhật story bible (phần "Output đã giao").

## Nghiệm thu
- [x] Undo/redo đúng qua 20 thao tác (`web/test/edit-model.test.js`).
- [x] Kéo mép bám shot đúng (e2e trên điểm đổi shot đo thật); validator chặn vi phạm luật (Xuất khóa khi còn lỗi).
- [ ] File xuất import được vào Premiere (kiểm tra thủ công lần đầu, ghi kết quả vào STATUS.md). Builder giống từng byte bản đã import được ở F03b; còn chờ Trace kiểm.

## Bổ sung (Trace yêu cầu 03/11/2026, khi duyệt F08; làm ở session F09, nhánh `feat/F09` từ main sau khi merge F08)
Mục tiêu: editor chỉnh xong và xuất ngay trong Studio, không phải sửa lại trong Premiere.
- **Chỉnh trên timeline** (canvas F08 `screens/studio/timeline-view.js`, đã có kéo tua + click chọn đoạn):
  - Kéo mép đoạn đổi IN/OUT, bám điểm đổi shot (`episodes/Ex.json` `scenes`, ±0.5s, vạch hút); không cắt ngang câu (`cues`), giữ Option để bỏ qua.
  - **Thêm cut**: phím `B` hoặc ⌘K (như Premiere) cắt đôi đoạn tại playhead.
  - Xóa đoạn (Delete, đoạn sau dồn lên), thêm đoạn từ tập khác (chọn tập + IN/OUT trên dải contact sheet), đổi hook của creative (chọn từ beats `payoff/hook`).
  - Undo/redo ⌘Z / ⇧⌘Z (`state/undo-redo.js`), tự lưu plan (`PUT /api/results/:jobId/plan`).
  - Mỗi lần sửa: dựng lại timeline + sub ngay (`buildPlan(plan, { formats: [] })`, không gọi Claude) và chạy `plan-validate` (tập chỉ đi tới, body min/max, hook 1 tập 15–30s, không cắt thoại); lỗi hiện ngay trên timeline + Inspector.
  - **Body dùng chung**: sửa B1 đổi mọi creative dùng B1 → hiện rõ "Ảnh hưởng N creative"; hook sửa riêng từng creative.
  - Preview tự dựng lại theo hash (đã có ở F08, ~10–15s), timeline vẫn chỉnh được trong lúc dựng.
- **Nút Xuất trong Studio** (thanh trên): dòng "Xuất vào … [Đổi]" như Wizard bước 4; ghi `<outputRoot>/<SHOW>_BatchNN/` mỗi timeline XML + **SRT khớp đúng XML đó** (cùng plan, cùng builder golden), `_All.xml`, `_Docs/` CutPlan + Report; folder đã có thì hỏi, không ghi đè; cập nhật `nextV/nextBatch`, story bible "Output đã giao". Tùy chọn "Chỉ xuất hook" (nợ F05/F09).
- QA như mục Làm ở trên (dải frame tại điểm cắt, đen/trắng, đoạn < 1s, đứng hình đuôi).
- Quy trình: viết plan chi tiết (file, API, edge case, test) → chờ Trace duyệt → mới code.

## Nợ sau khi duyệt (Trace 04/11/2026)
- Preview phải cập nhật tức thì khi cắt/kéo mép, không dựng lại bằng ffmpeg mỗi lần sửa. Hướng làm ghi ở `docs/STATUS.md` (Nợ kỹ thuật, mục F09 · Preview cập nhật tức thì).
