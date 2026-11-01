// Đọc SRT và xuống dòng không mồ côi (không dòng nào 1 chữ), port 1-1 từ engine-reference/build_cuts.py.
// Độ dài tính theo code point như len() của Python để sub tiếng Hàn/emoji vẫn khớp golden.
import { srtTime } from './timecode.js';

export const textLen = (s) => Array.from(s).length;
const join = (words) => words.join(' ');
const splitWords = (s) => s.split(/\s+/).filter(Boolean);

export const PUNCT = /[.,!?;:…—–-]$/;
export const WEAK = new Set(['a', 'an', 'the', 'to', 'of', 'on', 'in', 'at', 'and', 'or', 'but', 'my', 'your', 'his', 'her', 'our', 'their', 'for', 'with', 'from', 'by', 'is', 'are', 'was', 'i', 'you', 'we', 'this', 'that']);

// Nội dung file SRT → [[start, end, text]]; khối không có dòng "-->" bị bỏ qua
export function parseSrt(content) {
  const cues = [];
  const body = content.replace(/^\uFEFF/, '').replace(/\r/g, '').trim();
  for (const block of body.split(/\n\s*\n/)) {
    const lines = block.split('\n');
    const i = lines.findIndex((l) => l.includes('-->'));
    if (i < 0) continue;
    const [a, z] = lines[i].split('-->');
    const text = lines.slice(i + 1).map((x) => x.trim()).filter(Boolean).join(' ');
    cues.push([srtTime(a), srtTime(z), text]);
  }
  return cues;
}

// Chia 2 dòng tốt nhất: mỗi dòng ≥2 chữ và ≤mx ký tự; ưu tiên cân, ngắt sau dấu câu, tránh kết dòng bằng từ yếu
export function twoLines(words, mx) {
  let best = null;
  for (let i = 2; i < words.length - 1; i++) {
    const a = join(words.slice(0, i));
    const b = join(words.slice(i));
    if (textLen(a) > mx || textLen(b) > mx) continue;
    const prev = words[i - 1];
    const score = Math.abs(textLen(a) - textLen(b)) - (PUNCT.test(prev) ? 6 : 0) + (WEAK.has(prev.toLowerCase()) ? 5 : 0);
    if (best === null || score < best[0]) best = [score, [a, b]];
  }
  return best ? best[1] : null;
}

// Chia chữ thành các khúc ≤limit ký tự, mỗi khúc ≥2 chữ khi được, ưu tiên ngắt ở dấu câu
export function chunks(words, limit) {
  const res = [];
  let cur = [];
  for (const w of words) {
    if (cur.length && textLen(join([...cur, w])) > limit) {
      // lùi về dấu câu gần nhất trong cur nếu hai bên vẫn còn chữ
      let k = null;
      for (let j = 2; j < cur.length; j++) if (PUNCT.test(cur[j - 1])) k = j;
      if (k && cur.length - k >= 1) {
        res.push(cur.slice(0, k));
        cur = cur.slice(k);
      } else {
        res.push(cur);
        cur = [];
      }
    }
    cur.push(w);
  }
  if (cur.length) res.push(cur);
  // khúc 1 chữ thì mượn chữ từ khúc trước, hoặc gộp vào khúc trước
  for (let j = res.length - 1; j > 0; j--) {
    if (res[j].length === 1 && res[j - 1].length > 2) res[j].unshift(res[j - 1].pop());
    else if (res[j].length === 1) res[j - 1].push(...res.splice(j, 1)[0]);
  }
  if (res.length > 1 && res[0].length === 1) {
    res[1] = [...res[0], ...res[1]];
    res.shift();
  }
  return res;
}

// Một cue → [[start, end, text có \n]]; câu dài tách thành nhiều cue, thời lượng chia theo tỉ lệ ký tự
export function wrapCue(x, y, text, sub) {
  const mx = sub.max_chars;
  const words = splitWords(text);
  if (!words.length) return [];
  if (textLen(text) <= mx || words.length < 4) return [[x, y, text]];
  if (!sub.single_line) {
    const tl = twoLines(words, mx);
    if (tl) return [[x, y, tl.join('\n')]];
  }
  const parts = chunks(words, sub.single_line ? mx : 2 * mx);
  const tot = parts.reduce((sum, p) => sum + textLen(join(p)), 0);
  const res = [];
  let t = x;
  for (const p of parts) {
    let s = join(p);
    const d = ((y - x) * textLen(s)) / tot;
    if (!sub.single_line && textLen(s) > mx) s = (twoLines(p, mx) ?? [s]).join('\n');
    res.push([t, t + d, s]);
    t += d;
  }
  return res;
}
