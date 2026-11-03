// Ô số có nút − / +: số video, ký tự/dòng. Gõ tay được; ngoài min–max thì kẹp lại khi rời ô.
import { h, nextId } from '../../lib/dom.js';
import { icon } from '../../lib/icons.js';
import { i18nText } from './text.js';

export function stepper({ labelKey, value, min = 0, max = 99, onChange, suffixKey }) {
  const id = nextId('stepper');
  const input = h('input.stepper__input.mono', { id, type: 'text', inputmode: 'numeric', value: String(value), role: 'spinbutton', 'aria-valuemin': min, 'aria-valuemax': max });
  const clamp = (v) => Math.max(min, Math.min(max, v));
  const commit = (v) => {
    const next = clamp(Number.isFinite(v) ? Math.round(v) : value);
    input.value = String(next);
    input.setAttribute('aria-valuenow', next);
    dec.disabled = next <= min;
    inc.disabled = next >= max;
    if (next !== value) {
      value = next;
      onChange?.(next);
    }
  };
  const dec = h('button.stepper__btn', { type: 'button', tabIndex: -1, 'aria-hidden': 'true', onclick: () => commit(value - 1) }, icon('Minus', { size: 14 }));
  const inc = h('button.stepper__btn', { type: 'button', tabIndex: -1, 'aria-hidden': 'true', onclick: () => commit(value + 1) }, icon('Plus', { size: 14 }));
  input.addEventListener('change', () => commit(Number(input.value)));
  input.addEventListener('keydown', (e) => {
    const step = { ArrowUp: 1, ArrowDown: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    commit(value + step);
  });
  commit(value);
  return h('div.stepper-field', {}, [
    i18nText(labelKey, 'label', { class: 'field__label', for: id }),
    h('div.stepper', {}, [dec, input, inc, suffixKey ? i18nText(suffixKey, 'span', { class: 'stepper__suffix' }) : null]),
  ]);
}
