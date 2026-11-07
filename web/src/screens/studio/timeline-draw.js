// Vẽ một khung timeline lên canvas 2D: thước TC, track Hook / Body / Sub / Sóng âm, vạch cắt, playhead.
// Chỉ vẽ phần đang thấy (theo scroll + zoom) nên body 6 phút vẫn 60fps khi kéo/zoom.
import { clock, episodeTone, rulerStep, segmentAt, sourceTime } from './studio-model.js';

export const TRACKS = [
  { id: 'ruler', h: 24 },
  { id: 'hook', h: 28 },
  { id: 'body', h: 40 },
  { id: 'sub', h: 28 },
  { id: 'wave', h: 40 },
];
const GAP = 4;

export const TRACK_IDS = TRACKS.map((t) => t.id);

// y của từng track (px CSS); ids: chỉ các track được vẽ (so sánh B1 | B2 gọn: bỏ sóng âm, timeline dưới bỏ thước)
export function trackLayout(ids = TRACK_IDS) {
  let y = 0;
  const out = {};
  for (const t of TRACKS.filter((tr) => ids.includes(tr.id))) {
    out[t.id] = { y, h: t.h };
    y += t.h + GAP;
  }
  return { tracks: out, height: y - GAP };
}

// Màu đọc từ token CSS (đổi theme thì đọc lại)
const TOKENS = ['surface', 'surface-2', 'line', 'text', 'text-2', 'accent', 'accent-2', 'hook-a', 'hook-b', 'hatch-ink', 'err', 'warn', 'on-accent'];
export function readColors(el) {
  const cs = getComputedStyle(el);
  const c = Object.fromEntries(TOKENS.map((k) => [k, cs.getPropertyValue(`--${k}`).trim()]));
  c.ep = Array.from({ length: 10 }, (_, i) => cs.getPropertyValue(`--ep${i}`).trim());
  c.epInk = Array.from({ length: 10 }, (_, i) => cs.getPropertyValue(`--ep-ink${i}`).trim());
  c.mono = `500 11px ${cs.getPropertyValue('--font-mono').trim() || 'monospace'}`;
  c.sans = `500 12px ${cs.getPropertyValue('--font-ui').trim() || 'sans-serif'}`;
  return c;
}

function hatch(ctx, x, y, w, h, colors) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.fillStyle = colors['surface-2'];
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = colors['hatch-ink'];
  ctx.lineWidth = 2;
  for (let k = x - h; k < x + w; k += 5) {
    ctx.beginPath();
    ctx.moveTo(k, y + h);
    ctx.lineTo(k + h, y);
    ctx.stroke();
  }
  ctx.restore();
}

// Chữ trong khối: cắt bớt cho vừa, không vẽ nếu khối quá hẹp
function label(ctx, text, x, y, w, h, color, font, minW = 18) {
  if (w < minW || !text) return;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x + 6, y + h / 2 + 0.5);
  ctx.restore();
}

// Khối bo góc; khối hẹp hơn 1px (zoom nhỏ) vẫn vẽ 1px, bo không âm
// Nhãn trên nền sọc: ô nền đặc nhỏ sau chữ để đọc được ở cả hai theme
function labelPill(ctx, text, x, y, w, h, C) {
  if (w < 40 || !text) return;
  ctx.save();
  ctx.font = C.sans;
  const tw = Math.min(ctx.measureText(text).width + 12, w - 8);
  ctx.fillStyle = C.surface;
  ctx.beginPath();
  ctx.roundRect(x + 4, y + 5, tw, h - 10, 4);
  ctx.fill();
  ctx.restore();
  label(ctx, text, x, y, Math.min(w, tw + 4), h, C.text, C.sans);
}

// Viền 2px của khối đang chọn
export function outline(ctx, x, y, w, h, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x + 1, y + 1, Math.max(1, w - 2), h - 2, Math.max(0, Math.min(3, (w - 2) / 2)));
  ctx.stroke();
}

function block(ctx, x, y, w, h, fill, r = 4) {
  const ww = Math.max(1, w);
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x, y, ww, h, Math.max(0, Math.min(r, ww / 2)));
  ctx.fill();
}

// view: { tl, fps, zoom, scroll, width, playhead, hover, selected, peaks, colors, reveal, aiLabel, hookType, overlay, guide, markers, trackIds }
export function drawTimeline(ctx, view) {
  const { tl, fps, zoom, scroll, width, colors: C } = view;
  const { tracks: T, height } = trackLayout(view.trackIds);
  const X = (t) => t * zoom - scroll;
  const t0 = scroll / zoom;
  const t1 = (scroll + width) / zoom;
  const visible = (a, b) => b >= t0 && a <= t1;
  ctx.clearRect(0, 0, width, height);
  ctx.save();
  // Vẽ dần trái → phải khi mới mở (reveal 0 → 1)
  ctx.beginPath();
  ctx.rect(0, 0, width * (view.reveal ?? 1), height);
  ctx.clip();

  // Thước: vạch nhỏ mỗi bước, nhãn m:ss mono (timeline dưới của so sánh không có thước)
  const R = T.ruler ?? { y: 0, h: 0 };
  ctx.font = C.mono;
  ctx.textBaseline = 'middle';
  if (T.ruler) {
    const step = rulerStep(zoom);
    ctx.strokeStyle = C.line;
    ctx.fillStyle = C['text-2'];
    ctx.lineWidth = 1;
    for (let s = Math.floor(t0 / step) * step; s <= Math.min(t1, tl.len); s += step) {
      const x = Math.round(X(s)) + 0.5;
      ctx.beginPath();
      ctx.moveTo(x, R.y + R.h - 8);
      ctx.lineTo(x, R.y + R.h);
      ctx.stroke();
      // Nhãn sát mép phải bị cắt dở thì bỏ, không in "3:3"
      const text = clock(s);
      if (x + 4 + ctx.measureText(text).width <= width) ctx.fillText(text, x + 4, R.y + R.h / 2 - 2);
    }
    ctx.beginPath();
    ctx.moveTo(0, R.y + R.h - 0.5);
    ctx.lineTo(width, R.y + R.h - 0.5);
    ctx.stroke();
  }

  // Hook: A = accent, B = hook-b, C = sọc chéo "AI hook Ns"
  const H = T.hook;
  if (tl.leadIn > 0 && visible(0, tl.leadIn)) {
    hatch(ctx, X(0), H.y, tl.leadIn * zoom, H.h, C);
    labelPill(ctx, view.aiLabel, X(0), H.y, tl.leadIn * zoom, H.h, C);
  }
  tl.segments.forEach((s, i) => {
    if (!visible(s.recIn, s.recOut)) return;
    const x = X(s.recIn);
    const w = (s.recOut - s.recIn) * zoom - 1;
    // Không có lớp chỉnh (so sánh B1 | B2): viền đoạn đang chọn vẽ ở đây; có lớp chỉnh thì lớp đó vẽ theo từng piece
    const sel = !view.overlay && i === view.selected;
    if (s.part === 'hook') {
      block(ctx, x, H.y, w, H.h, view.hookType === 'B' ? C['hook-b'] : C['hook-a']);
      label(ctx, `${view.hookType} · ${s.label}`, x, H.y, w, H.h, C['on-accent'], C.mono);
    }
    // Body (hook cũng hiện ở đây theo tập để thấy mạch tập liền nhau)
    const B = T.body;
    const tone = episodeTone(s.label);
    block(ctx, x, B.y, w, B.h, C.ep[tone]);
    label(ctx, s.label, x, B.y, w, B.h, C.epInk[tone], C.mono);
    if (sel) outline(ctx, x, B.y, w, B.h, C.text);
  });

  // Sub: khối câu, câu bị cắt ngang (CLIPPED) viền + gạch đỏ
  const S = T.sub;
  for (const c of tl.cues) {
    if (!visible(c.s, c.e)) continue;
    const x = X(c.s);
    const w = (c.e - c.s) * zoom - 1;
    block(ctx, x, S.y, w, S.h, C.line, 3);
    if (c.clipped) {
      ctx.strokeStyle = C.err;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.rect(x + 0.75, S.y + 0.75, Math.max(1, w - 1.5), S.h - 1.5);
      ctx.moveTo(x + 2, S.y + S.h / 2);
      ctx.lineTo(x + w - 2, S.y + S.h / 2);
      ctx.stroke();
    }
    label(ctx, c.t.replace(/\n/g, ' '), x, S.y, w, S.h, c.clipped ? C.err : C['text-2'], C.sans, 48);
  }

  // Sóng âm: mỗi cột pixel đổi về giây nguồn của clip rồi lấy đỉnh (đúng cả clip realtime/Interpret)
  const Wv = T.wave ?? null;
  const mid = Wv ? Wv.y + Wv.h / 2 : 0;
  ctx.fillStyle = C['text-2'];
  ctx.globalAlpha = 0.55;
  for (let px = 0; Wv && px < width; px += 2) {
    const t = (scroll + px) / zoom;
    if (t >= tl.len) break;
    const seg = segmentAt(tl, t);
    const pk = seg && view.peaks?.[seg.clip];
    if (!pk) continue;
    const i = Math.floor(sourceTime(seg, t, fps) * pk.rate);
    const span = Math.max(1, Math.ceil((pk.rate * 2) / zoom));
    let v = 0;
    for (let k = i; k < i + span && k < pk.data.length; k++) v = Math.max(v, pk.data[k]);
    const hh = Math.max(1, (v / 255) * (Wv.h / 2 - 2));
    ctx.fillRect(px, mid - hh, 1.5, hh * 2);
  }
  ctx.globalAlpha = 1;
  // Lớp chỉnh sửa (F09): đường nối giữa các piece, viền piece đang chọn, badge lỗi/QA
  view.overlay?.(ctx, { X, T, C, height, t0, t1 });
  ctx.restore();

  // Vạch rê chuột + playhead (ngoài vùng reveal để luôn thấy)
  if (view.hover != null) {
    const x = Math.round(X(view.hover)) + 0.5;
    ctx.strokeStyle = C['text-2'];
    ctx.setLineDash([3, 3]);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, R.h);
    ctx.lineTo(x, height);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  view.guide?.(ctx, { X, T, C, height });
  // Marker của user (F13): cờ hồng brand trên thước + vạch mảnh xuyên các track
  for (const m of view.markers ?? []) {
    const mx = Math.round(X(m.t)) + 0.5;
    if (mx < -6 || mx > width + 6) continue;
    ctx.strokeStyle = C['accent-2'];
    ctx.fillStyle = C['accent-2'];
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(mx, R.h);
    ctx.lineTo(mx, height);
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.moveTo(mx - 4, 2);
    ctx.lineTo(mx + 4, 2);
    ctx.lineTo(mx + 4, 10);
    ctx.lineTo(mx, 14);
    ctx.lineTo(mx - 4, 10);
    ctx.fill();
  }
  const px = Math.round(X(view.playhead ?? 0)) + 0.5;
  if (px >= 0 && px <= width) {
    ctx.strokeStyle = C.accent;
    ctx.fillStyle = C.accent;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(px, 0);
    ctx.lineTo(px, height);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(px - 5, 0);
    ctx.lineTo(px + 5, 0);
    ctx.lineTo(px, 7);
    ctx.fill();
  }
}
