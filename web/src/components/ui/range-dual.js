// RangeDual: chọn khoảng [from, to] trên n ô rời (tập trong dải thumbnail, hoặc nấc giây của body).
// Hai tay nắm là role="slider" (←→ một nấc, Shift ×5, Home/End); kéo trên rãnh trống để vẽ khoảng mới.
// value = [from, to] (chỉ số ô) hoặc null (chưa chọn). onChange chạy khi thả tay / mỗi lần bấm phím.
import { h } from '../../lib/dom.js';
import { t } from '../../lib/i18n.js';

export function rangeDual({ count, value = null, labelKey, tone = 'accent', format = String, onInput, onChange, allowEmpty = false }) {
  let cur = value;
  const fill = h('div.range-dual__fill');
  const handles = [0, 1].map((k) => h('div.range-dual__handle', {
    role: 'slider',
    tabIndex: 0,
    'aria-orientation': 'horizontal',
    'aria-valuemin': 0,
    'aria-valuemax': count - 1,
    dataset: { k },
  }));
  const track = h('div.range-dual__track', {}, [fill, ...handles]);
  const el = h(`div.range-dual.range-dual--${tone}`, {}, track);
  const at = (i) => `${((i + 0.5) / count) * 100}%`;

  function paint() {
    el.classList.toggle('is-empty', !cur);
    for (const [k, hd] of handles.entries()) {
      hd.hidden = !cur;
      if (!cur) continue;
      hd.style.left = at(cur[k]);
      hd.setAttribute('aria-valuenow', cur[k]);
      hd.setAttribute('aria-valuetext', format(cur[k]));
      hd.setAttribute('aria-label', `${t(labelKey)} · ${t(k ? 'ui.rangeTo' : 'ui.rangeFrom')}`);
    }
    if (cur) {
      fill.style.left = `${(cur[0] / count) * 100}%`;
      fill.style.width = `${((cur[1] - cur[0] + 1) / count) * 100}%`;
    }
  }

  const set = (next, done) => {
    cur = next;
    paint();
    onInput?.(cur);
    if (done) onChange?.(cur);
  };
  const clamp = (i) => Math.max(0, Math.min(count - 1, i));
  const indexAt = (x) => clamp(Math.floor(((x - track.getBoundingClientRect().left) / track.clientWidth) * count));

  // Kéo tay nắm k; kéo trên rãnh: neo ở ô bấm, kéo ra khoảng mới
  track.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    track.setPointerCapture(e.pointerId);
    const onHandle = e.target.closest('.range-dual__handle');
    const anchor = onHandle && cur ? cur[1 - Number(onHandle.dataset.k)] : indexAt(e.clientX);
    (onHandle ?? handles[1]).focus({ preventScroll: true });
    const move = (ev) => {
      const i = indexAt(ev.clientX);
      set([Math.min(anchor, i), Math.max(anchor, i)], false);
    };
    move(e);
    const up = () => {
      track.removeEventListener('pointermove', move);
      track.removeEventListener('pointerup', up);
      track.removeEventListener('pointercancel', up);
      onChange?.(cur);
    };
    track.addEventListener('pointermove', move);
    track.addEventListener('pointerup', up);
    track.addEventListener('pointercancel', up);
  });

  el.addEventListener('keydown', (e) => {
    const hd = e.target.closest('.range-dual__handle');
    if (!hd || !cur) return;
    const k = Number(hd.dataset.k);
    const step = (e.shiftKey ? 5 : 1) * ({ ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key] ?? 0);
    let v = cur[k];
    if (step) v = clamp(v + step);
    else if (e.key === 'Home') v = 0;
    else if (e.key === 'End') v = count - 1;
    else if ((e.key === 'Delete' || e.key === 'Backspace') && allowEmpty) return set(null, true);
    else return;
    e.preventDefault();
    const next = [...cur];
    next[k] = k ? Math.max(v, cur[0]) : Math.min(v, cur[1]);
    set(next, true);
  });

  paint();
  el.setValue = (next) => {
    cur = next;
    paint();
  };
  el.getValue = () => cur;
  return el;
}
