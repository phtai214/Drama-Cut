// Ăn mừng khi một hook vào cột Xong (F13 đợt 2): 4 pet 12 cung chạy ngang đáy vùng làm việc, con đầu dừng giữa
// đường nói một câu chúc mừng, kèm ít "pixel confetti" màu brand. Chỉ trang trí (aria-hidden, không chặn chuột);
// thông báo thật là toast (trình đọc màn hình đọc được). Giảm chuyển động / tắt pet thì chỉ còn toast.
import { h } from '../../lib/dom.js';
import { t } from '../../lib/i18n.js';
import { prefersReducedMotion } from '../../lib/motion.js';
import { toast } from '../../components/ui/toast.js';
import { PET_SIGNS, petSvg } from '../../components/shell/pet-sprites.js';

export const CHEER_COUNT = 8;
const RUN_MS = 2800;
const PETS = 4;
const PET_W = 56;

// Chọn n pet khác nhau, ngẫu nhiên (hàm thuần, rand truyền vào để test)
export function pickPets(rand, n = PETS) {
  const pool = [...PET_SIGNS];
  const out = [];
  while (out.length < n && pool.length) out.push(pool.splice(Math.floor(rand() * pool.length), 1)[0]);
  return out;
}

let running = false;

function parade(area, message) {
  const r = area.getBoundingClientRect();
  const stage = h('div.cheer', { 'aria-hidden': 'true', style: { left: `${r.left}px`, width: `${r.width}px`, top: `${r.bottom - 120}px` } });
  const signs = pickPets(Math.random);
  const mid = r.width / 2 - PET_W / 2;
  signs.forEach((sign, i) => {
    const pet = h('div.pet.cheer__pet', { dataset: { walk: '1' } });
    pet.innerHTML = petSvg(sign);
    stage.append(pet);
    const lead = i === 0;
    const from = -PET_W - i * 64;
    const to = r.width + 40 + (PETS - i) * 16;
    // Con đầu dừng giữa màn ~0,8s để nói; các con sau chạy liền
    const frames = lead
      ? [{ transform: `translateX(${from}px)` }, { transform: `translateX(${mid}px)`, offset: 0.38 }, { transform: `translateX(${mid}px) translateY(-6px)`, offset: 0.46 }, { transform: `translateX(${mid}px)`, offset: 0.62 }, { transform: `translateX(${to}px)` }]
      : [{ transform: `translateX(${from}px)` }, { transform: `translateX(${to}px)` }];
    pet.animate(frames, { duration: RUN_MS + i * 120, delay: i * 140, easing: 'linear', fill: 'both' });
  });
  const bubble = h('p.cheer__bubble', { style: { left: `${Math.max(8, mid - 40)}px` } }, message);
  stage.append(bubble);
  bubble.animate([{ opacity: 0, transform: 'translateY(6px) scale(.95)' }, { opacity: 1, transform: 'none', offset: 0.15 }, { opacity: 1, transform: 'none', offset: 0.85 }, { opacity: 0 }], { duration: RUN_MS * 0.32, delay: RUN_MS * 0.36, fill: 'both' });
  // Pixel confetti xanh / hồng bung lên từ chỗ con đầu dừng
  for (let i = 0; i < 14; i += 1) {
    const bit = h('i.cheer__bit', { dataset: { tone: i % 2 ? 'b' : 'a' }, style: { left: `${mid + PET_W / 2}px` } });
    stage.append(bit);
    const ang = (Math.PI * (i + 0.5)) / 14;
    const dist = 60 + (i % 4) * 18;
    bit.animate([{ transform: 'translate(0,0)', opacity: 0 }, { transform: 'translate(0,0)', opacity: 1, offset: 0.05 }, { transform: `translate(${Math.cos(ang) * dist}px, ${-Math.sin(ang) * dist}px) rotate(${i * 40}deg)`, opacity: 0 }], { duration: 900, delay: RUN_MS * 0.38, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'both' });
  }
  document.body.append(stage);
  running = true;
  setTimeout(() => { stage.remove(); running = false; }, RUN_MS + PETS * 140 + 400);
}

// output: tên creative của hook vừa xong; area: vùng làm việc để pet chạy dưới đáy
export function celebrate(output, { area, petsOn = true } = {}) {
  toast({ messageKey: 'hooklab.doneToast', messageVars: { name: output }, tone: 'ok', duration: 4000 });
  // Đang có đoàn pet chạy (chuyển nhiều thẻ liền tay): không chạy chồng, chỉ toast
  if (running || !petsOn || prefersReducedMotion() || !area?.isConnected) return false;
  parade(area, t(`hooklab.cheer.${1 + Math.floor(Math.random() * CHEER_COUNT)}`));
  return true;
}
