// Danh sách hook bên trái của Hook Lab (F16, thay Kanban): nhóm Phim › Batch, mỗi hook một hàng (hook-card.js).
// ↑↓ Home End đi giữa các hàng (roving tabindex), Enter/Space chọn. Lọc rỗng → lời nhắn + Xóa lọc ở thanh công cụ.
import { h } from '../../lib/dom.js';
import { t } from '../../lib/i18n.js';
import { i18nText } from '../../components/ui/text.js';
import { hookRow } from './hook-card.js';
import { flatKeys, hookKey } from './hook-model.js';

export function hookRail({ onSelect }) {
  const list = h('div.hl-rail__list', { role: 'listbox', 'aria-label': t('hookstudio.railLabel'), dataset: { i18nAttr: 'aria-label:hookstudio.railLabel' } });
  const el = h('nav.hl-rail', {}, list);
  let keys = [];

  list.addEventListener('keydown', (e) => {
    const rows = [...list.querySelectorAll('.hl-row')];
    const i = rows.indexOf(document.activeElement);
    const next = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: rows.length - 1 }[e.key];
    if (next === undefined || !rows.length) return;
    e.preventDefault();
    const row = rows[Math.max(0, Math.min(rows.length - 1, next))];
    row.focus();
    onSelect(row.dataset.key);
  });

  return {
    el,
    // groups: groupHooks(); live: Set khóa hook đang gen
    render(groups, selected, live = new Set()) {
      keys = flatKeys(groups);
      // Dữ liệu đổi (lưu trạng thái, SSE) dựng lại hàng: giữ focus đúng hàng đang đứng để ↑↓ đi tiếp
      const focusedKey = list.contains(document.activeElement) ? document.activeElement.dataset.key : null;
      if (!keys.length) {
        list.replaceChildren(i18nText('hookstudio.railEmpty', 'p', { class: 'hl-rail__empty' }));
        return;
      }
      list.replaceChildren(...groups.map((f) => h('section.hl-rail__film', {}, [
        h('h2.hl-rail__film-title', { title: f.title }, [h('span', {}, f.title), h('span.hl-rail__count.mono', {}, String(f.batches.reduce((n, b) => n + b.hooks.length, 0)))]),
        ...f.batches.map((b) => h('div.hl-rail__batch', { role: 'group', 'aria-label': `${f.title} · ${b.batch}` }, [
          h('div.hl-rail__batch-head.mono', {}, b.batch),
          ...b.hooks.map((hk) => hookRow(hk, { selected: hookKey(hk) === selected, live: live.has(hookKey(hk)), onSelect })),
        ])),
      ])));
      if (selected && !keys.includes(selected)) list.querySelector('.hl-row')?.setAttribute('tabindex', '0');
      if (focusedKey) list.querySelector(`.hl-row[data-key="${CSS.escape(focusedKey)}"]`)?.focus();
    },
    focusSelected() {
      list.querySelector('.hl-row[aria-selected="true"]')?.focus();
    },
  };
}
