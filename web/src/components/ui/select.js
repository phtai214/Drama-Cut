import { h, nextId } from '../../lib/dom.js';
import { icon } from '../../lib/icons.js';
import { t } from '../../lib/i18n.js';
import { i18nText } from './text.js';

// Select gốc của trình duyệt (bàn phím + VoiceOver chuẩn), chỉ thay vẻ ngoài.
// options: [{ value, labelKey } | { value, label }]. labelKey của select có thể bỏ khi dùng ariaKey (vd. trên top bar).
export function select({ labelKey, ariaKey, options, value, onChange, compact = false } = {}) {
  const id = nextId('select');
  const el = h('select.select__input', {
    id,
    onchange: (e) => onChange?.(e.target.value),
  }, options.map((o) => h('option', {
    value: o.value,
    selected: o.value === value,
    dataset: o.labelKey ? { i18n: o.labelKey } : {},
  }, o.labelKey ? t(o.labelKey) : o.label)));

  if (ariaKey) {
    el.dataset.i18nAttr = `aria-label:${ariaKey}`;
    el.setAttribute('aria-label', t(ariaKey));
  }

  return h(`div.select${compact ? '.select--compact' : ''}`, {}, [
    labelKey ? i18nText(labelKey, 'label', { class: 'field__label', for: id }) : null,
    h('span.select__box', {}, [el, icon('ChevronDown')]),
  ]);
}
