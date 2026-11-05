// Chọn lại frame cho một ảnh tham chiếu: ảnh xem trước 9:16 + thanh trượt ±3s quanh thời điểm Claude chọn
// (bước 1 frame theo fps gốc của tập, ←→ trên thanh cũng đi từng frame), rồi xuất PNG full-res đúng frame đó.
import { h } from '../../lib/dom.js';
import { button } from '../../components/ui/button.js';
import { openModal } from '../../components/ui/modal.js';
import { i18nText } from '../../components/ui/text.js';
import { frameUrl, refWindow, sec, snapFrame } from './hook-model.js';

const PREVIEW_DEBOUNCE_MS = 120;

export function openRefPicker({ hk, index, onExport }) {
  const ref = hk.refs[index];
  // fps gốc của tập (server gửi kèm ref); thiếu thì 24 như timeline
  const fps = ref.fps || 24;
  const win = refWindow(ref, fps, ref.dur);
  let value = snapFrame(ref.t, fps);
  let timer = null;

  const img = h('img.hl-pick__img', { alt: '', src: frameUrl(hk.jobId, ref.ep, value), decoding: 'async' });
  const stamp = h('span.hl-pick__stamp.mono');
  const delta = h('span.hl-pick__delta.mono');
  const input = h('input.slider__input.hl-pick__range', {
    type: 'range', min: win.min, max: win.max, step: win.step, value,
    'aria-label': ref.who,
    oninput: () => {
      value = snapFrame(Number(input.value), fps);
      paint();
      clearTimeout(timer);
      timer = setTimeout(() => { img.src = frameUrl(hk.jobId, ref.ep, value); }, PREVIEW_DEBOUNCE_MS);
    },
  });
  // Shift + ←/→: 10 frame (thanh trượt gốc chỉ đi 1 bước)
  input.addEventListener('keydown', (e) => {
    if (!e.shiftKey || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
    e.preventDefault();
    input.value = String(Number(input.value) + (e.key === 'ArrowLeft' ? -10 : 10) * win.step);
    input.dispatchEvent(new Event('input'));
  });
  const loading = () => img.classList.add('is-loading');
  img.addEventListener('load', () => img.classList.remove('is-loading'));
  img.addEventListener('error', () => img.classList.remove('is-loading'));

  function paint() {
    const pct = ((value - win.min) / (win.max - win.min)) * 100;
    input.style.setProperty('--pct', `${pct}%`);
    stamp.textContent = `${ref.ep} @ ${sec(value)}s`;
    const d = value - win.base;
    delta.textContent = Math.abs(d) < 1e-6 ? '±0' : `${d > 0 ? '+' : '−'}${sec(Math.abs(d))}s`;
    input.setAttribute('aria-valuetext', stamp.textContent);
    loading();
  }

  const reset = button({ labelKey: 'hooklab.pick.reset', variant: 'ghost', size: 'sm', onClick: () => { input.value = win.base; input.dispatchEvent(new Event('input')); } });
  const save = button({ labelKey: 'hooklab.pick.export', variant: 'primary', icon: 'ImageDown', onClick: async () => {
    save.setAttribute('aria-busy', 'true');
    try {
      await onExport(value);
      modal.close();
    } finally {
      save.removeAttribute('aria-busy');
    }
  } });

  const body = h('div.hl-pick', {}, [
    h('figure.hl-pick__frame', {}, img),
    h('div.hl-pick__side', {}, [
      h('p.hl-pick__who', {}, ref.who),
      h('div.hl-pick__readout', {}, [stamp, delta]),
      h('div.hl-pick__track', {}, [input, h('div.hl-pick__ticks.mono', {}, [`−${sec(win.base - win.min)}s`, `${ref.ep} @ ${sec(win.base)}`, `+${sec(win.max - win.base)}s`].map((x) => h('span', {}, x)))]),
      i18nText('hooklab.pick.hint', 'p', { class: 'lib-insp__muted' }),
    ]),
  ]);
  const modal = openModal({
    titleKey: 'hooklab.pick.title',
    descKey: 'hooklab.pick.desc',
    body,
    footer: [reset, h('span.modal__spacer'), button({ labelKey: 'ui.cancel', variant: 'ghost', onClick: () => modal.close() }), save],
  });
  paint();
  img.classList.remove('is-loading');
  input.focus();
  return modal;
}
