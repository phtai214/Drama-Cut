// Mảnh dùng chung của Xưởng hook AI (F16): huy hiệu Higgsfield (đã/chưa kết nối, bấm xem cách nối + Kiểm tra lại),
// chọn model Claude (logo Claude gốc) + effort, và khối tiến độ realtime của một lượt gen.
import { h, nextId } from '../../../lib/dom.js';
import { t } from '../../../lib/i18n.js';
import { icon } from '../../../lib/icons.js';
import { anchorBelow } from '../../../lib/popover.js';
import { button } from '../../../components/ui/button.js';
import { menuSelect } from '../../../components/ui/menu-select.js';
import { claudeMark } from '../../../components/ui/claude-mark.js';
import { higgsfieldMark } from '../../../components/ui/higgsfield-mark.js';
import { effortSlider } from '../../../components/claude/effort-slider.js';
import { i18nText } from '../../../components/ui/text.js';
import { MODELS, costLevel } from '../../../../../server/src/services/jobs/claude-tasks.js';
import { clock, elapsedSec, jobStatuses, runPhase, stepKey } from './studio-model.js';

export function higgsfieldBadge(conn, { onRefresh }) {
  const id = nextId('hf');
  const state = conn?.checking ? 'checking' : conn?.connected ? 'on' : 'off';
  // Logo gốc + tên; đèn trạng thái đứng trước chữ: sáng xanh khi đã kết nối, tắt khi chưa (kèm lời mời Kết nối)
  const trigger = h('button.hf-badge', { type: 'button', popovertarget: id, 'aria-haspopup': 'dialog', 'aria-expanded': 'false', dataset: { state } }, [
    higgsfieldMark({ off: state === 'off', size: 'md' }),
    h('span.hf-badge__name', {}, 'Higgsfield'),
    h('span.hf-badge__status', {}, [
      h('i.hf-badge__dot', { 'aria-hidden': 'true' }),
      i18nText(`hookstudio.hf.${state}`, 'span', { class: 'hf-badge__state' }),
      state === 'off' ? i18nText('hookstudio.hf.connect', 'span', { class: 'hf-badge__cta' }) : null,
    ]),
  ]);
  const panel = h('div.hf-pop.popover-glass', { id, popover: 'auto', role: 'dialog', 'aria-label': 'Higgsfield' }, [
    i18nText(conn?.connected ? 'hookstudio.hf.onTitle' : 'hookstudio.hf.offTitle', 'p', { class: 'hf-pop__title' }),
    conn?.connected
      ? i18nText('hookstudio.hf.onBody', 'p', { class: 'hf-pop__body' })
      : h('ol.hf-pop__steps', {}, ['s1', 's2', 's3'].map((k) => i18nText(`hookstudio.hf.${k}`, 'li'))),
    conn?.checkedAt ? h('p.hf-pop__meta.mono', {}, new Date(conn.checkedAt).toTimeString().slice(0, 8)) : null,
    button({ labelKey: 'hookstudio.hf.recheck', size: 'sm', icon: 'RefreshCw', loading: state === 'checking', onClick: onRefresh }),
  ]);
  anchorBelow(panel, trigger, { align: 'end' });
  return h('div.hf', {}, [trigger, panel]);
}

// Model + effort cho lượt chat (giống khối Claude của Wizard): menu có logo Claude, thanh effort 5 nấc, mức tốn
export function claudePicker({ model, effort, onChange }) {
  const cost = h('span.ctp-cost', { 'aria-live': 'polite' });
  const paint = (m, e) => {
    const level = costLevel({ model: m, effort: e });
    cost.dataset.level = String(level);
    cost.replaceChildren(h('span.ctp-cost__bars', { 'aria-hidden': 'true' }, Array.from({ length: 5 }, (_, i) => h('i', { dataset: { on: String(i < level) } }))), i18nText(`claude.cost.l${level}`, 'span', { class: 'ctp-cost__text' }));
  };
  let cur = { model, effort };
  const labelId = nextId('cp');
  const select = menuSelect({
    ariaKey: 'hookstudio.chat.model', variant: 'field', align: 'start', value: model,
    options: MODELS.map((m) => ({ value: m, labelKey: `claude.model.${m}`, hintKey: `claude.modelHint.${m}`, media: () => claudeMark({ size: 'sm' }) })),
    onChange: (m) => { cur = { ...cur, model: m }; paint(cur.model, cur.effort); onChange(cur); },
  });
  const slider = effortSlider({ value: effort, labelledBy: labelId, onChange: (e) => { cur = { ...cur, effort: e }; paint(cur.model, cur.effort); onChange(cur); } });
  paint(model, effort);
  return h('div.cpick', {}, [h('span', { id: labelId, hidden: true }, t('claude.effortLabel')), select, slider, cost]);
}

const PHASES = ['upload', 'send', 'make', 'save', 'done'];

// Tiến độ một lượt: 5 pha, trạng thái job Higgsfield, nhật ký từng bước, thời gian chạy, Hủy
export function runTimeline(run, { onCancel, onRetry } = {}) {
  if (!run) return null;
  const phase = runPhase(run);
  const live = ['uploading', 'generating', 'downloading', 'quoting'].includes(run.status);
  const time = h('span.run__time.mono', {}, clock(elapsedSec(run)));
  const jobs = jobStatuses(run);
  const el = h('section.run', { dataset: { status: run.status }, 'aria-live': 'polite' }, [
    h('header.run__head', {}, [
      live ? h('span.run__spin', { 'aria-hidden': 'true' }, icon('LoaderCircle')) : icon(run.status === 'done' ? 'CircleCheck' : run.status === 'error' ? 'CircleAlert' : 'Circle'),
      i18nText(`hookstudio.run.${run.status}`, 'span', { class: 'run__status' }),
      h('span.run__model.mono', {}, run.params.model),
      time,
      live && onCancel ? button({ labelKey: 'hookstudio.run.cancel', size: 'sm', variant: 'ghost', icon: 'X', onClick: onCancel }) : null,
      ['error', 'canceled', 'interrupted'].includes(run.status) && onRetry ? button({ labelKey: 'hookstudio.run.retry', size: 'sm', icon: 'RotateCcw', onClick: onRetry }) : null,
    ]),
    run.status === 'quoted' || run.status === 'quoting' ? null : h('ol.run__phases', {}, PHASES.map((p, i) => h('li.run__phase', { dataset: { state: i < phase ? 'done' : i === phase ? (run.status === 'error' ? 'err' : live ? 'live' : 'done') : 'wait' } }, [h('i', { 'aria-hidden': 'true' }), i18nText(`hookstudio.phase.${p}`, 'span')]))),
    jobs.length ? h('ul.run__jobs', {}, jobs.map((j) => h('li.mono', { dataset: { status: String(j.status ?? '').toLowerCase() } }, [h('span', {}, j.jobId.slice(0, 8)), i18nText(`hookstudio.job.${String(j.status ?? 'queued').toLowerCase()}`, 'span')]))) : null,
    run.error ? h('p.run__error', { role: 'alert' }, [i18nText(`hookstudio.err.${run.error}`, 'span'), run.steps.at(-1)?.detail ? h('span.run__detail', {}, run.steps.at(-1).detail) : null]) : null,
    h('details.run__log', {}, [
      i18nText('hookstudio.run.log', 'summary'),
      h('ol', {}, run.steps.map((x) => h('li', {}, [h('span.mono', {}, new Date(x.t).toTimeString().slice(0, 8)), i18nText(stepKey(x.code), 'span')]))),
    ]),
  ]);
  // Đồng hồ chạy giây khi lượt còn sống (tự dừng khi phần tử rời màn)
  if (live) {
    const tick = setInterval(() => {
      if (!el.isConnected) return clearInterval(tick);
      time.textContent = clock(elapsedSec(run));
    }, 1000);
  }
  return el;
}
