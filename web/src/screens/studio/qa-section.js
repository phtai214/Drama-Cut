// QA điểm cắt trong Inspector (F09): mỗi event (đoạn đã gộp, đúng thứ vào XML) một hàng: frame IN | OUT−1 thật,
// TC record, nhãn lỗi (đen/trắng tại điểm cắt, đoạn < 1s, đứng hình đuôi). Event có lỗi xếp trước.
import { h } from '../../lib/dom.js';
import { icon } from '../../lib/icons.js';
import { skeleton } from '../../components/ui/skeleton.js';
import { i18nText } from '../../components/ui/text.js';
import { recTc } from './studio-model.js';

const frameSrc = (jobId, clip, f) => `/api/results/${encodeURIComponent(jobId)}/frame?clip=${encodeURIComponent(clip)}&f=${f}`;

// Badge QA cho piece: piece nằm trong event có lỗi → 'warn'
export function qaMarks(qa, tl, marks) {
  const out = new Map(marks);
  for (const p of qa?.points ?? []) {
    if (!p.issues.length) continue;
    tl.pieces?.forEach((pc, i) => {
      if (pc.recIn >= p.recIn - 1e-6 && pc.recIn < p.recOut && !out.has(i)) out.set(i, 'warn');
    });
  }
  return out;
}

export function qaSection(jobId, fps, qa, { onSeek } = {}) {
  const head = (n) => h('div.lib-insp__section-head', {}, [i18nText('studio.qa.title', 'h4'), n != null ? h('span.mono', {}, String(n)) : null]);
  if (!qa) return h('section.lib-insp__section', {}, [head(null), skeleton({ rows: 2 })]);
  if (qa.error) return h('section.lib-insp__section', {}, [head(null), i18nText('studio.qa.failed', 'p', { class: 'lib-insp__muted' })]);
  const bad = qa.points.filter((p) => p.issues.length);
  const rows = [...bad, ...qa.points.filter((p) => !p.issues.length)].map((p) => h('li', {}, h('button.qa-row', {
    type: 'button',
    'data-bad': p.issues.length ? 'true' : null,
    onclick: () => onSeek?.(p.recIn),
  }, [
    h('span.qa-row__n.mono', {}, String(p.index + 1)),
    h('span.qa-row__frames', {}, [
      h('img.qa-row__img', { src: frameSrc(jobId, p.clip, p.fIn), alt: '', loading: 'lazy', decoding: 'async', 'data-bad': p.issues.some((x) => x.endsWith('-in')) ? 'true' : null }),
      h('img.qa-row__img', { src: frameSrc(jobId, p.clip, p.fOut), alt: '', loading: 'lazy', decoding: 'async', 'data-bad': p.issues.some((x) => x.endsWith('-out') || x === 'freeze-tail') ? 'true' : null }),
    ]),
    h('span.qa-row__meta', {}, [
      h('span.mono', {}, `${p.label} · ${recTc(p.recIn, fps)}`),
      p.issues.length
        ? h('span.qa-row__issues', {}, p.issues.map((x) => h('span.qa-row__issue', {}, [icon('TriangleAlert'), i18nText(`studio.qa.issue.${x}`)])))
        : i18nText('studio.qa.ok', 'span', { class: 'qa-row__ok' }),
    ]),
  ])));
  return h('section.lib-insp__section', {}, [head(bad.length ? `${bad.length}/${qa.points.length}` : qa.points.length), h('ul.qa-list', {}, rows)]);
}
