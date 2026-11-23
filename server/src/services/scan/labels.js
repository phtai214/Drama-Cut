// Tên file → số tập. Video và SRT dùng chung luật: "1"→E1, "2_"/"2_0"→E2, "2_A"/"2_1"→E2.1, "2_B"/"2_2"→E2.2.
// Tiền tố E/EP/Episode, số 0 đứng đầu và đuôi ngôn ngữ (_EN, .eng…) được bỏ qua; tên khác (vd. "trailer") không có nhãn.
const collator = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });

export const naturalCompare = (a, b) => collator.compare(a, b);
export const stem = (file) => file.replace(/\.[^.]+$/, '');

const NAME = /^(?:ep?(?:isode)?)?[\s._-]*(\d{1,4})(?:[\s._-]+([a-z]|\d{1,2}))?[\s._-]*$/i;
// Đuôi ngôn ngữ của file sub ("EP10_EN.srt", "3.eng.srt", "5 (KR).srt"): bỏ trước khi đọc số tập (Trace 23/11/2026,
// SRT_clean đặt tên EPn_EN). Chỉ từ ≥ 2 chữ cái nên "2_A" (tập E2.1) không bị nhầm.
const LANG_TAG = /[\s._-]*[([]?(?:en|eng|english|kr|ko|kor|korean|jp|ja|jpn|japanese|cn|zh|chs|chi|chinese|vi|vie|vn)[)\]]?$/i;

export function parseEpisodeName(file) {
  const m = NAME.exec(stem(file).replace(LANG_TAG, ''));
  if (!m) return null;
  const n = Number(m[1]);
  const suffix = m[2];
  let sub = 0;
  if (suffix) sub = /\d/.test(suffix) ? Number(suffix) : suffix.toUpperCase().charCodeAt(0) - 64;
  return { n, sub, label: sub ? `E${n}.${sub}` : `E${n}` };
}

// "E2.1" → [2, 1]; nhãn user sửa tay cũng phải theo dạng này
export const LABEL_RE = /^E(\d{1,4})(?:\.(\d{1,2}))?$/;
export function labelKey(label) {
  const m = LABEL_RE.exec(label ?? '');
  return m ? [Number(m[1]), Number(m[2] ?? 0)] : null;
}

// Tập có nhãn xếp theo số tập, cùng nhãn thì theo tên file; tập không nhãn để cuối
export function compareEpisodes(a, b) {
  const ka = labelKey(a.label);
  const kb = labelKey(b.label);
  if (ka && kb) return ka[0] - kb[0] || ka[1] - kb[1] || naturalCompare(a.file, b.file);
  if (ka || kb) return ka ? -1 : 1;
  return naturalCompare(a.file, b.file);
}
