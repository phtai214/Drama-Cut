// Tooltip (data-tip, vẽ bằng CSS) tự lật khi sát mép cửa sổ (nợ F01): lúc rê / focus, đo vị trí phần tử và ước
// độ rộng chữ, đặt data-tip-auto = top | start | end để CSS đổi hướng. data-tip-side đặt tay vẫn thắng theo chiều ngang.
const EDGE = 8;
const TIP_H = 32;
const canvas = document.createElement('canvas');

function textWidth(el, text) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return text.length * 7;
  ctx.font = `12px ${getComputedStyle(el).fontFamily}`;
  return ctx.measureText(text).width + 16; // + padding 2 × 8px
}

export function placeTip(el, { width = innerWidth, height = innerHeight } = {}) {
  const r = el.getBoundingClientRect();
  const w = textWidth(el, el.dataset.tip ?? '');
  const side = el.dataset.tipSide;
  const parts = [];
  if (!side || side !== 'right') {
    if (r.bottom + TIP_H + EDGE > height) parts.push('top');
    const center = r.left + r.width / 2;
    if (!side && center + w / 2 > width - EDGE) parts.push('end');
    else if (!side && center - w / 2 < EDGE) parts.push('start');
  }
  if (parts.length) el.dataset.tipAuto = parts.join(' ');
  else delete el.dataset.tipAuto;
}

export function startTooltipEdges() {
  const on = (e) => {
    const el = e.target instanceof Element ? e.target.closest('[data-tip]') : null;
    if (el) placeTip(el);
  };
  document.addEventListener('pointerover', on, { passive: true });
  document.addEventListener('focusin', on);
}
