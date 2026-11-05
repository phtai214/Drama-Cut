// Bước 2 · Chọn tập: dải thumbnail mọi tập dùng được, dưới là hai làn RangeDual "Body" và "Hook trả phí".
// Tập ngoài cả hai khoảng mờ đi. Số tập + thời lượng thô từng khoảng, cảnh báo khi hai khoảng chồng nhau.
import { h } from '../../lib/dom.js';
import { icon } from '../../lib/icons.js';
import { cacheUrl, formatDuration } from '../../lib/format.js';
import { button } from '../../components/ui/button.js';
import { alert } from '../../components/ui/alert.js';
import { rangeDual } from '../../components/ui/range-dual.js';
import { i18nText } from '../../components/ui/text.js';
import { usableEpisodes } from '../../../../server/src/services/jobs/episodes.js';
import { overlap, rangeStats } from './wizard-model.js';

const toIdx = (eps, range) => (range ? range.map((l) => eps.findIndex((e) => e.label === l)) : null);
const toRange = (eps, idx) => (idx ? [eps[idx[0]].label, eps[idx[1]].label] : null);

function stat(series, range) {
  const { n, dur } = rangeStats(series, range);
  return range
    ? h('span.ep-lane__stat', {}, [h('b.mono', {}, `${range[0]}–${range[1]}`), ' · ', i18nText('wizard.review.eps', 'span', {}, { n }), ' · ', h('span.mono', {}, formatDuration(dur))])
    : i18nText('wizard.ep.none', 'span', { class: 'ep-lane__stat is-empty' });
}

// update(patch) ghi vào nháp; hook trả phí có nút Bỏ chọn (mặc định trống)
// onInspect(ep | null): rê chuột lên một tập ở dải → Inspector hiện tập đó; rời dải → về tóm tắt
export function stepEpisodes(series, draft, update, { onInspect = () => {} } = {}) {
  const eps = usableEpisodes(series);
  const strip = h('ol.ep-strip', { onmouseleave: () => onInspect(null) }, eps.map((ep) => h('li.ep-strip__cell', { dataset: { label: ep.label }, onmouseenter: () => onInspect(ep) }, [
    ep.thumb ? h('img.ep-strip__thumb', { src: cacheUrl(series.videoDir, ep.thumb), alt: '' }) : h('span.ep-strip__thumb.is-empty', {}, icon('ImageOff')),
    h('span.ep-strip__label.mono', {}, ep.label),
  ])));
  // Biến CSS phải gán bằng setProperty (Object.assign lên style bỏ qua tên có "--")
  strip.style.setProperty('--n', eps.length);
  const notes = h('div.ep-notes');
  const stats = { body: h('span'), hook: h('span') };

  function paint() {
    const body = new Set(rangeStats(series, draft.bodyRange).eps.map((e) => e.label));
    const hook = new Set(rangeStats(series, draft.hookRange).eps.map((e) => e.label));
    for (const cell of strip.children) {
      const l = cell.dataset.label;
      cell.classList.toggle('is-body', body.has(l));
      cell.classList.toggle('is-hook', hook.has(l));
    }
    stats.body.replaceChildren(stat(series, draft.bodyRange));
    stats.hook.replaceChildren(stat(series, draft.hookRange));
    clear.hidden = !draft.hookRange;
    notes.replaceChildren(...[
      overlap(series, draft) ? alert({ tone: 'warn', titleKey: 'wizard.ep.overlap' }) : null,
      !draft.hookRange && draft.ratio.B > 0 ? alert({ tone: 'info', titleKey: 'wizard.ep.hookNeeded', titleVars: { n: draft.ratio.B } }) : null,
    ].filter(Boolean));
  }

  const lane = (key, tone, range) => rangeDual({
    count: eps.length, value: toIdx(eps, range), labelKey: `wizard.ep.${key}`, tone, allowEmpty: key === 'hook',
    format: (i) => eps[i].label,
    onInput: (idx) => {
      draft[`${key}Range`] = toRange(eps, idx);
      paint();
    },
    onChange: (idx) => update({ [`${key}Range`]: toRange(eps, idx) }),
  });
  const bodyLane = lane('body', 'accent', draft.bodyRange);
  const hookLane = lane('hook', 'hook', draft.hookRange);
  const clear = button({
    labelKey: 'wizard.ep.clear', size: 'sm', variant: 'ghost', icon: 'X',
    onClick: () => {
      hookLane.setValue(null);
      update({ hookRange: null });
      paint();
    },
  });

  const laneRow = (key, el, extra) => h('div.ep-lane', {}, [
    h('div.ep-lane__head', {}, [h(`span.ep-lane__swatch.is-${key}`), i18nText(`wizard.ep.${key}`, 'span', { class: 'ep-lane__name' }), stats[key], extra]),
    el,
  ]);

  paint();
  return h('div.step-episodes', {}, [
    i18nText('wizard.ep.intro', 'p', { class: 'wiz-intro' }),
    h('div.ep-board', {}, [strip, laneRow('body', bodyLane), laneRow('hook', hookLane, clear)]),
    i18nText('wizard.ep.keys', 'p', { class: 'wiz-hint' }),
    notes,
  ]);
}
