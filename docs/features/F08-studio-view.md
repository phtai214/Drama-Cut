# F08 · Studio kết quả: xem (S4 phần đọc)

## Làm
- Danh sách timeline: B1, B2, các creative (badge A/B/C, scenario, độ dài).
- **Timeline** nền đặc (canvas hoặc SVG, mượt 60fps): track Hook (A/B màu, C sọc chéo "AI hook Ns"), track Body tô màu theo tập, track Sub (khối câu, câu CLIPPED gạch đỏ), track sóng âm (tạo bằng ffmpeg `showwavespic` hoặc tính peak, cache), thước timecode mono, zoom, rê chuột → thumbnail (từ contact sheet) + câu thoại. Vẽ dần khi load.
- `services/preview.js`: render preview 540p có sub burn-in (trim theo frame + setpts theo seqFps + atempo khi clip khác fps, giống cách đã kiểm chứng), cache theo hash plan.
- **Player** nền đặc + thanh điều khiển nổi kính: play, J/K/L, nhảy điểm cắt trước/sau, tốc độ; đồng bộ playhead với timeline.
- So sánh **B1 | B2** cạnh nhau.
- Inspector: đoạn đang chọn (tập, src IN/OUT, lý do từ plan.notes/beats, ảnh frame IN và OUT), assumptions + edgeTrims của Claude, warnings.

## Nghiệm thu
- [ ] Mở job Gold Digger: timeline đúng thời lượng từng đoạn (so với EDL), click đoạn → player nhảy đúng.
- [ ] Sub trong preview khớp thoại (kiểm thử như đã làm: lấy frame ở 5–7 câu rải đều).
- [ ] Mượt khi zoom/cuộn, đẹp ở mọi theme.
