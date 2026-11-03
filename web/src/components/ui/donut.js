// Donut A:B:C: ba cung theo số video mỗi loại, kéo hai mốc ranh giới (A|B, B|C) để chia lại; tổng luôn = count.
// Mốc là role="slider" (←→ một video, Home/End). Màu theo docs/03: A --accent, B --hook-b, C sọc chéo xám.
import { h, nextId } from '../../lib/dom.js';
import { t } from '../../lib/i18n.js';

const NS = 'http://www.w3.org/2000/svg';
const SIZE = 168;
const R = 60;
const W = 22;
const C = SIZE / 2;
const s = (tag, attrs = {}, children = []) => {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  for (const c of children) el.append(c);
  return el;
};
const point = (frac, r = R) => {
  const a = frac * 2 * Math.PI - Math.PI / 2;
  return [C + r * Math.cos(a), C + r * Math.sin(a)];
};

// ratio { A, B, C } → onChange(ratio mới) khi thả tay / bấm phím
export function donut({ ratio, labelKey, onInput, onChange }) {
  const hatch = nextId('hatch');
  let cur = { ...ratio };
  const total = () => cur.A + cur.B + cur.C;
  const arcs = ['A', 'B', 'C'].map((k) => s('circle', { class: `donut__arc donut__arc--${k}`, cx: C, cy: C, r: R, 'stroke-width': W, fill: 'none', pathLength: 1000 }));
  const count = s('text', { class: 'donut__count', x: C, y: C - 2, 'text-anchor': 'middle', 'dominant-baseline': 'middle' });
  const unit = s('text', { class: 'donut__unit', x: C, y: C + 18, 'text-anchor': 'middle' });
  const knobs = [0, 1].map((k) => s('circle', { class: 'donut__knob', r: 9, tabindex: 0, role: 'slider', 'data-k': k }));
  const svg = s('svg', { class: 'donut__svg', viewBox: `0 0 ${SIZE} ${SIZE}`, width: SIZE, height: SIZE }, [
    s('defs', {}, [s('pattern', { id: hatch, width: 6, height: 6, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' }, [
      s('rect', { width: 6, height: 6, class: 'donut__hatch-bg' }), s('line', { x1: 0, y1: 0, x2: 0, y2: 6, class: 'donut__hatch-line', 'stroke-width': 3 }),
    ])]),
    s('circle', { class: 'donut__rail', cx: C, cy: C, r: R, 'stroke-width': W, fill: 'none' }),
    ...arcs, count, unit, ...knobs,
  ]);
  arcs[2].setAttribute('stroke', `url(#${hatch})`);
  const el = h('div.donut', { role: 'group', 'aria-label': t(labelKey) }, svg);

  // Ranh giới: b0 = A, b1 = A + B (đơn vị video)
  const bounds = () => [cur.A, cur.A + cur.B];
  function paint() {
    const n = total();
    let start = 0;
    ['A', 'B', 'C'].forEach((k, i) => {
      const len = n ? (cur[k] / n) * 1000 : 0;
      arcs[i].setAttribute('stroke-dasharray', `${len} ${1000 - len}`);
      arcs[i].setAttribute('stroke-dashoffset', String(250 - start));
      start += len;
    });
    count.textContent = String(n);
    unit.textContent = t('ui.donutUnit');
    bounds().forEach((b, k) => {
      const [x, y] = point(n ? b / n : 0);
      knobs[k].setAttribute('cx', x);
      knobs[k].setAttribute('cy', y);
      knobs[k].setAttribute('aria-valuemin', k ? cur.A : 0);
      knobs[k].setAttribute('aria-valuemax', k ? n : cur.A + cur.B);
      knobs[k].setAttribute('aria-valuenow', b);
      knobs[k].setAttribute('aria-valuetext', `A ${cur.A} · B ${cur.B} · C ${cur.C}`);
      knobs[k].setAttribute('aria-label', t(k ? 'ui.donutBC' : 'ui.donutAB'));
    });
  }

  // Đặt ranh giới k về b (đã kẹp), giữ tổng
  function moveBound(k, b) {
    const n = total();
    const [b0, b1] = bounds();
    if (k === 0) {
      const v = Math.max(0, Math.min(b1, b));
      cur = { A: v, B: b1 - v, C: n - b1 };
    } else {
      const v = Math.max(b0, Math.min(n, b));
      cur = { A: b0, B: v - b0, C: n - v };
    }
    paint();
    onInput?.(cur);
  }

  svg.addEventListener('pointerdown', (e) => {
    const knob = e.target.closest('.donut__knob');
    if (!knob || e.button !== 0) return;
    e.preventDefault();
    knob.focus();
    svg.setPointerCapture(e.pointerId);
    const k = Number(knob.dataset.k);
    const move = (ev) => {
      const box = svg.getBoundingClientRect();
      const x = ev.clientX - box.left - box.width / 2;
      const y = ev.clientY - box.top - box.height / 2;
      const frac = ((Math.atan2(y, x) + Math.PI / 2 + 2 * Math.PI) % (2 * Math.PI)) / (2 * Math.PI);
      const n = total();
      let b = Math.round(frac * n);
      // Qua đỉnh vòng: giữ liên tục thay vì nhảy từ n về 0
      const prev = bounds()[k];
      if (b - prev > n / 2) b -= n;
      else if (prev - b > n / 2) b += n;
      moveBound(k, b);
    };
    const up = () => {
      svg.removeEventListener('pointermove', move);
      svg.removeEventListener('pointerup', up);
      svg.removeEventListener('pointercancel', up);
      onChange?.(cur);
    };
    svg.addEventListener('pointermove', move);
    svg.addEventListener('pointerup', up);
    svg.addEventListener('pointercancel', up);
  });

  svg.addEventListener('keydown', (e) => {
    const knob = e.target.closest('.donut__knob');
    if (!knob) return;
    const k = Number(knob.dataset.k);
    const step = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
    const b = bounds()[k];
    let next;
    if (step) next = b + step;
    else if (e.key === 'Home') next = -Infinity;
    else if (e.key === 'End') next = Infinity;
    else return;
    e.preventDefault();
    moveBound(k, next);
    onChange?.(cur);
  });

  paint();
  el.setValue = (next) => {
    cur = { ...next };
    paint();
  };
  el.refresh = paint;
  return el;
}
