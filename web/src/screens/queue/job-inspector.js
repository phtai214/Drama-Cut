// Inspector của Hàng đợi: yêu cầu của job (job.json), thư mục xuất, thời gian, các bước lỗi kèm lý do.
// Dùng lại khung lib-insp__ của Thư viện để mọi Inspector cùng một kiểu.
import { h } from '../../lib/dom.js';
import { getLang } from '../../lib/i18n.js';
import { shortPath, formatDate } from '../../lib/format.js';
import { badge } from '../../components/ui/badge.js';
import { i18nText } from '../../components/ui/text.js';
import { item, itemGroup } from '../../components/ui/item.js';
import { icon } from '../../lib/icons.js';
import { skeleton } from '../../components/ui/skeleton.js';
import { STATUS_TONE } from './queue-model.js';

const row = (key, value) => h('div.qi__row', {}, [i18nText(key, 'dt'), h('dd', {}, value)]);
const mono = (v) => h('span.mono', {}, String(v));
const range = (r) => (r ? mono(`${r[0]}–${r[1]}`) : i18nText('wizard.ep.none', 'span', { class: 'is-muted' }));
const when = (iso) => (iso ? mono(`${formatDate(iso, getLang())} ${new Date(iso).toTimeString().slice(0, 5)}`) : mono('–'));
const section = (key, children, end) => h('section.lib-insp__section', {}, [h('div.lib-insp__section-head', {}, [i18nText(key, 'h4'), end != null ? mono(end) : null]), ...children]);

function errors(state) {
  const list = [];
  for (const ep of state.episodes) {
    for (const [step, s] of Object.entries(ep.steps)) if (s.status === 'error') list.push({ ep: ep.label, step, error: s.error });
  }
  return list;
}

export function jobInspector(state, job) {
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
    ])]),
    section('queue.insp.output', [h('p.lib-insp__path.mono', { title: job.outDir }, shortPath(job.outDir))]),
    section('queue.insp.times', [h('dl.qi__list', {}, [
      row('queue.insp.created', when(state.createdAt)),
      row('queue.insp.started', when(state.startedAt)),
      row('queue.insp.finished', when(state.finishedAt)),
    ])]),
    section('queue.insp.errors', errs.length
      ? [itemGroup(errs.map((e) => item({
        media: icon('TriangleAlert'),
        title: h('span', {}, [h('b.mono', {}, e.ep), ' · ', i18nText(`queue.step.${e.step}`)]),
        description: h('span.qi__err', { title: e.error }, e.error),
        tone: 'err',
      })))]
      : [i18nText('queue.insp.noErrors', 'p', { class: 'lib-insp__muted' })], errs.length),
    section('queue.step.claude', [i18nText('queue.insp.claudeLater', 'p', { class: 'lib-insp__muted' })]),
  ]);
}
