// Inspector của Hàng đợi: yêu cầu của job (job.json), thư mục xuất, thời gian, các bước lỗi kèm lý do,
// bước Claude (số lần chạy, lượt, thời gian, thư mục build nháp; result.json).
// Dùng lại khung lib-insp__ của Thư viện để mọi Inspector cùng một kiểu.
import { h } from '../../lib/dom.js';
import { getLang } from '../../lib/i18n.js';
import { shortPath, formatDate } from '../../lib/format.js';
import { badge } from '../../components/ui/badge.js';
import { i18nText } from '../../components/ui/text.js';
import { item, itemGroup } from '../../components/ui/item.js';
import { icon } from '../../lib/icons.js';
import { claudeMark } from '../../components/ui/claude-mark.js';
import { skeleton } from '../../components/ui/skeleton.js';
import { STATUS_TONE, formatSeconds } from './queue-model.js';
import { LANGS } from '../../../../server/src/services/subs/langs.js';

const row = (key, value) => h('div.qi__row', {}, [i18nText(key, 'dt'), h('dd', {}, value)]);
const mono = (v) => h('span.mono', {}, String(v));
const range = (r) => (r ? mono(`${r[0]}–${r[1]}`) : i18nText('wizard.ep.none', 'span', { class: 'is-muted' }));
const when = (iso) => (iso ? mono(`${formatDate(iso, getLang())} ${new Date(iso).toTimeString().slice(0, 5)}`) : mono('–'));
const section = (key, children, end) => h('section.lib-insp__section', {}, [h('div.lib-insp__section-head', {}, [i18nText(key, 'h4'), end != null ? mono(end) : null]), ...children]);

function errors(state) {
  const list = [];
  for (const ep of state.episodes) {
    // Chấm Claude từng tập chỉ phản ánh bước Claude cả job: lỗi ghi một lần bên dưới
    for (const [step, s] of Object.entries(ep.steps)) if (s.status === 'error' && step !== 'claude') list.push({ ep: ep.label, step, error: s.error });
  }
  if (state.claude?.status === 'error') list.push({ ep: null, step: 'claude', error: state.claude.error });
  return list;
}

// Tổng token / giá của các lần chạy (JOB + FIX); job trước F14 không có usage thì chỉ hiện giá nếu có
export function usageSummary(attempts) {
  const withUsage = attempts.filter((a) => a.usage);
  const tokens = withUsage.reduce((n, a) => n + a.usage.input + a.usage.output + a.usage.cacheRead + a.usage.cacheWrite, 0);
  const cost = attempts.reduce((n, a) => n + (a.costUsd ?? 0), 0);
  const models = [...new Set(attempts.map((a) => a.model ?? a.usage?.models?.[0]).filter(Boolean))];
  return { tokens: withUsage.length ? tokens : null, cost: cost || null, models };
}

const fmtTokens = (n) => (n >= 1e6 ? `${(n / 1e6).toFixed(2)}M` : n >= 1e3 ? `${Math.round(n / 1e3)}k` : String(n));

// F15: một dòng mỗi lượt (việc · model · effort | token | giá) để thấy lượt nào tốn
function passList(attempts) {
  return h('ul.qi-passes', {}, attempts.map((a) => {
    const kind = a.kind === 'job' ? [i18nText('queue.insp.passJob', 'span')] : a.kind === 'fix' ? [i18nText('queue.insp.passFix', 'span')]
      : a.kind.split('+').flatMap((tk, i) => [i ? h('span', {}, ' + ') : null, i18nText(`claude.taskShort.${tk}`, 'span')]).filter(Boolean);
    const tokens = a.usage ? a.usage.input + a.usage.output + a.usage.cacheRead + a.usage.cacheWrite : null;
    return h('li.qi-pass', {}, [
      h('span.ctp-pass', {}, [claudeMark({ size: 'xs' }), ...kind, a.model ? h('span.ctp-pass__cfg.mono', {}, [a.model, a.effort ? ` · ${a.effort}` : '']) : null]),
      mono(tokens != null ? fmtTokens(tokens) : '–'),
      mono(a.costUsd ? `$${a.costUsd.toFixed(2)}` : '–'),
    ]);
  }));
}

function usageRows(attempts) {
  if (!attempts.length) return [];
  const u = usageSummary(attempts);
  return [
    u.models.length ? row('queue.insp.model', mono(u.models.join(' · '))) : null,
    attempts.length > 1 ? row('queue.insp.passes', passList(attempts)) : null,
    u.tokens != null ? row('queue.insp.tokens', mono(fmtTokens(u.tokens))) : null,
    u.cost != null ? row('queue.insp.cost', mono(`$${u.cost.toFixed(2)}`)) : null,
  ].filter(Boolean);
}

function claudeSection(state, job, result) {
  const c = state.claude;
  if (!c) return section('queue.step.claude', [i18nText('queue.insp.claudeNone', 'p', { class: 'lib-insp__muted' })]);
  // Đang chạy lại: result.json là của lần trước, chưa hiện
  const attempts = c.status === 'done' || c.status === 'error' ? result?.attempts ?? [] : [];
  const turns = attempts.reduce((n, a) => n + (a.turns ?? 0), 0);
  const label = state.status === 'review' || state.status === 'done' ? `queue.status.${state.status}` : `queue.stepStatus.${c.status}`;
  return section('queue.step.claude', [
    h('dl.qi__list', {}, [
      row('queue.col.status', i18nText(label)),
      row('queue.insp.attempts', attempts.length ? i18nText(attempts.length > 1 ? 'queue.insp.attemptsFix' : 'queue.insp.attemptsOne', 'span', {}, { n: attempts.length }) : mono('–')),
      row('queue.insp.turns', mono(turns || '–')),
      row('queue.insp.claudeTime', mono(c.ms ? formatSeconds(c.ms / 1000) : '–')),
      // F14: model + token + giá niêm yết, để team thấy mỗi job tốn bao nhiêu usage
      ...usageRows(attempts),
    ]),
    result?.status === 'done' ? h('p.lib-insp__path.mono', { title: `${job.cacheDir}/jobs/${state.jobId}/build` }, shortPath(`${job.cacheDir}/jobs/${state.jobId}/build`)) : null,
  ]);
}

export function jobInspector(state, job, result) {
  const head = h('header.lib-insp__head', {}, [
    h('div.lib-insp__title-row', {}, h('h3.lib-insp__title', {}, state.title)),
    h('p.lib-insp__path.mono', {}, state.jobId),
    h('div.lib-insp__tags', {}, [h('span.lib-insp__code.mono', {}, state.batch), badge({ tone: STATUS_TONE[state.status], labelKey: `queue.status.${state.status}` })]),
  ]);
  if (!job) return h('div.lib-insp', {}, [head, skeleton({ rows: 3 })]);

  const req = job.request;
  const errs = errors(state);
  return h('div.lib-insp', {}, [
    head,
    section('queue.insp.request', [h('dl.qi__list', {}, [
      row('wizard.req.mode', i18nText(req.mode === 'hooks' ? 'wizard.req.modeHooks' : 'wizard.req.modeFull')),
      row(req.mode === 'hooks' ? 'wizard.req.hookCount' : 'wizard.req.count', mono(req.count)),
      row('wizard.ep.body', range(req.bodyRange)),
      row('wizard.ep.hook', range(req.hookRange)),
      row('queue.insp.read', i18nText('wizard.review.eps', 'span', {}, { n: job.episodesToRead.length })),
      row('queue.insp.view', i18nText('wizard.review.eps', 'span', {}, { n: job.episodesToView.length })),
      req.subLangs?.length ? row('wizard.review.subLangs', mono(req.subLangs.map((l) => LANGS[l].suffix).join(' · '))) : null,
    ])]),
    // Đã xuất (có thể vào <batch>_2 khi folder cũ đã có): hiện đúng chỗ file nằm
    section('queue.insp.output', [h('p.lib-insp__path.mono', { title: state.exported?.dir ?? job.outDir }, shortPath(state.exported?.dir ?? job.outDir))]),
    section('queue.insp.times', [h('dl.qi__list', {}, [
      row('queue.insp.created', when(state.createdAt)),
      row('queue.insp.started', when(state.startedAt)),
      row('queue.insp.finished', when(state.finishedAt)),
    ])]),
    section('queue.insp.errors', errs.length
      ? [itemGroup(errs.map((e) => item({
        media: icon('TriangleAlert'),
        title: h('span', {}, e.ep ? [h('b.mono', {}, e.ep), ' · ', i18nText(`queue.step.${e.step}`)] : i18nText(`queue.step.${e.step}`)),
        description: h('span.qi__err', { title: e.error }, e.error),
        tone: 'err',
      })))]
      : [i18nText('queue.insp.noErrors', 'p', { class: 'lib-insp__muted' })], errs.length),
    claudeSection(state, job, result),
  ]);
}
