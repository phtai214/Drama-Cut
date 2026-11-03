// Hàm thuần của Studio: timecode, màu tập, tìm đoạn/câu tại thời điểm, điểm cắt, đổi thời gian ↔ pixel, ô contact sheet.

// Như builder: Python round() (hòa về số chẵn) để TC khớp CutPlan/EDL
export function roundHalfEven(x) {
  const lo = Math.floor(x);
  const d = x - lo;
  if (d !== 0.5) return d < 0.5 ? lo : lo + 1;
  return lo % 2 === 0 ? lo : lo + 1;
}

const pad = (n) => String(n).padStart(2, '0');

// Frame → HH:MM:SS:FF (non-drop, nb = fps danh nghĩa làm tròn: 23.976 → 24)
export function tc(frames, fps) {
  const nb = roundHalfEven(fps);
  const f = Math.max(0, Math.round(frames));
  return `${pad(Math.floor(f / (nb * 3600)))}:${pad(Math.floor(f / (nb * 60)) % 60)}:${pad(Math.floor(f / nb) % 60)}:${pad(f % nb)}`;
}

// Giây timeline → TC theo fps sequence
export const recTc = (sec, fps) => tc(roundHalfEven(sec * fps), fps);

// "m:ss" cho thước timeline (ngắn, mono)
export function clock(sec) {
  const s = Math.max(0, Math.floor(sec + 1e-6));
  return `${Math.floor(s / 60)}:${pad(s % 60)}`;
}

// Màu tập theo số tập (E3 → --ep2), giống thước thời lượng ở Thư viện; nhãn lạ → --ep0
export function episodeTone(label) {
  const n = Number(/(\d+)/.exec(label ?? '')?.[1]);
  return Number.isFinite(n) && n > 0 ? (n - 1) % 10 : 0;
}

export const fpsOf = (pair) => (pair ? pair[0] / pair[1] : 24);

// Đoạn chứa giây t (theo record); khoảng AI lead-in → null
export function segmentAt(tl, t) {
  return tl.segments.find((s) => t >= s.recIn && t < s.recOut) ?? null;
}

export function cueAt(tl, t) {
  return tl.cues.find((c) => t >= c.s && t < c.e) ?? null;
}

// Giây nguồn của clip tại giây timeline t: Interpret thì frame nguồn chạy theo fps sequence, realtime giữ nguyên
export function sourceTime(seg, t, fps) {
  const k = seg.realtime ? 1 : fps / seg.cfps;
  return seg.srcIn + (t - seg.recIn) * k;
}

// Các điểm cắt (đầu mỗi đoạn + cuối timeline), dùng cho ↑/↓ và vạch mảnh trên timeline
export function cutPoints(tl) {
  const pts = new Set([0, ...tl.segments.map((s) => s.recIn), tl.len]);
  return [...pts].sort((a, b) => a - b);
}

// Điểm cắt kế tiếp (dir 1) / trước đó (dir -1) so với t; sai số nửa frame để đứng ngay điểm cắt vẫn nhảy được
export function nextCut(tl, t, dir, fps = 24) {
  const eps = 0.5 / fps;
  const pts = cutPoints(tl);
  if (dir > 0) return pts.find((p) => p > t + eps) ?? tl.len;
  return [...pts].reverse().find((p) => p < t - eps) ?? 0;
}

// Thu phóng: px mỗi giây, giới hạn để vừa khung (min) và thấy từng frame (max)
export const ZOOM_MAX = 240;
export function fitZoom(len, width) {
  return len > 0 && width > 0 ? width / len : 1;
}
export const clampZoom = (z, min) => Math.min(ZOOM_MAX, Math.max(min, z));
export const clampScroll = (x, len, zoom, width) => Math.max(0, Math.min(x, len * zoom - width));

// Phóng quanh một điểm (vị trí chuột): giây dưới chuột đứng yên
export function zoomAround({ zoom, scroll }, nextZoom, anchorPx) {
  const t = (scroll + anchorPx) / zoom;
  return { zoom: nextZoom, scroll: t * nextZoom - anchorPx };
}

// Bước vạch thước: số giây "đẹp" sao cho hai vạch cách nhau ≥ minPx
const STEPS = [1, 2, 5, 10, 15, 30, 60, 120, 300];
export function rulerStep(zoom, minPx = 64) {
  return STEPS.find((s) => s * zoom >= minPx) ?? STEPS.at(-1);
}

// Contact sheet 1 fps lưới 12×6 (docs/02): ô của giây sec → trang + cột + hàng
export const SHEET = { cols: 12, rows: 6, w: 144, h: 256 };
export function sheetCell(sheets, sec) {
  const s = Math.max(0, Math.floor(sec));
  const per = SHEET.cols * SHEET.rows;
  const page = Math.floor(s / per);
  if (!sheets?.[page]) return null;
  const i = s % per;
  return { file: sheets[page], col: i % SHEET.cols, row: Math.floor(i / SHEET.cols) };
}

// Lý do chọn đoạn: hook (desc của creative), beat của tập chồng lên đoạn nguồn, ghi chú của creative
export function segmentReasons(seg, { output, episode }) {
  const out = [];
  if (seg.part === 'hook' && output?.hookDesc) out.push({ kind: 'hook', text: output.hookDesc });
  for (const b of episode?.beats ?? []) {
    const end = b.end ?? b.t;
    if (end > seg.srcIn && b.t < seg.srcOut) out.push({ kind: b.kind, text: b.desc, score: b.score ?? null, t: b.t });
  }
  return out;
}

// Danh sách bên trái: body trước rồi creative (server đã xếp), độ dài và nhãn loại
export function listRow(tl) {
  return {
    name: tl.name,
    kind: tl.kind,
    tag: tl.kind === 'body' ? tl.body : tl.type,
    scenario: tl.summary?.scenario ?? null,
    len: tl.len ?? null,
    warnings: tl.summary?.warnings?.length ?? 0,
  };
}

// Nhãn theo body: B1 | B2 có cả hai mới cho so sánh
export function compareBodies(timelines) {
  const bodies = timelines.filter((t) => t.kind === 'body' && t.segments);
  return bodies.length >= 2 ? bodies.slice(0, 2) : null;
}

// Piece (đoạn chưa gộp, F09) dưới dạng đoạn cho Inspector: frame IN/OUT, giây nguồn, rec của riêng piece
export function pieceView(tl, i) {
  const p = tl.pieces?.[i];
  if (!p) return null;
  const seg = tl.segments.find((s) => p.recIn >= s.recIn - 1e-6 && p.recIn < s.recOut) ?? tl.segments[0];
  const cf = seg.cfps;
  return {
    ...seg, clip: p.clip, label: p.label, path: p.path, part: p.path[2] === 'hook' ? 'hook' : 'body',
    srcIn: p.a, srcOut: p.b, fa: roundHalfEven(p.a * cf), fb: roundHalfEven(p.b * cf), recIn: p.recIn, recOut: p.recOut,
  };
}
