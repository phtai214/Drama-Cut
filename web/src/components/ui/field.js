import { h, nextId } from '../../lib/dom.js';
import { i18nText } from './text.js';

// type: text | number | time (mm:ss). Số và thời gian dùng font mono, căn phải.
export function field({ labelKey, value = '', type = 'text', hintKey, errorKey, placeholder, min, max, onInput, ...rest } = {}) {
  const id = nextId('field');
  const isTime = type === 'time';
  const describedBy = [hintKey && `${id}-hint`, errorKey && `${id}-error`].filter(Boolean).join(' ') || null;

  const input = h(`input.field__input${type === 'text' ? '' : '.mono.is-numeric'}`, {
    id,
    type: isTime ? 'text' : type,
    value: String(value),
    placeholder,
    min,
    max,
    inputmode: isTime ? 'numeric' : null,
    pattern: isTime ? '\\d{1,2}:\\d{2}' : null,
    'aria-invalid': errorKey ? 'true' : null,
    'aria-describedby': describedBy,
    oninput: onInput ? (e) => onInput(e.target.value) : null,
    ...rest,
  });

  return h(`div.field${errorKey ? '.is-invalid' : ''}`, {}, [
    i18nText(labelKey, 'label', { class: 'field__label', for: id }),
    input,
    errorKey ? i18nText(errorKey, 'p', { class: 'field__msg is-error', id: `${id}-error` }) : null,
    !errorKey && hintKey ? i18nText(hintKey, 'p', { class: 'field__msg', id: `${id}-hint` }) : null,
  ]);
}
