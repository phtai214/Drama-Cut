// Chữ OCR từng frame → câu sub có mốc (F20). Hàm thuần: không đọc đĩa, không gọi Vision.
// Frame i lấy ở giây i/fps (ffmpeg fps=N). Mốc câu ước ở giữa hai frame: đầu câu = (frame đầu − ½)/fps,
// cuối câu = (frame cuối + ½)/fps, lệch tối đa ½ frame lấy mẫu (1/12s ở 6 fps).

export const OCR_DEFAULTS = {
  fps: 6,
  band: [0.5, 0.9], // dải dọc khung hình chứa sub (phim mẫu: 62–80%); thẻ tên nhân vật ở ~35% nằm ngoài
  minConf: 0.3,
  staticShare: 0.6, // chữ có mặt > 60% số frame của tập là logo / watermark, không phải thoại
  same: 0.8, // độ giống tối thiểu để hai frame là cùng một câu (OCR hay lệch vài ký tự: mine/mıne)
  gap: 1, // số frame trống tối đa giữa hai lần thấy cùng câu (OCR trượt một frame) vẫn gộp
  // Sub căn giữa theo một trục cố định (phim mẫu: 95% dòng lệch trục ≤ 0.04 khung). Thẻ tên nhân vật ("Allen Voss"
  // lệch trái), chữ trong cảnh (màn hình, giấy tờ) lệch trục → bỏ
  axisTol: 0.06,
  // Frame quá nhiều dòng (màn hình, giấy tờ, thẻ tựa phim) là chữ trong cảnh: dòng nằm trên trục cũng không tin được.
  // Sub tối đa 3–4 dòng, thêm thẻ tên nhân vật là 5
  maxLines: 5,
  minFrames: 2, // câu sub thật hiện ≥ ½s; chữ cảnh OCR đọc lệch mỗi frame một kiểu → bỏ câu chỉ thấy 1 frame
};

const cx = (l) => l.b[0] + l.b[2] / 2;
const median = (a) => {
  const x = [...a].sort((p, q) => p - q);
  return x.length ? x[Math.floor((x.length - 1) / 2)] : null;
};

const keyOf = (s) => s.toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}]+/gu, '');
const hasWord = (s) => /[\p{L}\p{N}]/u.test(s);

// Độ giống 0..1 theo khoảng cách sửa (Levenshtein) trên chữ đã bỏ dấu câu, khoảng trắng, hoa/thường
export function similarity(a, b) {
  const x = keyOf(a);
  const y = keyOf(b);
  if (x === y) return 1;
  if (!x || !y) return 0;
  // OCR trượt một dòng của sub 2–3 dòng: phần đọc được nằm trọn trong câu đầy đủ
  if (Math.min(x.length, y.length) >= 6 && (x.includes(y) || y.includes(x))) return 1;
  let prev = Array.from({ length: y.length + 1 }, (_, j) => j);
  for (let i = 1; i <= x.length; i++) {
    const cur = [i];
    for (let j = 1; j <= y.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (x[i - 1] === y[j - 1] ? 0 : 1));
    prev = cur;
  }
  return 1 - prev[y.length] / Math.max(x.length, y.length);
}

// frames: mỗi frame mảng dòng { t, b, c } (b theo ảnh dải sub) → mỗi frame một chuỗi (rỗng = không có sub)
export function frameTexts(frames, o = {}) {
  const { minConf, staticShare, axisTol, maxLines } = { ...OCR_DEFAULTS, ...o };
  const good = frames.map((lines) => (lines ?? []).filter((l) => l?.t && l.c >= minConf && hasWord(l.t)));
  // Trục sub của tập: trung vị tâm dòng ở các frame ít dòng (frame nhiều dòng thường là chữ trong cảnh)
  const axis = median(good.filter((ls) => ls.length && ls.length <= 3).flat().map(cx)) ?? 0.5;
  const kept = good.map((ls) => (ls.length > maxLines ? [] : ls.filter((l) => Math.abs(cx(l) - axis) <= axisTol)));
  // Dòng xuất hiện ở quá nhiều frame (logo kênh, watermark) → bỏ ở mọi frame
  const seen = new Map();
  for (const lines of kept) for (const k of new Set(lines.map((l) => keyOf(l.t)))) seen.set(k, (seen.get(k) ?? 0) + 1);
  const limit = Math.max(2, kept.length * staticShare);
  return kept.map((lines) => lines
    .filter((l) => seen.get(keyOf(l.t)) <= limit)
    .sort((p, q) => p.b[1] - q.b[1] || p.b[0] - q.b[0])
    .map((l) => l.t.trim())
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim())
    .map(tidy);
}

// Rác OCR hay gặp ở mép chữ (viền sub bị đọc thành "•", ".••Easy."); giữ "..." mở câu vì là dấu thật
const tidy = (text) => text.replace(/[•·●▪■◦]+/g, '').replace(/^\.(?=\p{L})/u, '').replace(/\s+/g, ' ').trim();

// Chữ đại diện của một câu: bản đọc "giải thích" được nhiều frame nhất (frame đọc thiếu một dòng nằm trọn trong
// bản đủ dòng); hòa thì bản dài hơn
function bestVariant(counts) {
  let best = null;
  for (const [t] of counts) {
    const k = keyOf(t);
    let n = 0;
    for (const [u, m] of counts) if (k.includes(keyOf(u))) n += m;
    if (!best || n > best[1] || (n === best[1] && t.length > best[0].length)) best = [t, n];
  }
  return best[0];
}

// texts: chuỗi từng frame → [{ s, e, t }] (giây nguồn, 3 số lẻ), cắt trong [0, dur]
export function textsToCues(texts, o = {}) {
  const { fps, same, gap, minFrames } = { ...OCR_DEFAULTS, ...o };
  const dur = o.dur ?? Infinity;
  const runs = [];
  let cur = null;
  texts.forEach((t, i) => {
    if (!t) return;
    // Cùng câu: giống câu đang mở và không cách quá `gap` frame trống
    if (cur && i - cur.last - 1 <= gap && similarity(t, bestVariant(cur.counts)) >= same) {
      cur.last = i;
      cur.n += 1;
      cur.counts.set(t, (cur.counts.get(t) ?? 0) + 1);
      return;
    }
    cur = { first: i, last: i, n: 0, counts: new Map([[t, 1]]) };
    runs.push(cur);
  });
  const r3 = (x) => Math.round(x * 1000) / 1000;
  return runs.filter((r) => r.n + 1 >= minFrames).map((r) => ({
    s: r3(Math.max(0, (r.first - 0.5) / fps)),
    // Câu còn trên hình ở frame lấy mẫu cuối: kéo tới hết tập
    e: r3(Math.min(dur, r.last === texts.length - 1 && dur < Infinity ? dur : (r.last + 0.5) / fps)),
    t: bestVariant(r.counts),
  })).filter((c) => c.e > c.s);
}
