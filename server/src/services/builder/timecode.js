// Frame, timecode, giờ SRT và định dạng số, port từ engine-reference/build_cuts.py.
// Python làm tròn "về số chẵn" khi hòa (round(), f"{x:.2f}") còn JS làm tròn lên: phải bắt chước để golden khớp byte.

// round() của Python: hòa đúng .5 (trên giá trị nhị phân) thì về số chẵn
export function roundHalfEven(x) {
  const lo = Math.floor(x);
  const diff = x - lo;
  if (diff < 0.5) return lo;
  if (diff > 0.5) return lo + 1;
  return lo % 2 === 0 ? lo : lo + 1;
}

// f"{x:.{d}f}" của Python. toFixed chỉ khác khi x nằm đúng giữa hai số (vd 0.125, 2.5): JS lấy số lớn, Python lấy số chẵn.
export function fixed(x, d) {
  const s = x.toFixed(d);
  // toFixed(100) in đủ khai triển thập phân chính xác của double ở cỡ số giây/frame dùng trong app
  const [intPart, frac = ''] = Math.abs(x).toFixed(100).split('.');
  if (frac[d] !== '5' || /[^0]/.test(frac.slice(d + 1))) return s;
  const kept = frac.slice(0, d);
  const lastDigit = Number(d ? kept[d - 1] : intPart[intPart.length - 1]);
  if (lastDigit % 2 !== 0) return s;
  const sign = x < 0 ? '-' : '';
  return d ? `${sign}${intPart}.${kept}` : `${sign}${intPart}`;
}

// Giây nguồn → số frame theo fps của clip
export const toFrames = (t, fps) => roundHalfEven(t * fps);

// Frame → HH:MM:SS:FF; nb = fps danh nghĩa làm tròn (23.976 → 24, non-drop)
export function tc(f, nb) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(Math.floor(f / (nb * 3600)))}:${pad(Math.floor(f / (nb * 60)) % 60)}:${pad(Math.floor(f / nb) % 60)}:${pad(f % nb)}`;
}

// Giây → "m:ss.ss" cho báo cáo
export const hms = (s) => `${Math.floor(s / 60)}:${fixed(s % 60, 2).padStart(5, '0')}`;

// "00:01:02,345" (hoặc dấu chấm) → giây
export function srtTime(s) {
  const [h, m, r] = s.trim().split(':');
  const [sec, ms] = r.replace('.', ',').split(',');
  return parseInt(h, 10) * 3600 + parseInt(m, 10) * 60 + parseInt(sec, 10) + parseInt(ms, 10) / 1000;
}

// Giây → "00:01:02,345"
export function fmtSrt(t) {
  const ms = roundHalfEven(Math.max(t, 0) * 1000);
  const p = (n, w = 2) => String(n).padStart(w, '0');
  return `${p(Math.floor(ms / 3600000))}:${p(Math.floor(ms / 60000) % 60)}:${p(Math.floor(ms / 1000) % 60)},${p(ms % 1000, 3)}`;
}

// repr(float) của Python cho chuỗi cảnh báo: 13.0 thay vì 13
export const pyFloat = (x) => (Number.isInteger(x) ? x.toFixed(1) : String(x));
