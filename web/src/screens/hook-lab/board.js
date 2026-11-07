// Kanban 3 cột Ý tưởng → Đang gen → Xong (F13 kiểu Jira): cột thu gọn được, thẻ vào so le 40ms.
// Kéo thả ở board-drag.js (khe thả + thẻ khác dạt ra); thả xong thẻ bật (spring) từ chỗ thả về chỗ mới.
// Bàn phím: ↑↓ đi trong cột, ←→ sang cột bên, ⌥←/⌥→ chuyển thẻ sang cột bên, ⌥↑/⌥↓ đổi thứ tự trong cột,
// Enter mở chi tiết. Thả thẻ vào giữa các thẻ khác = đặt đúng chỗ đó (thứ tự lưu trong hooks.json, F12).
import { animate } from 'motion';
import { h } from '../../lib/dom.js';
import { prefersReducedMotion } from '../../lib/motion.js';
import { icon } from '../../lib/icons.js';
import { button } from '../../components/ui/button.js';
import { i18nText } from '../../components/ui/text.js';
import { hookCard } from './hook-card.js';
import { attachDrag } from './board-drag.js';
import { COLUMNS, hookKey, neighborColumn } from './hook-model.js';

const SPRING = { type: 'spring', stiffness: 300, damping: 26 };
// Cột đang thu gọn (giữ khi quay lại màn)
const folded = new Set();

export function createBoard({ onSelect, onMove }) {
  const lanes = Object.fromEntries(COLUMNS.map((c) => {
    const count = h('span.hl-lane__count.mono');
    const list = h('div.hl-lane__list', { role: 'listbox', 'aria-label': c, dataset: { i18nAttr: `aria-label:hooklab.col.${c}` } });
    const fold = button({ variant: 'ghost', size: 'sm', iconOnly: true, icon: 'ChevronsLeft', tooltipKey: 'hooklab.fold', class: 'hl-lane__fold', onClick: () => setFold(c, !folded.has(c)) });
    const el = h('section.hl-lane', { dataset: { status: c } }, [
      h('header.hl-lane__head', {}, [h('span.hl-lane__dot', { 'aria-hidden': 'true' }), i18nText(`hooklab.col.${c}`, 'h2', { class: 'hl-lane__title' }), count, fold]),
      list,
    ]);
    return [c, { el, list, count, fold }];
  }));
  const el = h('div.hl-board', {}, COLUMNS.map((c) => lanes[c].el));
  function setFold(c, on) {
    if (on) folded.add(c);
    else folded.delete(c);
    const { el: lane, fold } = lanes[c];
    lane.toggleAttribute('data-collapsed', on);
    fold.setAttribute('aria-expanded', String(!on));
    fold.querySelector('.lucide')?.replaceWith(icon(on ? 'ChevronsRight' : 'ChevronsLeft'));
  }
  COLUMNS.forEach((c) => setFold(c, folded.has(c)));
  let entered = false;

  let cols = Object.fromEntries(COLUMNS.map((c) => [c, []]));
  let selected = null;
  // Thẻ vừa thả: vị trí lúc thả để bật về chỗ mới sau khi vẽ lại
  let landing = null;

  const cardEl = (key) => el.querySelector(`.hl-card[data-key="${CSS.escape(key)}"]`);
  const where = (key) => {
    for (const c of COLUMNS) {
      const i = cols[c].findIndex((hk) => hookKey(hk) === key);
      if (i >= 0) return { col: c, i };
    }
    return null;
  };

  function render(next, selectedKey) {
    cols = next;
    selected = selectedKey;
    const focused = el.contains(document.activeElement) ? document.activeElement?.dataset?.key : null;
    for (const c of COLUMNS) {
      const { list, count } = lanes[c];
      count.textContent = String(cols[c].length);
      list.replaceChildren(...(cols[c].length
        ? cols[c].map((hk) => hookCard(hk, { selected: hookKey(hk) === selected }))
        : [i18nText('hooklab.laneEmpty', 'p', { class: 'hl-lane__empty' })]));
    }
    // Không có thẻ nào đang chọn: thẻ đầu tiên nhận Tab
    if (!selected || !cardEl(selected)) el.querySelector('.hl-card')?.setAttribute('tabindex', '0');
    if (focused) cardEl(focused)?.focus({ preventScroll: true });
    if (landing) land();
    // Lần đầu mở màn: thẻ hiện so le 40ms/thẻ (docs/03)
    if (!entered && !prefersReducedMotion()) {
      el.querySelectorAll('.hl-card').forEach((card, i) => animate(card, { opacity: [0, 1], y: [8, 0] }, { duration: 0.24, delay: Math.min(i, 12) * 0.04, ease: [0.2, 0.8, 0.2, 1] }));
    }
    entered = true;
  }

  function land() {
    const { key, rect } = landing;
    landing = null;
    const card = cardEl(key);
    if (!card || prefersReducedMotion()) return;
    const now = card.getBoundingClientRect();
    animate(card, { x: [rect.left - now.left, 0], y: [rect.top - now.top, 0], scale: [1.03, 1] }, SPRING);
  }

  // index: vị trí trong cột đích (bỏ qua thẻ đang chuyển); không có thì cuối cột
  function move(key, status, rect, index = null) {
    const from = where(key);
    if (!from || !status) return;
    const to = index ?? cols[status].filter((hk) => hookKey(hk) !== key).length;
    if (status === from.col && to === from.i) return;
    landing = rect ? { key, rect } : null;
    onMove(key, status, to, cols[status]);
  }

  const drag = attachDrag(el, {
    lanes,
    columns: COLUMNS,
    onDrop: (key, col, index, rect) => move(key, col, rect, index),
    // Thả ngoài cột / đúng chỗ cũ: thẻ bật về chỗ cũ
    onCancel: (key, rect) => {
      landing = { key, rect };
      land();
    },
  });

  // Bấm (không kéo) = chọn
  el.addEventListener('click', (e) => {
    const card = e.target.closest('.hl-card');
    if (card && !drag.swallowed()) onSelect(card.dataset.key);
  });

  el.addEventListener('keydown', (e) => {
    const card = e.target.closest('.hl-card');
    if (!card) return;
    const key = card.dataset.key;
    const at = where(key);
    if (!at) return;
    const focusKey = (k) => {
      if (!k) return;
      onSelect(k);
      cardEl(k)?.focus();
    };
    if (e.altKey && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
      e.preventDefault();
      const to = neighborColumn(at.col, e.key === 'ArrowLeft' ? -1 : 1);
      if (to) {
        // Giữ hàng đang đứng (thẻ không nhảy xuống cuối cột bên)
        move(key, to, card.getBoundingClientRect(), Math.min(at.i, cols[to].length));
        requestAnimationFrame(() => cardEl(key)?.focus());
      }
      return;
    }
    if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
      e.preventDefault();
      const to = at.i + (e.key === 'ArrowUp' ? -1 : 1);
      if (to >= 0 && to < cols[at.col].length) {
        move(key, at.col, card.getBoundingClientRect(), to);
        requestAnimationFrame(() => cardEl(key)?.focus());
      }
      return;
    }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const next = cols[at.col][at.i + (e.key === 'ArrowDown' ? 1 : -1)];
      focusKey(next && hookKey(next));
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      // Sang cột bên có thẻ gần nhất theo thứ tự
      let c = at.col;
      do c = neighborColumn(c, e.key === 'ArrowLeft' ? -1 : 1); while (c && !cols[c].length);
      if (c) focusKey(hookKey(cols[c][Math.min(at.i, cols[c].length - 1)]));
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onSelect(key);
    }
  });

  return { el, render, focus: (key) => cardEl(key)?.focus() };
}
