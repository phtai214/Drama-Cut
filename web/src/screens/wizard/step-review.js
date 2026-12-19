// Bước 4 · Xem lại: tóm tắt yêu cầu, số tập đọc SRT / xem ảnh, ước tính thời gian + quota (POST /api/jobs/preview,
// không ghi gì), cảnh báo, dòng "Xuất vào … [Đổi]" đổi riêng cho batch này. Nút chính ở chân trang (index.js).
import { h } from '../../lib/dom.js';
import { t } from '../../lib/i18n.js';
import { api } from '../../lib/api.js';
import { icon } from '../../lib/icons.js';
import { shortPath } from '../../lib/format.js';
import { button } from '../../components/ui/button.js';
import { badge } from '../../components/ui/badge.js';
import { item, itemGroup } from '../../components/ui/item.js';
import { skeleton } from '../../components/ui/skeleton.js';
import { claudeMark } from '../../components/ui/claude-mark.js';
import { passesFor } from '../../../../server/src/services/jobs/claude-tasks.js';
import { i18nText } from '../../components/ui/text.js';
import { failToast } from '../library/series-actions.js';
import { typeSwatch } from './body-table.js';
import { analysisScope } from './analysis-scope.js';
import { DEFAULT_SUBS_CLAUDE, LANGS } from '../../../../server/src/services/subs/langs.js';
import { clock, isBurned, outFormats, rangeStats, reviewWarnings, subTargets, toRequest, TYPES } from './wizard-model.js';

const QUOTA_TONE = { low: 'done', mid: 'queued', high: 'warning' };
const minutes = (sec) => Math.max(1, Math.round(sec / 60));

// F15: mỗi lượt Claude một chip "logo · việc · model · effort"
const claudeSummary = (draft) => h('span.review-claude', {}, passesFor(draft, draft.claude).map((p) => h('span.ctp-pass', {}, [
  claudeMark({ size: 'xs' }),
  ...p.tasks.flatMap((tk, i) => [i ? h('span', {}, ' + ') : null, i18nText(`claude.taskShort.${tk}`, 'span')]).filter(Boolean),
  h('span.ctp-pass__cfg', {}, [i18nText(`claude.model.${p.model}`, 'span'), h('span', {}, ' · '), i18nText(`claude.effort.${p.effort}`, 'span')]),
])));
// F18: chip lượt Dịch sub, cùng kiểu chip lượt Claude
const subsChip = (c) => h('span.ctp-pass', {}, [
  claudeMark({ size: 'xs' }), i18nText('claude.taskShort.subs', 'span'),
  h('span.ctp-pass__cfg', {}, [i18nText(`claude.model.${c.model}`, 'span'), h('span', {}, ' · '), i18nText(`claude.effort.${c.effort}`, 'span')]),
]);
const row = (labelKey, value) => h('div.review-row', {}, [i18nText(labelKey, 'dt'), h('dd', {}, value)]);

function summary(series, draft) {
  const hooks = draft.mode === 'hooks';
  const range = (r) => {
    if (!r) return i18nText('wizard.ep.none', 'span', { class: 'is-muted' });
    const { n } = rangeStats(series, r);
    return h('span', {}, [h('span.mono', {}, `${r[0]}–${r[1]}`), ' · ', i18nText('wizard.review.eps', 'span', {}, { n })]);
  };
  return h('dl.review-list', {}, [
    row('wizard.req.mode', i18nText(hooks ? 'wizard.req.modeHooks' : 'wizard.req.modeFull')),
    row('wizard.ep.body', range(draft.bodyRange)),
    row('wizard.ep.hook', range(draft.hookRange)),
    row(hooks ? 'wizard.req.hookCount' : 'wizard.req.count', h('span.review-types', {}, [h('b.mono', {}, String(draft.count)), ...TYPES.filter((ty) => !hooks || ty !== 'C').map((ty) => typeSwatch(ty, draft.ratio[ty]))])),
    hooks ? null : row('wizard.req.bodies', h('span.review-bodies', {}, draft.bodies.map((b) => h('span', {}, [
      h('b.mono', {}, b.name), ' ', b.range ? h('span.mono', {}, `${b.range[0]}–${b.range[1]} · `) : null, h('span.mono', {}, `${clock(b.min)}–${clock(b.max)}`), ' · ', i18nText('wizard.review.videos', 'span', {}, { n: b.outputs }),
    ])))),
    !hooks && draft.ratio.C > 0 ? row('wizard.req.aiHookLen', h('span.mono', {}, t('wizard.req.seconds', { n: draft.aiHookLen }))) : null,
    hooks ? null : row('wizard.req.timer', i18nText(draft.timer ? 'wizard.review.on' : 'wizard.review.off')),
    draft.claude ? row('wizard.req.claude', claudeSummary(draft)) : null,
    isBurned(series)
      ? row('wizard.req.sub', i18nText('wizard.subSource.burned'))
      : row('wizard.req.sub', i18nText(draft.sub.singleLine ? 'wizard.review.subOne' : 'wizard.review.subTwo', 'span', {}, { n: draft.sub.maxChars })),
    isBurned(series) ? null : row('wizard.review.subLangs', subTargets(series, draft).length
      ? h('span.review-types', {}, [h('b.mono', {}, subTargets(series, draft).map((l) => LANGS[l].suffix).join(' · ')), subsChip(draft.subsClaude ?? DEFAULT_SUBS_CLAUDE)])
      : i18nText('wizard.review.none')),
  ]);
}

// update(patch): đổi outRoot; ctx.series.pickFolder mở hộp thoại macOS
export function stepReview(series, draft, update, { pickFolder }) {
  const estimateBox = h('div.review-estimate', {}, skeleton({ rows: 2 }));
  const out = h('div.review-out');
  const warns = h('div.review-warns');
  const scope = h('div.review-scope', {}, skeleton({ rows: 1 }));

  function renderOut(job) {
    const change = button({
      labelKey: 'wizard.review.change', size: 'sm', icon: 'FolderOpen',
      onClick: async () => {
        const dir = await pickFolder('wizard.review.pickOut').catch(failToast);
        if (!dir) return;
        update({ outRoot: dir });
        load();
      },
    });
    const reset = draft.outRoot ? button({ labelKey: 'wizard.review.useDefault', size: 'sm', variant: 'ghost', onClick: () => { update({ outRoot: null }); load(); } }) : null;
    out.replaceChildren(
      i18nText('wizard.review.outTo', 'span', { class: 'review-out__label' }),
      h('span.review-out__path.mono', { title: job.outDir }, shortPath(job.outDir)),
      h('span.review-out__fmt.mono', {}, outFormats(series, draft).map((f) => f.toUpperCase()).join(' + ')),
      h('div.review-out__actions', {}, [change, reset]),
    );
  }

  function renderEstimate(est) {
    estimateBox.replaceChildren(h('dl.review-list', {}, [
      row(isBurned(series) ? 'wizard.review.readOcr' : 'wizard.review.read', h('span.mono', {}, t('wizard.review.eps', { n: est.readCount }))),
      row('wizard.review.view', h('span.mono', {}, t('wizard.review.eps', { n: est.viewCount }))),
      row('wizard.review.time', h('span.review-time', {}, [
        h('b.mono', {}, t('wizard.review.minutes', { n: minutes(est.totalSec) })),
        isBurned(series)
          ? i18nText('wizard.review.timePartsOcr', 'span', { class: 'is-muted' }, { analyze: minutes(est.parts.analyze), ocr: est.parts.ocr ? minutes(est.parts.ocr) : 0, claude: minutes(est.parts.claude) })
          : i18nText('wizard.review.timeParts', 'span', { class: 'is-muted' }, { analyze: minutes(est.parts.analyze), whisper: est.parts.whisper ? minutes(est.parts.whisper) : 0, claude: minutes(est.parts.claude) }),
      ])),
      row('wizard.review.quota', badge({ tone: QUOTA_TONE[est.quota], labelKey: `wizard.review.quota_${est.quota}` })),
    ]));
  }

  function renderWarnings(job) {
    const list = reviewWarnings(series, draft, { viewLabels: job.episodesToView, outDir: job.outDir });
    warns.replaceChildren(list.length
      ? itemGroup(list.map((w) => item({ media: icon('TriangleAlert'), tone: 'warn', title: i18nText(w.key, 'span', {}, w.vars) })))
      : item({ media: icon('CircleCheck'), title: i18nText('wizard.review.noWarnings') }));
  }

  async function load() {
    try {
      const res = await api('/jobs/preview', { method: 'POST', body: toRequest(draft, series.id) });
      renderOut(res.job);
      renderEstimate({ ...res.estimate, readCount: res.job.episodesToRead.length });
      renderWarnings(res.job);
      scope.replaceChildren(analysisScope(series, draft, res.job));
    } catch (err) {
      estimateBox.replaceChildren();
      scope.replaceChildren();
      failToast(err);
    }
  }

  load();
  return h('div.step-review', {}, [
    h('section.review-col', {}, [i18nText('wizard.review.request', 'h2', { class: 'req-block__title' }), summary(series, draft)]),
    h('section.review-col', {}, [i18nText('wizard.review.estimate', 'h2', { class: 'req-block__title' }), estimateBox]),
    h('section.review-wide', {}, [i18nText('wizard.scope.title', 'h2', { class: 'req-block__title' }), scope]),
    h('section.review-wide', {}, [i18nText('wizard.review.warnings', 'h2', { class: 'req-block__title' }), warns]),
    h('section.review-wide', {}, out),
  ]);
}
