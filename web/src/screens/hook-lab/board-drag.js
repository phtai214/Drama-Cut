// Kéo thả thẻ Kanban (F13, kiểu Jira): thẻ nhấc lên thành kính nghiêng theo con trỏ, chỗ thả là khe đúng cỡ thẻ,
// các thẻ khác dạt ra bằng FLIP + spring. Thả: báo (cột, vị trí); thả ngoài cột thì thẻ bật về chỗ cũ.
import { animate } from 'motion';
import { h } from '../../lib/dom.js';
import { prefersReducedMotion } from '../../lib/motion.js';

const DRAG_START_PX = 4;
const SPRING = { type: 'spring', stiffness: 300, damping: 26 };
const SHIFT = { type: 'spring', stiffness: 520, damping: 40 };

// Vị trí khe trong danh sách thẻ (không tính thẻ đang kéo): trước thẻ đầu tiên có tâm nằm dưới con trỏ (hàm thuần)
export function slotIndex(centers, y) {
  const i = centers.findIndex((c) => y < c);
  return i < 0 ? centers.length : i;
}

// lanes: { col: { el, list } }, columns: thứ tự cột; onDrop(key, col, index, rect) / onCancel(key, rect)
export function attachDrag(board, { lanes, columns, onDrop, onCancel }) {
  let drag = null;
  let swallowClick = false;

  const cardsOf = (col, key) => [...lanes[col].list.querySelectorAll('.hl-card')].filter((c) => c.dataset.key !== key && !c.classList.contains('hl-card--ghost'));
  const laneAt = (x, y) => columns.find((c) => {
    const r = lanes[c].el.getBoundingClientRect();
    return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
  }) ?? null;

  // Đặt khe vào (cột, vị trí); các thẻ bị đẩy trượt từ chỗ cũ tới chỗ mới
  function placeSlot(col, index) {
    if (drag.slotAt?.col === col && drag.slotAt?.index === index) return;
    const moving = columns.flatMap((c) => cardsOf(c, drag.key));
    const before = new Map(moving.map((c) => [c, c.getBoundingClientRect().top]));
    const cards = col ? cardsOf(col, drag.key) : [];
    if (!col || lanes[col].el.hasAttribute('data-collapsed')) drag.slot.remove();
    else {
      lanes[col].list.querySelector('.hl-lane__empty')?.setAttribute('hidden', '');
      lanes[col].list.insertBefore(drag.slot, cards[index] ?? null);
    }
    columns.forEach((c) => {
      const empty = lanes[c].list.querySelector('.hl-lane__empty');
      if (empty && c !== col) empty.removeAttribute('hidden');
    });
    drag.slotAt = { col, index };
    if (prefersReducedMotion()) return;
    for (const c of moving) {
      const dy = before.get(c) - c.getBoundingClientRect().top;
      if (Math.abs(dy) > 0.5) animate(c, { y: [dy, 0] }, SHIFT);
    }
  }

  function start(e) {
    const { card } = drag;
    const r = card.getBoundingClientRect();
    const ghost = card.cloneNode(true);
    ghost.classList.add('hl-card--ghost');
    ghost.removeAttribute('tabindex');
    ghost.setAttribute('aria-hidden', 'true');
    // offsetWidth/Height: cỡ thật, không tính phồng lò xo lúc nhấn (pressSpring)
    Object.assign(ghost.style, { width: `${card.offsetWidth}px`, left: `${r.left}px`, top: `${r.top}px` });
    document.body.append(ghost);
    const slot = h('div.hl-slot', { 'aria-hidden': 'true', style: { height: `${card.offsetHeight}px` } });
    card.parentNode.insertBefore(slot, card);
    card.classList.add('is-lifted');
    board.classList.add('is-dragging');
    Object.assign(drag, { ghost, slot, dx: e.clientX - r.left, dy: e.clientY - r.top, active: true, slotAt: { col: drag.from, index: drag.fromIndex } });
    if (!prefersReducedMotion()) animate(ghost, { scale: [1, 1.03] }, SPRING);
  }

  function onMove(e) {
    if (!drag) return;
    if (!drag.active) {
      if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < DRAG_START_PX) return;
      start(e);
    }
    drag.ghost.style.left = `${e.clientX - drag.dx}px`;
    drag.ghost.style.top = `${e.clientY - drag.dy}px`;
    const over = laneAt(e.clientX, e.clientY);
    for (const c of columns) lanes[c].el.toggleAttribute('data-drop', c === over);
    if (!over) return placeSlot(null, 0);
    const centers = cardsOf(over, drag.key).map((c) => {
      const r = c.getBoundingClientRect();
      return r.top + r.height / 2;
    });
    placeSlot(over, slotIndex(centers, e.clientY));
  }

  function end(e) {
    const d = drag;
    drag = null;
    removeEventListener('pointermove', onMove);
    removeEventListener('pointerup', end);
    removeEventListener('pointercancel', end);
    if (!d?.active) return;
    swallowClick = true;
    setTimeout(() => { swallowClick = false; }, 0);
    const rect = d.ghost.getBoundingClientRect();
    d.ghost.remove();
    d.slot.remove();
    d.card.classList.remove('is-lifted');
    board.classList.remove('is-dragging');
    columns.forEach((c) => {
      lanes[c].el.removeAttribute('data-drop');
      lanes[c].list.querySelector('.hl-lane__empty')?.removeAttribute('hidden');
    });
    const at = e.type === 'pointerup' ? d.slotAt : null;
    if (at?.col && !(at.col === d.from && at.index === d.fromIndex)) onDrop(d.key, at.col, at.index, rect);
    else onCancel(d.key, rect);
  }

  board.addEventListener('pointerdown', (e) => {
    const card = e.target.closest('.hl-card');
    if (!card || e.button !== 0) return;
    const col = columns.find((c) => lanes[c].list.contains(card));
    const fromIndex = [...lanes[col].list.querySelectorAll('.hl-card')].indexOf(card);
    drag = { card, key: card.dataset.key, from: col, fromIndex, x: e.clientX, y: e.clientY, active: false };
    addEventListener('pointermove', onMove);
    addEventListener('pointerup', end);
    addEventListener('pointercancel', end);
  });

  return { swallowed: () => swallowClick };
}
