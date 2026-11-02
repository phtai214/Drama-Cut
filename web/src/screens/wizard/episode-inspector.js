// Inspector khi chọn một tập ở bảng ghép: ảnh, số đo, SRT, và giải thích từng cảnh báo bằng số thật.
import { h } from '../../lib/dom.js';
import { icon } from '../../lib/icons.js';
import { formatDuration, formatFps, cacheUrl } from '../../lib/format.js';
import { i18nText } from '../../components/ui/text.js';
import { item, itemGroup } from '../../components/ui/item.js';

const row = (labelKey, value) => h('div.insp-list__row', {}, [i18nText(labelKey, 'dt', { class: 'insp-list__key' }), h('dd.insp-list__value.mono', {}, value)]);

function warnVars(w, ep, series) {
  const srt = series.srtFiles.find((s) => s.file === ep.srt);
  return {
    label: ep.label ?? '?', file: ep.file, srt: ep.srt ?? '',
    fps: formatFps(ep.fps), seq: formatFps(series.seqFps),
    srtEnd: srt?.lastEnd != null ? formatDuration(srt.lastEnd) : '–', dur: formatDuration(ep.dur),
  };
}

export function episodeInspector(ep, series) {
  const url = cacheUrl(series.videoDir, ep.thumb);
  return h('div.ep-insp', {}, [
    url ? h('img.ep-insp__thumb', { src: url, alt: '' }) : h('div.ep-insp__thumb.is-empty', {}, icon('ImageOff', { size: 20 })),
    h('header.lib-insp__head', {}, [h('h3.lib-insp__title.mono', {}, ep.label ?? '?'), h('p.lib-insp__path.mono', {}, ep.file)]),
    h('dl.insp-list', {}, [
      row('wizard.col.duration', formatDuration(ep.dur)),
      row('wizard.col.fps', formatFps(ep.fps)),
      row('wizard.size', ep.w ? `${ep.w}×${ep.h}` : '–'),
      row('wizard.col.srt', ep.srt ?? '–'),
    ]),
    ep.warn.length || ep.branch
      ? itemGroup([
        ...ep.warn.map((w) => item({ media: icon('TriangleAlert'), tone: 'warn', title: i18nText(`series.warnDetail.${w}`, 'span', {}, warnVars(w, ep, series)) })),
        ep.branch ? item({ media: icon('GitBranch'), title: i18nText('series.branchDetail') }) : null,
      ].filter(Boolean))
      : i18nText('wizard.epOk', 'p', { class: 'lib-insp__muted' }),
  ]);
}
