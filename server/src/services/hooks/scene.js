// Loại cảnh của hook A/B (luật hook A/B, Trace chốt 03/11/2026; thêm `sexy` 29/11/2026): hôn/cảnh nóng, đánh nhau/VFX,
// sensational sexy (khoe dáng/bikini), cứu/đỡ đòn,
// vả mặt/trả thù, ghen/bắt quả tang. Claude chưa ghi trường `scene` nên đoán từ `why` (tiếng Việt hoặc Anh);
// user chọn lại trong Hook Lab thì lưu `scene` vào hooks.json và thôi đoán.
export const SCENES = ['kiss', 'fight', 'sexy', 'rescue', 'slap', 'caught', 'other'];

const RULES = [
  ['caught', /bắt quả tang|bị bắt gặp|ghen|caught|jealous/i],
  ['slap', /vả mặt|cái tát|tát|trả thù|slap|revenge/i],
  ['rescue', /cứu|đỡ đòn|che chắn|rescue|saves?\b|shield/i],
  ['fight', /đánh nhau|đánh(?! dấu)|vfx|biến hình|cắn xé|fight|battle|transform/i],
  ['kiss', /hôn|cảnh nóng|thân mật|kiss|intima/i],
  ['sexy', /khoe|bikini|đồ bơi|áo tắm|gợi cảm|sexy|sensational|swimsuit/i],
];

// `why` thường mở bằng hành động chính ("Cảnh hôn trên giường…", "Đánh nhau VFX…"): lấy loại khớp sớm nhất trong câu
export function guessScene(text) {
  const s = String(text ?? '').normalize('NFC');
  let best = { scene: 'other', at: Infinity };
  for (const [scene, re] of RULES) {
    const at = s.search(re);
    if (at >= 0 && at < best.at) best = { scene, at };
  }
  return best.scene;
}
