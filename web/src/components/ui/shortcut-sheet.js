// Bảng phím tắt (`?`): đọc từ sổ phím (lib/shortcuts.js), chia nhóm; nhóm của màn đang mở đứng đầu.
import { h } from '../../lib/dom.js';
import { t } from '../../lib/i18n.js';
import { comboKeys, listShortcuts } from '../../lib/shortcuts.js';
import { openModal } from './modal.js';
import { kbd } from './kbd.js';
import { i18nText } from './text.js';

const GROUPS = ['general', 'navigate', 'library', 'studio', 'hooks'];
let open = null;

export function openShortcutSheet({ screen } = {}) {
  // Esc vừa đóng: sự kiện close của <dialog> đến trễ một nhịp, `open` còn trỏ hộp đã đóng → coi như chưa mở
  if (open && !open.el.open) open = null;
  if (open) return open.close();
  const all = listShortcuts();
  const order = [...GROUPS].sort((a, b) => (b === screen) - (a === screen));
  const sections = order.map((g) => {
    const items = all.filter((d) => d.group === g);
    if (!items.length) return null;
    return h('section.keys__group', {}, [
      i18nText(`shortcuts.group.${g}`, 'h3', { class: 'keys__head' }),
      h('dl.keys__list', {}, items.map((d) => h('div.keys__row', {}, [
        i18nText(d.labelKey, 'dt', { class: 'keys__label' }),
        h('dd.keys__combo', {}, kbd(d.keys ?? comboKeys(d.combo))),
      ]))),
    ]);
  });
  open = openModal({
    titleKey: 'shortcuts.title',
    descKey: 'shortcuts.desc',
    width: 'lg',
    // Màn thấp thì bảng cuộn: vùng cuộn nhận focus để cuộn được bằng bàn phím (axe scrollable-region-focusable)
    body: h('div.keys', { tabindex: '0', role: 'region', 'aria-label': t('shortcuts.title') }, sections),
    onClose: () => { open = null; },
  });
  return open;
}
