// Làn pet trên mục Chỉ tiêu: pet 12 cung lần lượt chạy qua, giữa đường dừng nói một câu slogan.
// Chỉ trang trí (aria-hidden). Tắt theo pref sidebarPet, giảm chuyển động, sidebar thu gọn; cửa sổ idle thì dừng hình.
import { h } from '../../lib/dom.js';
import { t } from '../../lib/i18n.js';
import { prefersReducedMotion } from '../../lib/motion.js';
import { PET_SIGNS, petSvg } from './pet-sprites.js';
import { nextPet, petActive, pickSlogan, walkPlan } from './pet-model.js';

const PET_W = 48;
const BUBBLE_MAX = 184;

export function createPetLane(prefs) {
  const pet = h('div.pet');
  const bubble = h('p.pet__bubble');
  const el = h('div.side__pet', { 'aria-hidden': 'true' }, [bubble, pet]);
  let index = Math.floor(Math.random() * PET_SIGNS.length);
  let slogan = -1;
  let run = 0; // tăng mỗi lần dừng: vòng lặp cũ tự thoát
  let running = false;

  const anims = () => el.getAnimations({ subtree: true });
  const wait = async (anim, id) => {
    try { await anim.finished; } catch { /* bị hủy khi tắt */ }
    return id === run;
  };

  async function loop(id) {
    while (id === run) {
      const width = el.clientWidth;
      if (!width) return;
      const sign = PET_SIGNS[index];
      pet.innerHTML = petSvg(sign);
      pet.dataset.sign = sign;
      const plan = walkPlan(width, PET_W, Math.random);
      const move = (from, to, duration) => pet.animate([{ transform: `translateX(${from}px)` }, { transform: `translateX(${to}px)` }], { duration, fill: 'forwards' });

      pet.dataset.walk = '1';
      if (!(await wait(move(plan.from, plan.stop, plan.inMs), id))) return;
      pet.dataset.walk = '0';
      slogan = pickSlogan(Math.random, slogan);
      bubble.textContent = t(`pet.slogan.${slogan + 1}`);
      bubble.style.left = `${Math.max(0, Math.min(width - BUBBLE_MAX, plan.stop + PET_W / 2 - 24))}px`;
      const talk = bubble.animate([
        { opacity: 0, transform: 'translateY(4px) scale(.96)' },
        { opacity: 1, transform: 'none', offset: 0.08 },
        { opacity: 1, transform: 'none', offset: 0.92 },
        { opacity: 0, transform: 'translateY(-2px)' },
      ], { duration: plan.pauseMs, fill: 'forwards' });
      if (!(await wait(talk, id))) return;
      pet.dataset.walk = '1';
      if (!(await wait(move(plan.stop, plan.to, plan.outMs), id))) return;
      index = nextPet(index, PET_SIGNS.length);
    }
  }

  function stop() {
    run += 1;
    running = false;
    anims().forEach((a) => a.cancel());
  }

  function sync() {
    const p = prefs.get();
    const visible = Boolean(p.sidebarPet && !p.sidebarCollapsed && !prefersReducedMotion());
    el.hidden = !visible;
    const idle = Boolean(document.documentElement.dataset.idle);
    if (!petActive({ enabled: p.sidebarPet, reducedMotion: prefersReducedMotion(), idle: false, collapsed: p.sidebarCollapsed })) return stop();
    // Cửa sổ không được chọn: dừng hình tại chỗ, quay lại thì chạy tiếp
    if (idle) return anims().forEach((a) => a.pause());
    if (running) return anims().forEach((a) => a.play());
    running = true;
    // Đợi sidebar dựng xong (bề rộng làn > 0) rồi mới chạy
    requestAnimationFrame(() => loop(run));
  }

  // Rê vào pet: đứng lại nhún một cái; rời ra chạy tiếp
  pet.addEventListener('pointerenter', () => { anims().forEach((a) => a.pause()); pet.dataset.hop = '1'; });
  pet.addEventListener('pointerleave', () => { delete pet.dataset.hop; if (!document.documentElement.dataset.idle) anims().forEach((a) => a.play()); });

  prefs.subscribe((next, prev) => {
    if (next.sidebarPet !== prev.sidebarPet || next.sidebarCollapsed !== prev.sidebarCollapsed || next.reduceMotion !== prev.reduceMotion) queueMicrotask(sync);
  });
  new MutationObserver(sync).observe(document.documentElement, { attributes: true, attributeFilter: ['data-idle', 'data-motion'] });
  queueMicrotask(sync);
  return { el };
}
