// Panel xem trước phim ở trang chọn phim (F13 đợt 2): poster mờ làm nền đầu panel, thước tập, cần chú ý,
// gợi ý batch này (số video theo chỉ tiêu còn thiếu, luật body, A:B:C, khoảng body), batch gần nhất.
// Nút chính "Bắt đầu BatchNN", nút phụ "Dùng lại cài đặt BatchMM" (nháp từ job trước).
import { h } from '../../lib/dom.js';
import { icon } from '../../lib/icons.js';
import { t } from '../../lib/i18n.js';
import { cacheUrl, formatDuration } from '../../lib/format.js';
import { enter } from '../../lib/motion.js';
import { button } from '../../components/ui/button.js';
import { episodeRuler } from '../../components/ui/episode-ruler.js';
import { skeleton } from '../../components/ui/skeleton.js';
import { i18nText } from '../../components/ui/text.js';
import { attentionItems } from '../library/attention.js';
import { suggestBatch } from './picker-model.js';

const mmss = (sec) => formatDuration(sec).replace(/\.\d+$/, '');
const stat = (labelKey, value) => h('div.pick-pv__stat', {}, [i18nText(labelKey, 'dt'), h('dd.mono', {}, value)]);

function suggestion(row, detail) {
  const s = suggestBatch(row, detail ?? row);
  return h('section.pick-pv__section', {}, [
    h('header.pick-pv__head', {}, [i18nText('wizard.pick.suggest', 'h3'), row.left > 0 ? i18nText('wizard.pick.suggestLeft', 'span', { class: 'pick-pv__hint' }, { n: row.left }) : null]),
    h('dl.pick-pv__grid', {}, [
      stat('wizard.pick.videos', String(s.count)),
      stat('wizard.pick.ratio', `${s.ratio.A}:${s.ratio.B}:${s.ratio.C}`),
      stat('wizard.pick.bodyRange', s.bodyRange ? `${s.bodyRange[0]}–${s.bodyRange[1]}` : '–'),
    ]),
    h('ul.pick-pv__bodies', {}, s.bodies.map((b) => h('li', {}, [
      h('span.st-tag.mono', {}, b.name),
      h('span.mono', {}, `${mmss(b.min)}–${mmss(b.max)}`),
      i18nText('wizard.pick.bodyOutputs', 'span', { class: 'pick-pv__hint' }, { n: b.outputs }),
    ]))),
  ]);
}

export function pickerPreview({ onStart, onReuse }) {
  const el = h('aside.pick-pv', { 'aria-live': 'polite' });
  return {
    el,
    show(row, detail) {
      if (!row) return el.replaceChildren();
      const poster = row.poster ? cacheUrl(row.videoDir, row.poster) : null;
      const att = detail ? attentionItems(detail) : [];
      const reuse = row.lastJob && row.lastJob.batch;
      el.replaceChildren(h('div.pick-pv__inner', {}, [
        h('div.pick-pv__hero', { style: poster ? { '--pick-bg': `url("${poster}")` } : {} }, [
          // Poster phim đang chọn có viền chạy (F15): điểm nhấn duy nhất của trang chọn phim
          poster ? h('span.pick-pv__frame', { dataset: { trail: 'on' } }, h('img.pick-pv__poster', { src: poster, alt: '' })) : h('span.pick-pv__poster.is-empty', {}, icon('Clapperboard', { size: 20 })),
          h('div.pick-pv__id', {}, [
            h('span.pick-pv__code.mono', {}, row.code),
            h('h2.pick-pv__title', {}, row.title),
            h('span.pick-pv__hint', {}, [i18nText(`series.kind.${row.kind}`), ' · ', i18nText('library.episodeCount', 'span', {}, { n: row.episodes }), ' · ', h('span.mono', {}, mmss(row.totalDur))]),
          ]),
        ]),
        detail
          ? h('section.pick-pv__section', {}, [
            h('header.pick-pv__head', {}, i18nText('library.insp.durations', 'h3')),
            episodeRuler({ episodes: detail.episodes, thumbUrl: (ep) => cacheUrl(detail.videoDir, ep.thumb) }),
          ])
          : skeleton({ rows: 1 }),
        suggestion(row, detail),
        att.length
          ? h('section.pick-pv__section', {}, [
            h('header.pick-pv__head', {}, [i18nText('library.insp.attention', 'h3'), h('span.pick-pv__hint.mono', {}, String(att.length))]),
            h('ul.pick-pv__att', {}, att.slice(0, 3).map((a) => h('li', {}, [icon('TriangleAlert'), i18nText(a.key, 'span', {}, a.vars)]))),
          ])
          : null,
        h('footer.pick-pv__foot', {}, [
          button({ variant: 'primary', icon: 'CirclePlus', label: t('wizard.pick.start', { batch: row.nextBatchName }), class: 'pick-pv__start', onClick: () => onStart(row) }),
          reuse ? button({ variant: 'secondary', icon: 'RotateCcw', label: t('wizard.pick.reuse', { batch: row.lastJob.batch }), onClick: (e) => onReuse(row, e.currentTarget) }) : null,
        ]),
      ]));
      enter(el.firstChild);
    },
  };
}
