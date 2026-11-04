// Inspector của Studio: timeline đang mở (scenario, độ dài, cảnh báo) hoặc đoạn đang chọn (tập, src IN/OUT,
// frame IN và OUT, lý do chọn), kèm ghi chú Claude (assumptions, edgeTrims). ed (F09): phần sửa, null khi chỉ xem.
import { h } from '../../lib/dom.js';
import { icon } from '../../lib/icons.js';
import { formatDuration, formatFps } from '../../lib/format.js';
import { badge } from '../../components/ui/badge.js';
import { item, itemGroup } from '../../components/ui/item.js';
import { i18nText } from '../../components/ui/text.js';
import { recTc, segmentReasons, tc } from './studio-model.js';
import { pieceEditSection, timelineEditSection, timelineErrorSection } from './inspector-edit.js';

const mono = (v) => h('span.mono', {}, String(v));
const row = (key, value) => h('div.insp-list__row', {}, [i18nText(key, 'dt', { class: 'insp-list__key' }), h('dd.insp-list__value', {}, value)]);
const section = (key, children, end) => h('section.lib-insp__section', {}, [
  h('div.lib-insp__section-head', {}, [i18nText(key, 'h4'), end != null ? mono(end) : null]),
  ...children,
]);
const tag = (tl) => (tl.kind === 'body' ? h('span.st-tag.mono', {}, tl.body) : badge({ tone: tl.type }));

function frameImg(jobId, seg, f, labelKey) {
  const src = `/api/results/${encodeURIComponent(jobId)}/frame?clip=${encodeURIComponent(seg.clip)}&f=${f}`;
  return h('figure.st-frame', {}, [
    h('img.st-frame__img', { src, alt: '', loading: 'lazy', decoding: 'async' }),
    h('figcaption.st-frame__cap', {}, [i18nText(labelKey), mono(tc(f, seg.cfps))]),
  ]);
}

function warnings(tl, result) {
  const list = (tl.summary?.warnings ?? []).map((w) => ({ text: w, tone: w.startsWith('CLIPPED') ? 'err' : 'warn' }));
  // Lỗi validator (job "cần xem"): hiện chung cho mọi timeline
  for (const e of result?.errors ?? []) list.push({ text: e.message ?? e.rule, tone: e.level === 'warning' ? 'warn' : 'err' });
  return list;
}

function claudeNotes(model, labels) {
  const trims = Object.entries(model.plan?.edgeTrims ?? {}).filter(([ep]) => !labels || labels.includes(ep));
  const assumptions = model.plan?.assumptions ?? [];
  return section('studio.insp.claude', [
    trims.length
      ? h('dl.insp-list', {}, trims.map(([ep, v]) => h('div.insp-list__row', {}, [h('dt.insp-list__key.mono', {}, ep), h('dd.insp-list__value.st-trim', {}, [v.tailOut != null ? mono(`OUT ${v.tailOut}`) : null, v.headIn != null ? mono(`IN ${v.headIn}`) : null, v.why ? h('span.st-why', {}, v.why) : null])])))
      : null,
    assumptions.length
      ? h('ul.st-notes', {}, assumptions.map((a) => h('li', {}, a)))
      : i18nText('studio.insp.noNotes', 'p', { class: 'lib-insp__muted' }),
  ], assumptions.length || null);
}

export function timelineInspector(model, tl, ed = null) {
  const out = model.plan?.outputs.find((o) => o.name === tl.name);
  const eps = [...new Set(tl.segments?.map((s) => s.label) ?? [])];
  const warns = warnings(tl, model.result);
  return h('div.lib-insp', {}, [
    h('header.lib-insp__head', {}, [
      h('div.lib-insp__title-row', {}, h('h3.lib-insp__title.mono', {}, tl.name)),
      h('div.lib-insp__tags', {}, [tag(tl), tl.summary?.scenario ? h('span.lib-insp__code', {}, tl.summary.scenario) : null]),
    ]),
    h('dl.insp-list', {}, [
      row('studio.insp.length', mono(formatDuration(tl.len))),
      tl.kind === 'output' ? row('studio.insp.bodyLen', mono(formatDuration(tl.summary?.bodyLen))) : null,
      row('studio.insp.episodes', mono(eps.join(' · ') || '–')),
      row('studio.insp.cuts', mono(tl.segments?.length ?? 0)),
      row('studio.insp.cues', mono(tl.cues?.length ?? 0)),
      out?.hookDesc ? row('studio.insp.hook', h('span', {}, out.hookDesc)) : null,
      out?.cliff ? row('studio.insp.cliff', h('span', {}, out.cliff)) : null,
    ]),
    ed ? timelineEditSection(model, tl, ed) : null,
    ...(ed ? timelineErrorSection(tl, ed) : [section('studio.insp.warnings', warns.length
      ? [itemGroup(warns.map((w) => item({ media: icon('TriangleAlert'), tone: w.tone, title: h('span.st-warn.mono', { title: w.text }, w.text) })))]
      : [i18nText('studio.insp.noWarnings', 'p', { class: 'lib-insp__muted' })], warns.length || null)]),
    out?.notes?.length ? section('studio.insp.notes', [h('ul.st-notes', {}, out.notes.map((n) => h('li', {}, n)))]) : null,
    claudeNotes(model, eps),
  ]);
}

export function segmentInspector(model, tl, seg, index, ed = null) {
  const fps = model.plan.fps[0] / model.plan.fps[1];
  const out = model.plan.outputs.find((o) => o.name === tl.name);
  const episode = model.episodes[seg.label];
  const reasons = segmentReasons(seg, { output: out, episode });
  const clip = model.plan.clips[seg.clip];
  return h('div.lib-insp', {}, [
    h('header.lib-insp__head', {}, [
      h('div.lib-insp__title-row', {}, h('h3.lib-insp__title', {}, [h('span.mono', {}, seg.label), ' · ', i18nText(seg.part === 'hook' ? 'studio.part.hook' : 'studio.part.body')])),
      h('p.lib-insp__path.mono', {}, `${tl.name} · #${index + 1}`),
      h('div.lib-insp__tags', {}, [tag(tl), seg.realtime ? h('span.st-tag.mono', { title: formatFps(clip?.fps) }, `realtime ${formatFps(clip?.fps)}`) : null]),
    ]),
    ed ? pieceEditSection(model, tl, seg, ed) : null,
    h('div.st-frames', {}, [frameImg(model.job.jobId, seg, seg.fa, 'studio.insp.frameIn'), frameImg(model.job.jobId, seg, Math.max(seg.fa, seg.fb - 1), 'studio.insp.frameOut')]),
    h('dl.insp-list', {}, [
      row('studio.insp.file', mono(seg.clip)),
      row('studio.insp.srcInOut', mono(`${tc(seg.fa, seg.cfps)} → ${tc(seg.fb, seg.cfps)}`)),
      row('studio.insp.recInOut', mono(`${recTc(seg.recIn, fps)} → ${recTc(seg.recOut, fps)}`)),
      row('studio.insp.length', mono(formatDuration(seg.recOut - seg.recIn))),
      row('studio.insp.srcSec', mono(`${seg.srcIn.toFixed(2)} – ${seg.srcOut.toFixed(2)} s`)),
    ]),
    section('studio.insp.why', reasons.length
      ? [h('ul.st-reasons', {}, reasons.map((r) => h('li.st-reason', {}, [
        h('span.st-reason__kind.mono', {}, r.kind === 'hook' ? 'hook' : `${r.kind}${r.score != null ? ` ${r.score}` : ''}`),
        h('span', {}, r.text),
      ])))]
      : [i18nText('studio.insp.noReason', 'p', { class: 'lib-insp__muted' })]),
    episode?.summary ? section('studio.insp.summary', [h('p.st-summary', {}, episode.summary)]) : null,
    claudeNotes(model, [seg.label]),
  ]);
}
