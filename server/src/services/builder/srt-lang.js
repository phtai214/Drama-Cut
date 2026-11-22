// Ngắt dòng sub theo ngôn ngữ (F18). en/ko (có khoảng trắng) dùng lại wrapCue của bản gốc; ja/zh ngắt theo ký tự.
// Luật ja/zh: tối đa 2 dòng ≤ mx ký tự; không mở dòng bằng dấu đóng/dấu câu (kinsoku), không kết dòng bằng dấu mở;
// mỗi dòng ≥ MIN_LINE ký tự (không chữ mồ côi); ưu tiên ngắt sau dấu câu, rồi sau trợ từ tiếng Nhật; hai dòng cân nhau.
// Câu dài hơn 2 dòng thì tách cue, thời lượng chia theo tỉ lệ ký tự như wrapCue.
import { LANGS } from '../subs/langs.js';
import { wrapCue } from './srt.js';

const MIN_LINE = 3;
// Không được đứng đầu dòng
const NO_START = new Set([...'、。，．,.！？!?：；:;）)」』】〉》”’…ー〜～ぁぃぅぇぉっゃゅょゎァィゥェォッャュョヮ・']);
// Không được đứng cuối dòng
const NO_END = new Set([...'（(「『【〈《“‘']);
const PUNCT = new Set([...'、。，！？!?；;：:…']);
const JA_PARTICLE = new Set([...'はがをにでとのもへや']);

const chars = (s) => Array.from(s.replace(/\s+/g, (m, i, all) => (/[\x21-\x7e]/.test(all[i - 1] ?? '') && /[\x21-\x7e]/.test(all[i + m.length] ?? '') ? ' ' : '')));

// Điểm ngắt sau ký tự thứ i (1..n-1) có hợp lệ không, và thưởng điểm khi ngắt đẹp
function breakScore(cs, i) {
  if (NO_START.has(cs[i]) || NO_END.has(cs[i - 1])) return null;
  // Không cắt giữa một từ Latin/số (tên riêng, "OK", "100")
  if (/[A-Za-z0-9]/.test(cs[i - 1]) && /[A-Za-z0-9]/.test(cs[i])) return null;
  if (PUNCT.has(cs[i - 1])) return 6;
  if (JA_PARTICLE.has(cs[i - 1])) return 2;
  return 0;
}

// Chia 2 dòng tốt nhất; không có cách hợp lệ thì null
export function twoLinesChars(cs, mx) {
  let best = null;
  for (let i = MIN_LINE; i <= cs.length - MIN_LINE; i++) {
    if (i > mx || cs.length - i > mx) continue;
    const bonus = breakScore(cs, i);
    if (bonus === null) continue;
    const score = Math.abs(cs.length - 2 * i) - bonus;
    if (best === null || score < best[0]) best = [score, i];
  }
  return best ? [cs.slice(0, best[1]).join('').trim(), cs.slice(best[1]).join('').trim()] : null;
}

// Tách câu dài thành các khúc ≤ limit ký tự, lùi về điểm ngắt đẹp gần nhất (≥ nửa khúc) khi có
function chunksChars(cs, limit) {
  const res = [];
  let start = 0;
  while (cs.length - start > limit) {
    let cut = start + limit;
    for (let i = start + limit; i >= start + Math.ceil(limit / 2); i--) {
      const s = breakScore(cs, i);
      if (s !== null && s >= 6) {
        cut = i;
        break;
      }
    }
    while (cut > start + MIN_LINE && breakScore(cs, cut) === null) cut--;
    res.push(cs.slice(start, cut));
    start = cut;
  }
  const rest = cs.slice(start);
  // Khúc cuối quá ngắn thì mượn từ khúc trước
  if (res.length && rest.length < MIN_LINE) {
    const prev = res.pop();
    const all = [...prev, ...rest];
    const mid = Math.ceil(all.length / 2);
    res.push(all.slice(0, mid), all.slice(mid));
  } else res.push(rest);
  return res;
}

// Ngắt một cue theo ký tự → [[start, end, text có \n]]
export function wrapChars(x, y, text, mx) {
  const cs = chars(text.trim());
  if (!cs.length) return [];
  if (cs.length <= mx) return [[x, y, cs.join('')]];
  const two = cs.length <= 2 * mx ? twoLinesChars(cs, mx) : null;
  if (two) return [[x, y, two.join('\n')]];
  // Mỗi khúc ≤ 2 dòng; khúc nào không chia 2 dòng hợp lệ được (vd. dấu câu rơi đúng chỗ ngắt) thì tách tiếp thành cue 1 dòng
  const units = chunksChars(cs, 2 * mx).flatMap((p) => {
    if (p.length <= mx) return [[p, p.join('')]];
    const lines = twoLinesChars(p, mx);
    return lines ? [[p, lines.join('\n')]] : chunksChars(p, mx).map((q) => [q, q.join('')]);
  });
  const tot = units.reduce((sum, [p]) => sum + p.length, 0);
  const res = [];
  let t = x;
  for (const [p, text] of units) {
    const d = ((y - x) * p.length) / tot;
    res.push([t, t + d, text]);
    t += d;
  }
  return res;
}

// Một cue của ngôn ngữ lang → các cue đã ngắt dòng; mx = ký tự/dòng (Cài đặt), không có thì mặc định của ngôn ngữ
export function wrapLang(x, y, text, lang, mx = LANGS[lang].maxChars) {
  if (LANGS[lang].script === 'char') return wrapChars(x, y, text, mx);
  return wrapCue(x, y, text, { max_chars: mx, single_line: false });
}
