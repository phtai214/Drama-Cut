import { h, nextId } from '../../lib/dom.js';
import { i18nText, labelNode } from './text.js';

// Nhóm radio: Tab vào nhóm, mũi tên trái/phải đổi lựa chọn (đúng mẫu WAI-ARIA radiogroup)
export function segmented({ labelKey, options, value, onChange, size = 'md' } = {}) {
  const labelId = nextId('seg');
  let current = value;

  const buttons = options.map((o) => h('button.segmented__item', {
    type: 'button',
    role: 'radio',
    dataset: { value: o.value },
    onclick: () => choose(o.value, false),
  }, [labelNode(o)]));

  const group = h(`div.segmented.segmented--${size}`, { role: 'radiogroup', 'aria-labelledby': labelKey ? labelId : null }, buttons);

  function sync() {
    for (const b of buttons) {
      const on = b.dataset.value === current;
      b.setAttribute('aria-checked', String(on));
      b.tabIndex = on ? 0 : -1;
    }
  }

  function choose(next, focus) {
    if (next !== current) {
      current = next;
      onChange?.(next);
    }
    sync();
    if (focus) buttons.find((b) => b.dataset.value === next)?.focus();
  }

  group.addEventListener('keydown', (e) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const i = options.findIndex((o) => o.value === current);
    choose(options[(i + step + options.length) % options.length].value, true);
  });

  group.setValue = (next) => {
    current = next;
    sync();
  };
  sync();

  if (!labelKey) return group;
  const wrap = h('div.segmented-field', {}, [i18nText(labelKey, 'span', { class: 'field__label', id: labelId }), group]);
  wrap.setValue = group.setValue;
  return wrap;
}
