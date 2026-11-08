// Thanh kéo effort 5 nấc (low → max, đúng các mức `claude --effort`). Input range gốc để có sẵn bàn phím ←→ Home End
// và đọc màn hình; dưới thanh là vạch nấc bấm được. onChange chạy khi đổi nấc (kéo hay bấm).
import { h, nextId } from '../../lib/dom.js';
import { t } from '../../lib/i18n.js';
import { EFFORTS } from '../../../../server/src/services/jobs/claude-tasks.js';
import { i18nText } from '../ui/text.js';

export function effortSlider({ value, labelledBy, onChange }) {
  const id = nextId('effort');
  const max = EFFORTS.length - 1;
  const input = h('input.effort__input', { id, type: 'range', min: 0, max, step: 1, value: EFFORTS.indexOf(value), 'aria-labelledby': labelledBy });
  const out = h('output.effort__value', { for: id });
  // Nấc là chấm bấm được (lối tắt cho chuột, rê thấy tên nấc); bàn phím dùng chính thanh kéo nên chấm không nhận focus
  const ticks = EFFORTS.map((e, i) => h('button.effort__tick', {
    type: 'button', tabindex: '-1', 'aria-hidden': 'true',
    dataset: { i: String(i), tip: t(`claude.effort.${e}`), i18nAttr: `data-tip:claude.effort.${e}` },
    onclick: () => set(i, true),
  }));

  function paint() {
    const i = Number(input.value);
    input.style.setProperty('--pct', `${(i / max) * 100}%`);
    out.replaceChildren(i18nText(`claude.effort.${EFFORTS[i]}`, 'span'));
    input.setAttribute('aria-valuetext', t(`claude.effort.${EFFORTS[i]}`));
    ticks.forEach((b, k) => { b.dataset.on = String(k <= i); b.setAttribute('aria-current', String(k === i)); });
  }

  function set(i, emit) {
    input.value = String(i);
    paint();
    if (emit) onChange?.(EFFORTS[i]);
  }

  input.addEventListener('input', () => {
    paint();
    onChange?.(EFFORTS[Number(input.value)]);
  });
  paint();

  const el = h('div.effort', {}, [
    h('div.effort__head', {}, [i18nText('claude.effortLabel', 'span', { class: 'effort__label' }), out]),
    h('div.effort__track', {}, [input, h('div.effort__ticks', {}, ticks)]),
  ]);
  el.setValue = (v) => set(EFFORTS.indexOf(v), false);
  return el;
}
