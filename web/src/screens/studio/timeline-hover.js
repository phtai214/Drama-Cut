// Thẻ nổi khi rê chuột trên timeline: ô contact sheet ở giây nguồn đó (1 fps), tập + TC nguồn, câu thoại.
import { h } from '../../lib/dom.js';
import { t as tr } from '../../lib/i18n.js';
import { cueAt, recTc, segmentAt, sheetCell, sourceTime, SHEET } from './studio-model.js';

const CARD_W = 72;
const SCALE = CARD_W / SHEET.w;
const media = (file) => `/api/media?path=${encodeURIComponent(file)}`;

export function hoverCard() {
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
      el.hidden = true;
    },
  };
}
