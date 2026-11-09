// Danh sách hook bên trái của Hook Lab (F16, thay Kanban): nhóm Phim › Batch, mỗi hook một hàng (hook-card.js).
// ↑↓ Home End đi giữa các hàng (roving tabindex), Enter/Space chọn. Lọc rỗng → lời nhắn + Xóa lọc ở thanh công cụ.
// Sidebar app mở rộng (09/11/2026): cùng DOM thành dải thẻ ngang dưới ô tìm (CSS theo .shell[data-sidebar]); mỗi thẻ
// có view-transition-name riêng để khi thu / mở sidebar thẻ bay mượt từ cột dọc sang dải ngang (lib/sidebar-motion.js).
// Đầu mỗi batch: số hook từng loại A/B/C (ô màu như huy hiệu loại).
import { h } from '../../lib/dom.js';
import { t } from '../../lib/i18n.js';
import { badge } from '../../components/ui/badge.js';
import { i18nText } from '../../components/ui/text.js';
import { hookRow } from './hook-card.js';
import { flatKeys, hookKey, TYPES } from './hook-model.js';

const typeCounts = (hooks) => h('span.hl-rail__types', {}, TYPES.map((ty) => [ty, hooks.filter((hk) => hk.type === ty).length]).filter(([, n]) => n).map(([ty, n]) => h('span.hl-rail__type', {}, [badge({ tone: ty }), h('span.mono', {}, String(n))])));

export function hookRail({ onSelect }) {
  const list = h('div.hl-rail__list', { role: 'listbox', 'aria-label': t('hookstudio.railLabel'), dataset: { i18nAttr: 'aria-label:hookstudio.railLabel' } });
  const el = h('nav.hl-rail', {}, list);
  let keys = [];

  list.addEventListener('keydown', (e) => {
    const rows = [...list.querySelectorAll('.hl-row')];
    const i = rows.indexOf(document.activeElement);
    // Dải ngang: ←→ đi như ↑↓
    const next = { ArrowDown: i + 1, ArrowUp: i - 1, ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: rows.length - 1 }[e.key];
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
      // Trong listbox chỉ được có option / group: khối phim là group có nhãn, tiêu đề phim chỉ để nhìn
      list.replaceChildren(...groups.map((f) => h('div.hl-rail__film', { role: 'group', 'aria-label': f.title }, [
        h('div.hl-rail__film-title', { title: f.title, 'aria-hidden': 'true' }, [h('span', {}, f.title), h('span.hl-rail__count.mono', {}, String(f.batches.reduce((n, b) => n + b.hooks.length, 0)))]),
        ...f.batches.map((b) => h('div.hl-rail__batch', { role: 'group', 'aria-label': `${f.title} · ${b.batch}` }, [
          h('div.hl-rail__batch-head', { 'aria-hidden': 'true' }, [h('span.mono', {}, b.batch), typeCounts(b.hooks)]),
          h('div.hl-rail__cards', {}, b.hooks.map((hk) => hookRow(hk, { selected: hookKey(hk) === selected, live: live.has(hookKey(hk)), onSelect }))),
        ])),
      ])));
      // Tên view-transition theo vị trí (duy nhất trong trang) cho chuyển dọc ↔ ngang
      list.querySelectorAll('.hl-row').forEach((row, i) => { row.style.viewTransitionName = `hl-card-${i}`; });
      if (selected && !keys.includes(selected)) list.querySelector('.hl-row')?.setAttribute('tabindex', '0');
      if (focusedKey) list.querySelector(`.hl-row[data-key="${CSS.escape(focusedKey)}"]`)?.focus();
    },
    focusSelected() {
      list.querySelector('.hl-row[aria-selected="true"]')?.focus();
    },
    // Dải ngang: cuộn thẻ đang chọn vào giữa tầm nhìn (không kéo cả trang)
    revealSelected() {
      const row = list.querySelector('.hl-row[aria-selected="true"]');
      if (row && el.scrollWidth > el.clientWidth) el.scrollTo({ left: row.offsetLeft - (el.clientWidth - row.offsetWidth) / 2, behavior: 'smooth' });
    },
  };
}
