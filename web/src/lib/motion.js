// Chuyển động có mục đích (phản hồi, hướng, trạng thái). Giảm chuyển động → chỉ fade ngắn.
import { animate } from 'motion';

const SPRING = { type: 'spring', stiffness: 300, damping: 26 };

export const prefersReducedMotion = () =>
  matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.motion === 'reduce';

// Phồng nhẹ khi bấm (kính, nút chính)
export function pressSpring(el) {
  if (prefersReducedMotion()) return;
  animate(el, { scale: [1.02, 1] }, SPRING);
}

// Vào màn: trượt nhẹ 8px + fade
export function enter(el, { y = 8 } = {}) {
  if (prefersReducedMotion()) return animate(el, { opacity: [0, 1] }, { duration: 0.1 });
  return animate(el, { opacity: [0, 1], y: [y, 0] }, { duration: 0.24, ease: [0.2, 0.8, 0.2, 1] });
}

export function exit(el) {
  return animate(el, { opacity: 0 }, { duration: prefersReducedMotion() ? 0.1 : 0.15 });
}

// Chuyển bước Wizard: trượt ngang 24px theo hướng đi + fade (docs/03)
export function slideIn(el, dir = 1) {
  if (prefersReducedMotion()) return animate(el, { opacity: [0, 1] }, { duration: 0.1 });
  return animate(el, { opacity: [0, 1], x: [24 * dir, 0] }, { duration: 0.4, ease: [0.2, 0.8, 0.2, 1] });
}

// Số đếm tăng dần khi mở màn (docs/03); giảm chuyển động thì hiện ngay
export function countUp(el, to, format = (v) => String(Math.round(v))) {
  if (prefersReducedMotion() || !to) {
    el.textContent = format(to);
    return;
  }
  animate(0, to, { duration: 0.6, ease: [0.2, 0.8, 0.2, 1], onUpdate: (v) => { el.textContent = format(v); } });
}

// Các khối vào so le (40ms mỗi khối), trượt 8px + fade
export function stagger(els, { step = 0.04, y = 8 } = {}) {
  if (prefersReducedMotion()) return;
  els.forEach((el, i) => animate(el, { opacity: [0, 1], y: [y, 0] }, { duration: 0.28, delay: i * step, ease: [0.2, 0.8, 0.2, 1] }));
}
