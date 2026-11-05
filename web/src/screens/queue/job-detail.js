// Chi tiết một job: tiêu đề + nút (tạm dừng, tiếp tục, hủy, chạy lại), thanh tổng có dải sáng, bảng tập với
// 4 chấm Đo → Frame → Thoại → Claude, khối thông báo của bước Claude (chưa đăng nhập, plan cần xem), log.
// Tiến độ SSE chỉ sửa ô đang chạy, không dựng lại bảng.
import { h } from '../../lib/dom.js';
import { formatDuration } from '../../lib/format.js';
import { button, setLoading } from '../../components/ui/button.js';
import { badge } from '../../components/ui/badge.js';
import { dataTable } from '../../components/ui/data-table.js';
import { stepDot } from '../../components/ui/step-dot.js';
import { openModal } from '../../components/ui/modal.js';
import { alert } from '../../components/ui/alert.js';
import { navigate } from '../../router.js';
import { t } from '../../lib/i18n.js';
import { i18nText } from '../../components/ui/text.js';
import { failToast } from '../library/series-actions.js';
import { STEPS, STATUS_TONE, jobProgress, jobActions, etaLabel, episodeSeconds, formatSeconds, errorCount, claudeEpisode, claudeNotice } from './queue-model.js';
import { jobLog } from './job-log.js';

const ACTION = {
  pause: { icon: 'Pause', labelKey: 'queue.action.pause' },
  resume: { icon: 'Play', labelKey: 'queue.action.resume' },
  cancel: { icon: 'Square', labelKey: 'queue.action.cancel' },
  retry: { icon: 'RotateCcw', labelKey: 'queue.action.retry' },
  plan: { icon: 'Sparkles', labelKey: 'queue.action.plan', api: 'retry' },
  replan: { icon: 'RotateCcw', labelKey: 'queue.action.replan', api: 'retry' },
  studio: { icon: 'Clapperboard', labelKey: 'queue.action.studio' },
  hide: { icon: 'X', labelKey: 'queue.action.hide' },
};
const PRIMARY = ['resume', 'retry', 'plan', 'studio'];

function noticeEl(n) {
  if (!n) return '';
  const body = [
    n.lines?.length ? h('ul.qd__notice-list', {}, n.lines.map((l) => h('li', {}, l))) : null,
    n.more ? i18nText('queue.claude.more', 'p', { class: 'qd__notice-more' }, { n: n.more }) : null,
  ].filter(Boolean);
  const action = n.settings ? button({ labelKey: 'queue.claude.openSettings', icon: 'Settings', variant: 'secondary', size: 'sm', onClick: () => navigate('settings') }) : null;
  return alert({ tone: n.tone, titleKey: n.key, titleVars: n.vars, body: body.length ? body : null, action });
}

function confirmCancel(state, run) {
  const ok = button({ labelKey: 'queue.action.cancel', variant: 'danger', onClick: async () => {
    setLoading(ok, true);
    await run();
    modal.close();
  } });
  const modal = openModal({
    titleKey: 'queue.cancelTitle',
    body: i18nText('queue.cancelBody', 'p', { class: 'modal__desc' }, { name: `${state.title} · ${state.batch}` }),
    footer: [button({ labelKey: 'queue.cancelKeep', variant: 'ghost', onClick: () => modal.close() }), ok],
  });
}

export function jobDetail({ jobs, onFilter }) {
  let state = null;
  let filter = null;
  const dots = new Map();

  const title = h('h2.qd__title');
  const status = h('span.qd__status');
  const actions = h('div.qd__actions');
  const fill = h('span.qbar__fill');
  const bar = h('div.qbar', { role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-label': t('queue.progress'), dataset: { i18nAttr: 'aria-label:queue.progress' } }, fill);
  const count = h('span.qd__count.mono');
  const eta = h('span.qd__eta');
  const claudeNow = h('span.qd__claude');
  const notice = h('div.qd__notice');

  const stepColumn = (step) => ({
    id: step,
    labelKey: `queue.step.${step}`,
    class: 'qd__step',
    render: (ep) => {
      const dot = stepDot(ep.steps[step], { labelKey: `queue.step.${step}`, showPct: step !== 'claude' });
      dots.set(`${ep.label}:${step}`, dot);
      return dot;
    },
  });
  const table = dataTable({
    labelKey: 'queue.episodesLabel',
    class: 'qd__table',
    getKey: (ep) => ep.label,
    columns: [
      { id: 'ep', labelKey: 'queue.col.episode', render: (ep) => h('span.qd__ep', {}, [h('b.mono', {}, ep.label), ep.view ? null : i18nText('queue.readOnly', 'span', { class: 'qd__tag' })]) },
      { id: 'dur', labelKey: 'queue.col.duration', align: 'end', class: 'is-opt', render: (ep) => h('span.mono', {}, formatDuration(ep.dur)) },
      ...STEPS.map(stepColumn),
      { id: 'time', labelKey: 'queue.col.time', align: 'end', render: (ep) => h('span.mono.qd__time', {}, formatSeconds(episodeSeconds(ep))) },
    ],
    onSelect: (ep) => {
      filter = ep.label;
      onFilter?.(filter);
    },
  });
  const log = jobLog({ onClearFilter: () => { filter = null; table.select(null, { notify: false }); onFilter?.(null); } });

  const el = h('section.qd', {}, [
    h('header.qd__head', {}, [h('div.qd__heading', {}, [title, status]), actions]),
    h('div.qd__progress', {}, [bar, h('div.qd__meta', {}, [count, claudeNow, eta])]),
    notice,
    h('div.qd__table-wrap', {}, table.el),
    log.el,
  ]);

  async function run(btn, action) {
    if (btn) setLoading(btn, true);
    try {
      await jobs[ACTION[action].api ?? action](state.jobId);
    } catch (err) {
      failToast(err);
    } finally {
      if (btn?.isConnected) setLoading(btn, false);
    }
  }

  function renderActions() {
    actions.replaceChildren(...jobActions(state).map((a) => {
      const onClick = () => {
        if (a === 'cancel') return confirmCancel(state, () => run(null, 'cancel'));
        if (a === 'studio') return navigate('studio', { id: state.jobId });
        return run(btn, a);
      };
      const btn = button({ ...ACTION[a], labelKey: a === 'retry' && state.status === 'error' ? 'queue.action.retryErrors' : ACTION[a].labelKey, variant: PRIMARY.includes(a) ? 'primary' : 'secondary', size: 'sm', onClick });
      return btn;
    }));
  }

  // Phần đổi theo % (gọi mỗi lần SSE báo tiến độ)
  function syncProgress() {
    const p = jobProgress(state);
    fill.style.width = `${Math.round(p.ratio * 1000) / 10}%`;
    bar.setAttribute('aria-valuenow', String(Math.round(p.ratio * 100)));
    bar.classList.toggle('is-running', state.status === 'running');
    const errs = errorCount(state);
    count.replaceChildren(i18nText('queue.stepsDone', 'span', {}, { done: p.done, total: p.total }), errs ? i18nText('queue.errors', 'span', { class: 'qd__errs' }, { n: errs }) : '');
    const e = etaLabel(state);
    eta.replaceChildren(e ? i18nText(e.key, 'span', {}, e.vars) : '');
    const cur = state.claude?.status === 'running' ? claudeEpisode(state) : null;
    claudeNow.replaceChildren(state.claude?.status === 'running' ? i18nText(cur ? 'queue.claude.viewing' : 'queue.claude.working', 'span', {}, { ep: cur }) : '');
    for (const ep of state.episodes) {
      for (const step of STEPS) {
        const s = ep.steps[step];
        if (s.status === 'running') dots.get(`${ep.label}:${step}`)?.update(s);
      }
    }
  }

  return {
    el,
    // Dựng lại khi state đổi (bước xong, đổi trạng thái); logs, result có thể chưa tải
    show(next, logs, result) {
      const changedJob = state?.jobId !== next.jobId;
      state = next;
      if (changedJob) filter = null;
      title.replaceChildren(h('span', {}, next.title), h('span.qd__batch.mono', {}, next.batch));
      status.replaceChildren(badge({ tone: STATUS_TONE[next.status], labelKey: `queue.status.${next.status}` }));
      renderActions();
      notice.replaceChildren(noticeEl(claudeNotice(next, result)));
      dots.clear();
      table.setRows(next.episodes);
      if (filter) table.select(filter, { notify: false });
      syncProgress();
      log.show(logs, filter);
    },
    progress: () => state && syncProgress(),
    showLogs: (logs) => log.show(logs, filter),
  };
}
