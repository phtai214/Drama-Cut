// Chuyển động có mục đích (phản hồi, hướng, trạng thái). Giảm chuyển động → chỉ fade ngắn.
import { animate } from 'motion';
import { introDone } from './intro-gate.js';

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

// Số đếm khi mở màn (docs/03). F15: chờ intro xong (lib/intro-gate.js), rồi "giải mã": các chữ số nhảy ngẫu nhiên
// một nhịp ngắn, sau đó đếm lên và khóa dần từ trái sang phải. Giảm chuyển động thì hiện ngay.
export function countUp(el, to, format = (v) => String(Math.round(v))) {
  if (prefersReducedMotion() || !to) {
    el.textContent = format(to);
    return;
  }
  const final = format(to);
  el.textContent = final.replace(/\d/g, '0');
  introDone.then(() => {
    const t0 = performance.now();
    const SCRAMBLE = 320;
    const COUNT = 700;
    const tick = (now) => {
      if (!el.isConnected) return;
      const ms = now - t0;
      if (ms < SCRAMBLE) {
        el.textContent = final.replace(/\d/g, () => String(Math.floor(Math.random() * 10)));
      } else {
        const p = Math.min(1, (ms - SCRAMBLE) / COUNT);
        const eased = 1 - (1 - p) ** 3;
        const text = format(to * eased);
        // Chữ số bên trái khóa trước, phần còn lại vẫn nhấp nháy tới khi xong
        const locked = Math.floor(final.length * p);
        el.textContent = p < 1 ? final.slice(0, locked) + text.slice(locked).replace(/\d/g, (d, i) => (i % 2 ? d : String(Math.floor(Math.random() * 10)))) : final;
        if (p >= 1) return;
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

// Các khối vào so le (40ms mỗi khối), trượt 8px + fade
// F15: chờ intro xong; khối ẩn sẵn để không nháy trước khi vào
export function stagger(els, { step = 0.04, y = 8 } = {}) {
  if (prefersReducedMotion()) return;
  els.forEach((el) => { el.style.opacity = '0'; });
  introDone.then(() => els.forEach((el, i) => animate(el, { opacity: [0, 1], y: [y, 0] }, { duration: 0.28, delay: i * step, ease: [0.2, 0.8, 0.2, 1] })));
}
