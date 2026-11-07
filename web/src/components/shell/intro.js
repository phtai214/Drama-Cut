// Intro khi mở / tải lại app (F15, Trace 07/11/2026, tham khảo animate-ui.com): dấu DramaCut vẽ nét rồi tô màu,
// chữ "DramaCut" ghép từng ký tự (mờ → nét, trồi lên), dòng giới thiệu + thanh nạp có % chạy; rồi logo bay đúng về chỗ
// logo ở sidebar, lớp phủ tan, app hiện ra từ mờ sang rõ và số liệu Thư viện bắt đầu chạy (lib/intro-gate.js).
// Bấm chuột / phím bất kỳ để bỏ qua. Không chạy khi giảm chuyển động, pref `intro` tắt, hoặc trình duyệt tự động
// (Playwright) trừ khi URL có ?intro.
import { animate } from 'motion';
import { h } from '../../lib/dom.js';
import { t } from '../../lib/i18n.js';
import { prefersReducedMotion } from '../../lib/motion.js';
import { finishIntro } from '../../lib/intro-gate.js';
import { LETTERS, MARK } from './brand-paths.js';

const NS = 'http://www.w3.org/2000/svg';
const EASE = [0.2, 0.8, 0.2, 1];
const HOLD_MS = 1850;

const svgEl = (tag, attrs) => {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  return el;
};

function logoSvg() {
  const svg = svgEl('svg', { viewBox: '0 0 298.43 80', class: 'intro__logo', 'aria-hidden': 'true' });
  const mark = svgEl('g', { transform: 'scale(1.38)' });
  const pieces = MARK.map((m) => svgEl('path', { d: m.d, fill: m.fill, stroke: '#0297DE', 'stroke-width': '1.2', pathLength: '1', class: 'intro__piece' }));
  mark.append(...pieces);
  const letters = LETTERS.map((l) => {
    const g = svgEl('g', { transform: `translate(${l.x} 52) scale(1 -1)` });
    const p = svgEl('path', { d: l.d, class: 'intro__letter' });
    g.append(p);
    return { g, p };
  });
  svg.append(mark, ...letters.map((l) => l.g));
  return { svg, pieces, letters: letters.map((l) => l.p) };
}

export function shouldPlayIntro(prefs) {
  const forced = new URLSearchParams(location.search).has('intro');
  if (forced) return true;
  return prefs.get().intro !== false && !prefersReducedMotion() && !navigator.webdriver;
}

export function playIntro(prefs) {
  const root = document.documentElement;
  if (!shouldPlayIntro(prefs)) return finishIntro();

  const { svg, pieces, letters } = logoSvg();
  const pct = h('span.intro__pct.mono', {}, '00');
  const bar = h('span.intro__bar', {}, h('i'));
  const tagline = h('p.intro__tag', {}, t('intro.tagline'));
  const stage = h('div.intro__stage', {}, [svg, tagline, h('div.intro__load', {}, [bar, pct])]);
  const overlay = h('div.intro', { role: 'presentation' }, [h('div.intro__grid'), h('div.intro__glow'), stage]);
  root.dataset.intro = 'playing';
  document.body.append(overlay);

  const running = [];
  const run = (...a) => { const c = animate(...a); running.push(c); return c; };

  // 1. Vẽ nét dấu → tô màu; 2. chữ ghép; 3. dòng giới thiệu giãn chữ về bình thường; 4. thanh nạp + %
  run(pieces, { strokeDashoffset: [1, 0] }, { duration: 0.8, ease: EASE, delay: (i) => i * 0.08 });
  run(pieces, { fillOpacity: [0, 1], strokeOpacity: [1, 0] }, { duration: 0.45, delay: 0.6 });
  run(letters, { opacity: [0, 1], y: [14, 0], filter: ['blur(8px)', 'blur(0px)'] }, { duration: 0.5, ease: EASE, delay: (i) => 0.45 + i * 0.055 });
  run(tagline, { opacity: [0, 1], letterSpacing: ['0.4em', '0.02em'] }, { duration: 0.7, ease: EASE, delay: 0.95 });
  run(bar.firstChild, { scaleX: [0, 1] }, { duration: 1.5, ease: [0.4, 0, 0.2, 1], delay: 0.2 });
  run(0, 100, { duration: 1.5, ease: [0.4, 0, 0.2, 1], delay: 0.2, onUpdate: (v) => { pct.textContent = String(Math.round(v)).padStart(2, '0'); } });

  let done = false;
  async function leave(fast) {
    if (done) return;
    done = true;
    clearTimeout(timer);
    removeEventListener('keydown', skip, true);
    overlay.removeEventListener('pointerdown', skip);
    if (fast) running.forEach((c) => c.complete?.());
    // Logo bay về đúng logo ở sidebar (mở rộng: logo chữ; thu gọn: dấu), lớp phủ tan cùng lúc
    const target = [...document.querySelectorAll('.side__logo, .side__mark')].find((el) => el.getClientRects().length && el.getBoundingClientRect().width);
    const from = svg.getBoundingClientRect();
    const fly = [];
    if (target && !fast) {
      const to = target.getBoundingClientRect();
      const collapsed = target.classList.contains('side__mark');
      // Thu gọn chỉ có dấu: dấu chiếm ~86% chiều cao logo, tâm dấu ở 13% bề ngang logo (theo viewBox gốc)
      const scale = collapsed ? to.height / (from.height * 0.86) : to.height / from.height;
      const fx = collapsed ? 0.132 : 0.5;
      const tx = to.left + to.width / 2 - (from.left + from.width / 2 + (fx - 0.5) * from.width * scale);
      const ty = to.top + to.height / 2 - (from.top + from.height / 2);
      if (collapsed) fly.push(animate(letters, { opacity: 0 }, { duration: 0.2 }));
      fly.push(animate(svg, { x: tx, y: ty, scale }, { duration: 0.6, ease: [0.65, 0, 0.35, 1] }));
    }
    root.removeAttribute('data-intro');
    fly.push(animate([tagline, overlay.querySelector('.intro__load')], { opacity: 0, y: 8 }, { duration: 0.25 }));
    fly.push(animate(overlay, { backgroundColor: 'rgba(0,0,0,0)' }, { duration: 0.5, delay: 0.1 }));
    fly.push(animate(overlay.querySelectorAll('.intro__grid, .intro__glow'), { opacity: 0 }, { duration: 0.4 }));
    finishIntro();
    await Promise.all(fly.map((c) => c.finished ?? c));
    await animate(svg, { opacity: 0 }, { duration: 0.15 }).finished;
    overlay.remove();
  }
  const skip = () => leave(true);
  const timer = setTimeout(() => leave(false), HOLD_MS + 250);
  addEventListener('keydown', skip, { capture: true, once: true });
  overlay.addEventListener('pointerdown', skip, { once: true });
}
