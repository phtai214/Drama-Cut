// Tab "Sub" và "Đánh dấu" của panel Studio: danh sách bấm để tua, dòng đang phát sáng lên và tự cuộn tới.
import { h } from '../../lib/dom.js';
import { t } from '../../lib/i18n.js';
import { button } from '../../components/ui/button.js';
import { i18nText } from '../../components/ui/text.js';
import { recTc } from './studio-model.js';

// Câu dài hơn chừng này ký tự một dòng dễ bị wrap 3 dòng khi xuất: đánh dấu để soát
const LONG = 84;

export function subList({ tl, fps, seek }) {
  const rows = tl.cues.map((c, i) => h('li', {}, h('button.st-list-row', { type: 'button', dataset: { i: String(i) }, onclick: () => seek(c.s + 1e-3) }, [
    h('span.st-list-row__tc.mono', {}, recTc(c.s, fps)),
    h('span.st-list-row__text', {}, c.t.replace(/\n/g, ' ')),
    c.t.replace(/\n/g, ' ').length > LONG ? h('span.st-list-row__flag', { title: t('studio.subs.long') }, '•') : null,
  ])));
  const list = h('ol.st-list-rows', {}, rows);
  const el = h('div.st-subs', {}, [
    h('p.st-panel__muted.mono', {}, t('studio.subs.count', { n: tl.cues.length })),
    tl.cues.length ? list : i18nText('studio.subs.empty', 'p', { class: 'st-panel__muted' }),
  ]);
  let active = -1;
  return {
    el,
    setTime(sec) {
      const i = tl.cues.findIndex((c) => sec >= c.s && sec < c.e);
      if (i === active) return;
      rows[active]?.firstChild.removeAttribute('aria-current');
      active = i;
      const btn = rows[i]?.firstChild;
      if (!btn) return;
      btn.setAttribute('aria-current', 'true');
      // Chỉ cuộn trong danh sách, không kéo cả trang
      if (el.isConnected) {
        const box = list.parentElement.closest('.tabs__panel') ?? list;
        const top = btn.offsetTop - box.clientHeight / 2;
        box.scrollTo({ top, behavior: 'smooth' });
      }
    },
  };
}

export function markerList({ markers, fps, seek, onAdd, onRemove }) {
  const el = h('div.st-marks', {}, [
    h('div.st-marks__head', {}, [
      i18nText('studio.markers.hint', 'p', { class: 'st-panel__muted' }),
      button({ variant: 'secondary', size: 'sm', icon: 'BookmarkPlus', labelKey: 'studio.markers.add', onClick: onAdd }),
    ]),
    markers.length
      ? h('ol.st-list-rows', {}, markers.map((m, i) => h('li.st-mark', {}, [
        h('button.st-list-row', { type: 'button', onclick: () => seek(m.t) }, [
          h('span.st-list-row__tc.mono', {}, recTc(m.t, fps)),
          h('span.st-list-row__text', {}, m.label || t('studio.markers.untitled', { n: i + 1 })),
        ]),
        button({ variant: 'ghost', size: 'sm', iconOnly: true, icon: 'X', tooltipKey: 'studio.markers.remove', onClick: () => onRemove(m.id) }),
      ])))
      : i18nText('studio.markers.empty', 'p', { class: 'st-panel__muted' }),
  ]);
  return { el };
}
