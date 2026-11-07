// Rail thu gọn kiểu viên kính: một "giọt" sáng nằm dưới mục đang chọn; rê chuột (hoặc focus bàn phím)
// thì giọt trượt tới mục đó và nhãn chảy ra thành viên ngang dính liền với giọt (spring Motion).
// Sidebar mở rộng: giọt ẩn, mục đang chọn dùng kiểu "viên" như cũ.
import { animate } from 'motion';
import { h } from '../../lib/dom.js';
import { prefersReducedMotion } from '../../lib/motion.js';

const SPRING = { type: 'spring', stiffness: 340, damping: 28 };
// Giọt hơi kéo dài theo hướng chạy rồi tròn lại, như giọt nước trượt (chỉ khi có chuyển động)
const SQUASH = { scaleY: [1, 1.18, 1], scaleX: [1, 0.9, 1] };

export function attachRail(nav, items, prefs) {
  const label = h('span.side__pill-label');
  const pill = h('span.side__pill', { 'aria-hidden': 'true' }, label);
  // blob = hình tròn kính (co giãn riêng để viên nhãn không méo chữ)
  const blob = h('span.side__drop-blob');
  const drop = h('span.side__drop', { 'aria-hidden': 'true' }, [blob, pill]);
  nav.prepend(drop);
  let active = null;
  let shown = false;
  let lastY = null;

  const collapsed = () => prefs.get().sidebarCollapsed;
  const go = (el, props, opts = SPRING) => (prefersReducedMotion() ? animate(el, props, { duration: 0 }) : animate(el, props, opts));

  function moveTo(item, { instant = false } = {}) {
    if (!item) return;
    const y = item.offsetTop + (item.offsetHeight - drop.offsetHeight) / 2;
    if (instant) {
      lastY = y;
      return animate(drop, { y }, { duration: 0 });
    }
    const far = Math.abs(y - (lastY ?? y)) > 4;
    lastY = y;
    go(drop, { y });
    if (far && !prefersReducedMotion()) animate(blob, SQUASH, { duration: 0.32, ease: 'easeOut' });
  }

  function open(item) {
    if (!collapsed()) return;
    label.textContent = item.querySelector('.side__label')?.textContent ?? '';
    moveTo(item);
    drop.dataset.on = 'true';
    if (!shown) go(pill, { opacity: [0, 1], scaleX: [0.4, 1] });
    shown = true;
  }

  function close() {
    if (!shown) return;
    shown = false;
    go(pill, { opacity: 0, scaleX: 0.4 }, { duration: 0.15 });
    moveTo(active);
    delete drop.dataset.on;
  }

  for (const item of items) {
    item.addEventListener('pointerenter', () => open(item));
    item.addEventListener('focus', () => item.matches(':focus-visible') && open(item));
    item.addEventListener('blur', close);
  }
  nav.addEventListener('pointerleave', close);

  return {
    setActive(item) {
      active = item;
      // Đợi layout xong (lần đầu, đổi thu gọn/mở) rồi đặt giọt đúng chỗ
      requestAnimationFrame(() => moveTo(item, { instant: !shown }));
    },
    relayout() {
      requestAnimationFrame(() => moveTo(active, { instant: true }));
    },
  };
}
