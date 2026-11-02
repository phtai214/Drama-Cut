// Dropdown menu (shadcn DropdownMenu): nút icon "…" mở danh sách hành động kính. ↑↓ di chuyển, Enter chọn,
// Esc đóng (popover tự lo). items: [{ labelKey, icon, onSelect, tone: 'danger', separator: true }]
import { h, nextId } from '../../lib/dom.js';
import { icon as iconEl } from '../../lib/icons.js';
import { anchorBelow } from '../../lib/popover.js';
import { button } from './button.js';
import { i18nText } from './text.js';

export function dropdownMenu({ tooltipKey, items, align = 'end' }) {
  const id = nextId('menu');
  const trigger = button({ variant: 'ghost', size: 'sm', iconOnly: true, icon: 'Ellipsis', tooltipKey, popovertarget: id, 'aria-haspopup': 'menu', 'aria-expanded': 'false' });
  const buttons = [];
  const nodes = items.map((it) => {
    if (it.separator) return h('div.menu__sep', { role: 'separator' });
    const b = h(`button.menu__item${it.tone === 'danger' ? '.is-danger' : ''}`, {
      type: 'button', role: 'menuitem', tabindex: '-1',
      onclick: () => {
        panel.hidePopover();
        it.onSelect();
      },
    }, [it.icon ? iconEl(it.icon) : null, i18nText(it.labelKey)]);
    buttons.push(b);
    return b;
  });
  const panel = h('div.menu.popover-glass', { id, popover: 'auto', role: 'menu' }, nodes);
  anchorBelow(panel, trigger, { align });
  panel.addEventListener('toggle', (e) => e.newState === 'open' && buttons[0]?.focus());
  panel.addEventListener('keydown', (e) => {
    const i = buttons.indexOf(document.activeElement);
    const next = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: buttons.length - 1 }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    buttons[(next + buttons.length) % buttons.length].focus();
  });
  return h('div.dropdown', {}, [trigger, panel]);
}
