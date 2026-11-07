// Nền sao lấp lánh (F15, Trace 07/11/2026, ý tưởng "Sparkles background" của shadcn.io, viết lại bằng canvas):
// hai lớp điểm sáng (bụi xa mảnh + chấm gần có quầng) lấp lánh lệch nhịp, trôi lên rất chậm; vài tia sáng 4 cánh bật ra,
// xoay rồi tắt. Tương tác: điểm gần con trỏ sáng lên và dạt nhẹ ra rồi về chỗ; bấm vào khoảng trống bung vài tia.
// Màu theo token (--spark-*): xanh băng ở nền tối, xanh brand đậm hơn ở nền sáng. Tắt ở chế độ Đặc, khi tắt trong
// Cài đặt (pref `sparkles`); giảm chuyển động chỉ vẽ một khung tĩnh; cửa sổ ẩn / không được chọn thì dừng vẽ.
import { h } from '../../lib/dom.js';
import { prefersReducedMotion } from '../../lib/motion.js';

const MAX_DPR = 1.5;
const REACH = 150; // bán kính ảnh hưởng của con trỏ (px)
const PUSH = 16; // độ dạt tối đa (px)
const INTERACTIVE = 'a,button,input,textarea,select,label,[role],[contenteditable],tr,canvas,.dash-kpi,.ctp';

const rand = (a, b) => a + Math.random() * (b - a);

// Token màu → "r, g, b" (canvas không hiểu mọi cú pháp màu CSS, vd. color-mix)
function rgbOf(color) {
  const probe = document.createElement('i');
  probe.style.color = color;
  document.body.append(probe);
  const m = getComputedStyle(probe).color.match(/[\d.]+/g) ?? ['255', '255', '255'];
  probe.remove();
  return m.slice(0, 3).join(', ');
}

function palette() {
  const cs = getComputedStyle(document.documentElement);
  const v = (n) => rgbOf(cs.getPropertyValue(n).trim());
  const rgb = { dust: v('--spark-dust'), glow: v('--spark-glow'), pink: v('--spark-pink'), glint: v('--spark-glint') };
  return { ...Object.fromEntries(Object.entries(rgb).map(([k, c]) => [k, `rgb(${c})`])), rgb, alpha: Number(cs.getPropertyValue('--spark-alpha')) || 0.7 };
}

// Chấm gần: quầng tròn vẽ sẵn một lần (drawImage rẻ hơn tạo gradient mỗi khung hình)
function haloSprite(rgb) {
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  grad.addColorStop(0, `rgba(${rgb}, 1)`);
  grad.addColorStop(0.18, `rgba(${rgb}, 0.95)`);
  grad.addColorStop(0.45, `rgba(${rgb}, 0.3)`);
  grad.addColorStop(1, `rgba(${rgb}, 0)`);
  g.fillStyle = grad;
  g.fillRect(0, 0, 32, 32);
  return c;
}

function star(g, x, y, size, rot, color, alpha) {
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  g.globalAlpha = alpha;
  g.fillStyle = color;
  g.beginPath();
  // 4 cánh nhọn quanh lõi sáng
  for (let i = 0; i < 8; i++) {
    const r = i % 2 ? size * 0.16 : size;
    const a = (i * Math.PI) / 4;
    g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  g.closePath();
  g.fill();
  g.globalAlpha = alpha * 0.6;
  g.beginPath();
  g.arc(0, 0, size * 0.22, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

export function createSparkles(prefs) {
  const canvas = h('canvas.sparkles', { 'aria-hidden': 'true' });
  const g = canvas.getContext('2d');
  const root = document.documentElement;
  let w = 0;
  let hgt = 0;
  let dpr = 1;
  let pal = null;
  let sprites = null;
  let dust = [];
  let near = [];
  let glints = [];
  let pointer = { x: -9999, y: -9999 };
  let frame = 0;
  let last = 0;
  let nextGlint = 0;

  const enabled = () => prefs.get().sparkles !== false && root.dataset.display !== 'solid';
  const still = () => prefersReducedMotion();

  function seed() {
    const area = w * hgt;
    const mk = (n, rMin, rMax, pinkShare) => Array.from({ length: n }, () => ({
      x: Math.random() * w, y: Math.random() * hgt, r: rand(rMin, rMax),
      phase: Math.random() * Math.PI * 2, speed: rand(0.6, 1.8), drift: rand(4, 12),
      pink: Math.random() < pinkShare, ox: 0, oy: 0,
    }));
    dust = mk(Math.min(260, Math.round(area / 6000)), 0.7, 1.6, 0.04);
    near = mk(Math.min(56, Math.round(area / 30000)), 1.3, 2.6, 0.12);
  }

  function resize() {
    dpr = Math.min(MAX_DPR, devicePixelRatio || 1);
    w = innerWidth;
    hgt = innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(hgt * dpr);
    seed();
    paint(performance.now());
  }

  function repaint() {
    pal = palette();
    sprites = { glow: haloSprite(pal.rgb.glow), pink: haloSprite(pal.rgb.pink) };
    paint(performance.now());
  }

  function spawnGlint(x = rand(0, w), y = rand(0, hgt), size = rand(6, 12)) {
    glints.push({ x, y, size, born: performance.now(), life: rand(1100, 1700), rot: Math.random() * Math.PI });
  }

  // Con trỏ: điểm trong REACH sáng hơn và bị đẩy ra; ngoài REACH trôi về chỗ (lò xo)
  function influence(p, px, py) {
    const dx = px - pointer.x;
    const dy = py - pointer.y;
    const d = Math.hypot(dx, dy);
    const k = d < REACH ? 1 - d / REACH : 0;
    const tx = k ? (dx / (d || 1)) * PUSH * k : 0;
    const ty = k ? (dy / (d || 1)) * PUSH * k : 0;
    p.ox += (tx - p.ox) * 0.08;
    p.oy += (ty - p.oy) * 0.08;
    return k;
  }

  function paint(now) {
    if (!pal) return;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, hgt);
    if (!enabled()) return;
    const t = now / 1000;
    const calm = still();
    for (const p of dust) {
      const y = calm ? p.y : (p.y - t * p.drift + hgt * 10) % hgt;
      const k = calm ? 0 : influence(p, p.x, y);
      const tw = calm ? 0.6 : 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * p.speed + p.phase));
      g.globalAlpha = Math.min(1, pal.alpha * tw * (1 + k * 1.6));
      g.fillStyle = p.pink ? pal.pink : pal.dust;
      g.fillRect(p.x + p.ox, y + p.oy, p.r, p.r);
    }
    for (const p of near) {
      const y = calm ? p.y : (p.y - t * p.drift * 1.6 + hgt * 10) % hgt;
      const k = calm ? 0 : influence(p, p.x, y);
      const tw = calm ? 0.7 : 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(t * p.speed * 0.8 + p.phase)) ** 2;
      const s = p.r * 7 * (1 + k * 0.6);
      g.globalAlpha = Math.min(1, pal.alpha * tw * (1 + k * 1.2));
      g.drawImage(p.pink ? sprites.pink : sprites.glow, p.x + p.ox - s / 2, y + p.oy - s / 2, s, s);
    }
    glints = glints.filter((s) => now - s.born < s.life);
    for (const s of glints) {
      const life = (now - s.born) / s.life;
      const pop = Math.sin(life * Math.PI); // 0 → 1 → 0
      star(g, s.x, s.y, s.size * (0.4 + pop), s.rot + life * 1.6, pal.glint, pal.alpha * pop);
    }
    g.globalAlpha = 1;
  }

  function loop(now) {
    frame = 0;
    if (document.hidden || root.dataset.idle || !enabled() || still()) return;
    if (now > nextGlint) {
      if (glints.length < 4) spawnGlint();
      nextGlint = now + rand(700, 1800);
    }
    // ~45 khung hình/giây là đủ mượt cho nền, đỡ tốn pin
    if (now - last > 21) {
      last = now;
      paint(now);
    }
    frame = requestAnimationFrame(loop);
  }

  function start() {
    root.toggleAttribute('data-sparkles', enabled());
    if (!enabled() || still()) return paint(performance.now());
    if (!frame) frame = requestAnimationFrame(loop);
  }

  addEventListener('resize', resize);
  addEventListener('pointermove', (e) => { pointer = { x: e.clientX, y: e.clientY }; }, { passive: true });
  document.addEventListener('pointerleave', () => { pointer = { x: -9999, y: -9999 }; });
  // Bấm vào khoảng trống (không phải nút, ô nhập, hàng bảng…): bung vài tia quanh con trỏ
  addEventListener('pointerdown', (e) => {
    if (!enabled() || still() || (e.target instanceof Element && e.target.closest(INTERACTIVE))) return;
    for (let i = 0; i < 3; i++) spawnGlint(e.clientX + rand(-28, 28), e.clientY + rand(-28, 28), rand(7, 13));
  });
  document.addEventListener('visibilitychange', start);
  new MutationObserver(() => { repaint(); start(); }).observe(root, { attributes: true, attributeFilter: ['data-theme', 'data-display', 'data-idle', 'data-motion'] });
  prefs.subscribe((n, p) => n.sparkles !== p.sparkles && start());

  requestAnimationFrame(() => {
    resize();
    repaint();
    start();
  });
  return { el: canvas };
}
