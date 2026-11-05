// Thẻ nổi khi rê chuột trên timeline: ô contact sheet ở giây nguồn đó (1 fps), tập + TC nguồn, câu thoại.
// Rê yên ~250ms thì thay ô sheet bằng frame thật (route /frame, có cache) cho đúng từng frame (nợ F08).
import { h } from '../../lib/dom.js';
import { t as tr } from '../../lib/i18n.js';
import { cueAt, recTc, segmentAt, sheetCell, sourceTime, SHEET } from './studio-model.js';

const CARD_W = 72;
const SCALE = CARD_W / SHEET.w;
const media = (file) => `/api/media?path=${encodeURIComponent(file)}`;
const SETTLE_MS = 250;

// frameUrl(clip, f): ảnh 270px đúng frame f của clip; không truyền thì chỉ dùng contact sheet
export function hoverCard({ frameUrl = null } = {}) {
  let timer = 0;
  let want = null;
  function exact(clip, f) {
    clearTimeout(timer);
    want = `${clip}|${f}`;
    if (!frameUrl) return;
    const key = want;
    timer = setTimeout(() => {
      const url = frameUrl(clip, f);
      const pic = new Image();
      pic.onload = () => {
        if (want !== key) return;
        img.style.backgroundImage = `url("${url}")`;
        img.style.backgroundSize = 'cover';
        img.style.backgroundPosition = 'center';
      };
      pic.src = url;
    }, SETTLE_MS);
  }
  const img = h('div.tl-hover__img');
  const meta = h('div.tl-hover__meta.mono');
  const text = h('p.tl-hover__text');
  const el = h('div.tl-hover', { hidden: true, 'aria-hidden': 'true' }, [img, h('div.tl-hover__body', {}, [meta, text])]);

  return {
    el,
    show({ tl, t, fps, episodes, x, width }) {
      const seg = segmentAt(tl, t);
      const cue = cueAt(tl, t);
      const src = seg ? sourceTime(seg, t, fps) : null;
      const cell = seg ? sheetCell(episodes[seg.label]?.sheets, src) : null;
      img.hidden = !cell;
      if (seg && src != null) exact(seg.clip, Math.round(src * seg.cfps));
      else want = null;
      if (cell) {
        img.style.backgroundImage = `url("${media(cell.file)}")`;
        img.style.backgroundSize = `${SHEET.w * SHEET.cols * SCALE}px ${SHEET.h * SHEET.rows * SCALE}px`;
        img.style.backgroundPosition = `${-cell.col * SHEET.w * SCALE}px ${-cell.row * SHEET.h * SCALE}px`;
      }
      meta.textContent = seg ? `${recTc(t, fps)} · ${seg.label} @${src.toFixed(2)}s` : `${recTc(t, fps)} · ${tr('studio.aiHook', { n: Math.round(tl.leadIn) })}`;
      text.textContent = cue ? cue.t.replace(/\n/g, ' ') : '';
      text.hidden = !cue;
      text.classList.toggle('is-clipped', Boolean(cue?.clipped));
      el.hidden = false;
      // Lật sang trái khi sát mép phải
      const w = el.offsetWidth || 240;
      const left = x + 16 + w > width ? x - 16 - w : x + 16;
      el.style.transform = `translateX(${Math.max(0, left)}px)`;
    },
    hide() {
      clearTimeout(timer);
      want = null;
      el.hidden = true;
    },
  };
}
