import { h, nextId } from '../../lib/dom.js';
import { icon } from '../../lib/icons.js';
import { t } from '../../lib/i18n.js';
import { anchorBelow } from '../../lib/popover.js';
import { i18nText, labelNode } from './text.js';

// Ô chọn dạng menu kính xổ xuống (thay <select> gốc vì menu của macOS không theo giao diện app).
// options: [{ value, labelKey | label, short?, media?, hintKey? }]; media() trả node đứng trước nhãn (vd. logo model),
// hintKey là dòng mô tả nhỏ dưới nhãn trong danh sách.
// variant 'compact' (thanh trên): nút hiện `short`. variant 'field' (form): có nhãn, nút rộng như ô nhập, hiện tên đầy đủ.
// Bàn phím: Enter/Space/↓ mở, ↑↓ Home End di chuyển, Enter chọn, Esc đóng (popover tự lo).
export function menuSelect({ labelKey, ariaKey, options, value, onChange, variant = 'compact', align = 'end' } = {}) {
  const id = nextId('menu');
  const labelId = `${id}-label`;
  const isField = variant === 'field';
  let current = value;

  const triggerText = h('span.menu-select__value');
  const trigger = h(`button.menu-select__trigger.is-${variant}`, {
    type: 'button',
    popovertarget: id,
    'aria-haspopup': 'listbox',
    'aria-expanded': 'false',
    'aria-labelledby': isField ? `${labelId} ${id}-value` : null,
    'aria-label': ariaKey ? t(ariaKey) : null,
    dataset: ariaKey ? { i18nAttr: `aria-label:${ariaKey}` } : {},
  }, [triggerText, icon('ChevronDown')]);
  triggerText.id = `${id}-value`;

  const items = options.map((o) => h('button.menu-select__option', {
    type: 'button',
    role: 'option',
    tabindex: '-1',
    dataset: { value: o.value },
    onclick: () => choose(o.value),
  }, [
    o.media ? o.media() : null,
    o.hintKey
      ? h('span.menu-select__text', {}, [labelNode(o, 'span', { class: 'menu-select__label' }), i18nText(o.hintKey, 'span', { class: 'menu-select__hint' })])
      : labelNode(o, 'span', { class: 'menu-select__label' }),
    o.short ? h('span.menu-select__short.mono', {}, o.short) : null,
    icon('Check'),
  ]));

  const list = h('div.menu-select__list.popover-glass', {
    id,
    popover: 'auto',
    role: 'listbox',
    'aria-labelledby': isField ? labelId : null,
    'aria-label': ariaKey ? t(ariaKey) : null,
    dataset: ariaKey ? { i18nAttr: `aria-label:${ariaKey}` } : {},
  }, items);

  anchorBelow(list, trigger, { align: isField ? 'start' : align });
  // Ở form, danh sách rộng ít nhất bằng ô
  if (isField) list.addEventListener('beforetoggle', () => { list.style.minWidth = `${trigger.offsetWidth}px`; });

  const focusItem = (i) => items[(i + items.length) % items.length].focus();
  const indexOf = (v) => options.findIndex((o) => o.value === v);

  function sync() {
    const option = options[indexOf(current)];
    triggerText.replaceChildren(...(isField ? [option.media?.(), labelNode(option)].filter(Boolean) : [option.short]));
    for (const item of items) item.setAttribute('aria-selected', String(item.dataset.value === current));
  }

  function choose(next) {
    list.hidePopover();
    trigger.focus();
    if (next === current) return;
    current = next;
    sync();
    onChange?.(next);
  }

  // Mở bằng mũi tên xuống cho giống ô chọn quen thuộc
  trigger.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowDown') return;
    e.preventDefault();
    list.showPopover();
  });
  list.addEventListener('toggle', (e) => {
    if (e.newState === 'open') focusItem(indexOf(current));
  });
  list.addEventListener('keydown', (e) => {
    const i = items.indexOf(document.activeElement);
    const next = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: items.length - 1 }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    focusItem(next);
  });

  sync();
  const el = h(`div.menu-select.is-${variant}`, {}, [
    isField && labelKey ? i18nText(labelKey, 'span', { class: 'field__label', id: labelId }) : null,
    trigger,
    list,
  ]);
  el.setValue = (next) => {
    current = next;
    sync();
  };
  return el;
}
