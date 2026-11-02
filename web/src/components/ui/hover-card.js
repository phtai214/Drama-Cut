// Hover card (shadcn HoverCard): rê chuột lên phần tử khớp selector trong container → thẻ kính nổi phía trên
// hiện chi tiết. Một thẻ dùng chung cho cả trang. Chỉ là phần bổ sung cho chuột: mọi thông tin vẫn có ở bảng.
import { h } from '../../lib/dom.js';

const OPEN_DELAY = 120;
const GAP = 8;
let card = null;

function sharedCard() {
  if (!card) {
    card = h('div.hover-card.popover-glass', { popover: 'manual', role: 'tooltip' });
    document.body.append(card);
  }
  return card;
}

function place(panel, target) {
  const r = target.getBoundingClientRect();
  const w = panel.offsetWidth;
  const hgt = panel.offsetHeight;
  const left = Math.min(Math.max(GAP, r.left + r.width / 2 - w / 2), innerWidth - w - GAP);
  // Phía trên; không đủ chỗ thì lật xuống dưới
  const top = r.top - hgt - GAP >= GAP ? r.top - hgt - GAP : r.bottom + GAP;
  Object.assign(panel.style, { left: `${left}px`, top: `${top}px` });
}

// render(el) → node | null (null: không hiện thẻ cho phần tử này)
export function attachHoverCard(container, selector, render) {
  let timer = 0;
  let current = null;

  const hide = () => {
    clearTimeout(timer);
    current = null;
    if (card?.matches(':popover-open')) card.hidePopover();
  };

  container.addEventListener('pointerover', (e) => {
    const target = e.target.closest(selector);
    if (!target || target === current || !container.contains(target)) return;
    clearTimeout(timer);
    current = target;
    timer = setTimeout(() => {
      const content = render(target);
      if (!content || current !== target) return;
      const panel = sharedCard();
      panel.replaceChildren(content);
      if (!panel.matches(':popover-open')) panel.showPopover();
      place(panel, target);
    }, OPEN_DELAY);
  });
  container.addEventListener('pointerleave', hide);
  // Rời màn (router thay nội dung) thì thẻ không được treo lại
  container.addEventListener('pointerdown', hide);
  return hide;
}
