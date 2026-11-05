// Kanban 3 cột Ý tưởng → Đang gen → Xong. Kéo thẻ bằng pointer (chuột/bút/trackpad): thẻ đang cầm nổi lên thành
// lớp kính đi theo con trỏ, cột dưới con trỏ sáng lên; thả xong thẻ bật (spring) từ chỗ thả về chỗ mới.
// Bàn phím: ↑↓ đi trong cột, ←→ sang cột bên, ⌥←/⌥→ chuyển thẻ sang cột bên, ⌥↑/⌥↓ đổi thứ tự trong cột,
// Enter mở chi tiết. Thả thẻ vào giữa các thẻ khác = đặt đúng chỗ đó (thứ tự lưu trong hooks.json, F12).
import { animate } from 'motion';
import { h } from '../../lib/dom.js';
import { prefersReducedMotion } from '../../lib/motion.js';
import { i18nText } from '../../components/ui/text.js';
import { hookCard } from './hook-card.js';
import { COLUMNS, hookKey, neighborColumn } from './hook-model.js';

const DRAG_START_PX = 4;
const SPRING = { type: 'spring', stiffness: 300, damping: 26 };

export function createBoard({ onSelect, onMove }) {
  const lanes = Object.fromEntries(COLUMNS.map((c) => {
    const count = h('span.hl-lane__count.mono');
    const list = h('div.hl-lane__list', { role: 'listbox', 'aria-label': c, dataset: { i18nAttr: `aria-label:hooklab.col.${c}` } });
    const el = h('section.hl-lane', { dataset: { status: c } }, [
      h('header.hl-lane__head', {}, [i18nText(`hooklab.col.${c}`, 'h2', { class: 'hl-lane__title' }), count]),
      list,
    ]);
    return [c, { el, list, count }];
  }));
  const el = h('div.hl-board', {}, COLUMNS.map((c) => lanes[c].el));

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

  // Vị trí thả trong cột: trước thẻ đầu tiên có tâm nằm dưới con trỏ
  function dropIndex(col, y, key) {
    const cards = [...lanes[col].list.querySelectorAll('.hl-card')].filter((c) => c.dataset.key !== key);
    const i = cards.findIndex((c) => {
      const r = c.getBoundingClientRect();
      return y < r.top + r.height / 2;
    });
    return i < 0 ? cards.length : i;
  }

  // ——— Kéo thả ———
  let drag = null;
  // pointerup của lần kéo vẫn sinh click: bỏ đúng một click đó
  let swallowClick = false;

  function laneAt(x, y) {
    return COLUMNS.find((c) => {
      const r = lanes[c].el.getBoundingClientRect();
      return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
    }) ?? null;
  }

  function startDrag(e) {
    const card = drag.card;
    const r = card.getBoundingClientRect();
    const ghost = card.cloneNode(true);
    ghost.classList.add('hl-card--ghost');
    ghost.removeAttribute('tabindex');
    ghost.setAttribute('aria-hidden', 'true');
    Object.assign(ghost.style, { width: `${r.width}px`, left: `${r.left}px`, top: `${r.top}px` });
    document.body.append(ghost);
    card.classList.add('is-lifted');
    el.classList.add('is-dragging');
    Object.assign(drag, { ghost, dx: e.clientX - r.left, dy: e.clientY - r.top, active: true });
    if (!prefersReducedMotion()) animate(ghost, { scale: [1, 1.03] }, SPRING);
  }

  function onPointerMove(e) {
    if (!drag) return;
    if (!drag.active) {
      if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < DRAG_START_PX) return;
      startDrag(e);
    }
    drag.ghost.style.left = `${e.clientX - drag.dx}px`;
    drag.ghost.style.top = `${e.clientY - drag.dy}px`;
    const over = laneAt(e.clientX, e.clientY);
    for (const c of COLUMNS) lanes[c].el.toggleAttribute('data-drop', c === over);
  }

  function endDrag(e) {
    const d = drag;
    drag = null;
    removeEventListener('pointermove', onPointerMove);
    removeEventListener('pointerup', endDrag);
    removeEventListener('pointercancel', endDrag);
    if (!d?.active) return;
    swallowClick = true;
    setTimeout(() => { swallowClick = false; }, 0);
    const rect = d.ghost.getBoundingClientRect();
    d.ghost.remove();
    d.card.classList.remove('is-lifted');
    el.classList.remove('is-dragging');
    COLUMNS.forEach((c) => lanes[c].el.removeAttribute('data-drop'));
    const to = e.type === 'pointerup' ? laneAt(e.clientX, e.clientY) : null;
    const at = to ? dropIndex(to, e.clientY, d.key) : null;
    const from = where(d.key);
    if (to && !(to === from?.col && at === from?.i)) move(d.key, to, rect, at);
    else {
      // Thả ngoài cột / đúng chỗ cũ: thẻ bật về chỗ cũ
      landing = { key: d.key, rect };
      land();
    }
  }

  el.addEventListener('pointerdown', (e) => {
    const card = e.target.closest('.hl-card');
    if (!card || e.button !== 0) return;
    const key = card.dataset.key;
    drag = { card, key, from: where(key)?.col, x: e.clientX, y: e.clientY, active: false };
    addEventListener('pointermove', onPointerMove);
    addEventListener('pointerup', endDrag);
    addEventListener('pointercancel', endDrag);
  });

  // Bấm (không kéo) = chọn
  el.addEventListener('click', (e) => {
    const card = e.target.closest('.hl-card');
    if (card && !swallowClick) onSelect(card.dataset.key);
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
