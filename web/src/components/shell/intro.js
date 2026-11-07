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
// Ra chậm, đáp êm (kiểu expo-out): chữ trồi lên rồi lắng lại thay vì bật vào
const SETTLE = [0.16, 1, 0.3, 1];
const GLIDE = [0.65, 0, 0.35, 1];
// Trace góp ý 07/11/2026: dài thêm ~1,5s rồi bớt 2 lần 0,5s (2,6s), chữ ghép vẫn đủ chậm để kịp nhìn
const HOLD_MS = 2600;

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
  const load = h('div.intro__load', {}, [bar, pct]);
  const stage = h('div.intro__stage', {}, [svg, tagline, load]);
  const overlay = h('div.intro', { role: 'presentation' }, [h('div.intro__grid'), h('div.intro__glow'), stage]);
  root.dataset.intro = 'playing';
  document.body.append(overlay);
  // Logo thật ở sidebar ẩn suốt intro: logo intro bay về đáp đúng chỗ rồi mới đổi sang logo thật trong cùng một
  // khung hình, nên không có hai logo chồng nhau (dư ảnh)
  const sideLogos = [...document.querySelectorAll('.side__logo, .side__mark')];
  sideLogos.forEach((el) => { el.style.visibility = 'hidden'; });

  const running = [];
  const run = (...a) => { const c = animate(...a); running.push(c); return c; };

  // 1. Vẽ nét dấu → tô màu; 2. chữ ghép từng ký tự; 3. dòng giới thiệu giãn chữ về bình thường; 4. thanh nạp + %
  run(pieces, { strokeDashoffset: [1, 0] }, { duration: 0.85, ease: EASE, delay: (i) => 0.08 + i * 0.1 });
  run(pieces, { fillOpacity: [0, 1], strokeOpacity: [1, 0] }, { duration: 0.5, ease: EASE, delay: 0.7 });
  run(letters, { opacity: [0, 1], y: [24, 0], filter: ['blur(12px)', 'blur(0px)'] }, { duration: 0.75, ease: SETTLE, delay: (i) => 0.6 + i * 0.085 });
  run(tagline, { opacity: [0, 1], letterSpacing: ['0.6em', '0.24em'] }, { duration: 0.9, ease: SETTLE, delay: 1.35 });
  run(load, { opacity: [0, 1], y: [8, 0] }, { duration: 0.6, ease: SETTLE, delay: 0.3 });
  run(bar.firstChild, { scaleX: [0, 1] }, { duration: 2.0, ease: [0.4, 0, 0.2, 1], delay: 0.35 });
  run(0, 100, { duration: 2.0, ease: [0.4, 0, 0.2, 1], delay: 0.35, onUpdate: (v) => { pct.textContent = String(Math.round(v)).padStart(2, '0'); } });

  let done = false;
  async function leave(fast) {
    if (done) return;
    done = true;
    clearTimeout(timer);
    removeEventListener('keydown', skip, true);
    overlay.removeEventListener('pointerdown', skip);
    if (fast) running.forEach((c) => c.complete?.());
    // Hai pha (Trace gửi video 08/11/2026: lớp phủ tan ngay khi logo bay nên logo lớn lơ lửng trên app đang hiện,
    // nhìn như dư ảnh / chớp). Như animate-ui: (1) logo bay và đáp đúng chỗ logo ở sidebar trên nền vẫn che kín,
    // (2) rồi nền tan, app mờ → rõ; logo intro giữ nguyên chỗ suốt pha 2 và chỉ đổi sang logo thật khi nền đã tan hết
    // (logo thật ẩn tới lúc đó) → không có hai logo, không nháy.
    const target = sideLogos.find((el) => el.getClientRects().length && el.getBoundingClientRect().width);
    const dur = fast ? 0.45 : 0.8;
    overlay.classList.add('is-leaving');
    const fly = [animate([tagline, load], { opacity: 0, y: 10 }, { duration: 0.25 })];
    if (target) {
      const from = svg.getBoundingClientRect();
      const to = target.getBoundingClientRect();
      const collapsed = target.classList.contains('side__mark');
      // Thu gọn chỉ có dấu: dấu chiếm ~86% chiều cao logo, tâm dấu ở 13% bề ngang logo (theo viewBox gốc)
      const scale = collapsed ? to.height / (from.height * 0.86) : to.height / from.height;
      const fx = collapsed ? 0.132 : 0.5;
      const tx = to.left + to.width / 2 - (from.left + from.width / 2 + (fx - 0.5) * from.width * scale);
      const ty = to.top + to.height / 2 - (from.top + from.height / 2);
      if (collapsed) fly.push(animate(letters, { opacity: 0 }, { duration: dur * 0.4 }));
      fly.push(animate(svg, { x: tx, y: ty, scale }, { duration: dur, ease: GLIDE }));
    } else {
      fly.push(animate(svg, { opacity: 0 }, { duration: 0.3 }));
    }
    await Promise.all(fly.map((c) => c.finished ?? c));
    // Pha 2: nền tan + app rõ dần cùng nhịp; logo intro vẫn đứng đúng chỗ logo thật
    root.removeAttribute('data-intro');
    await animate(overlay, { backgroundColor: 'rgba(0,0,0,0)' }, { duration: fast ? 0.25 : 0.45, ease: EASE }).finished;
    sideLogos.forEach((el) => { el.style.visibility = ''; });
    overlay.remove();
    // Số liệu Thư viện chạy khi app đã hiện hẳn (trước đây chạy lúc còn mờ, cộng với logo bay nên trông như chớp)
    finishIntro();
  }
  const skip = () => leave(true);
  const timer = setTimeout(() => leave(false), HOLD_MS);
  addEventListener('keydown', skip, { capture: true, once: true });
  overlay.addEventListener('pointerdown', skip, { once: true });
}
