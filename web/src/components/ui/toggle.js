import { h, nextId } from '../../lib/dom.js';
import { i18nText } from './text.js';

export function toggle({ labelKey, hintKey, checked = false, onChange } = {}) {
  const id = nextId('toggle');
  const sw = h('button.toggle__switch', {
    id,
    type: 'button',
    role: 'switch',
    'aria-checked': String(checked),
    'aria-describedby': hintKey ? `${id}-hint` : null,
    onclick: () => {
      const next = sw.getAttribute('aria-checked') !== 'true';
      sw.setAttribute('aria-checked', String(next));
      onChange?.(next);
    },
  }, h('span.toggle__thumb'));

  const el = h('div.toggle', {}, [
    h('div.toggle__text', {}, [
      i18nText(labelKey, 'label', { class: 'toggle__label', for: id }),
      hintKey ? i18nText(hintKey, 'p', { class: 'field__msg', id: `${id}-hint` }) : null,
    ]),
    sw,
  ]);
  el.setValue = (v) => sw.setAttribute('aria-checked', String(v));
  return el;
}
