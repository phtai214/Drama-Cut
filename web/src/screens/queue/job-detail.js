// Chi tiết một job: tiêu đề + nút (tạm dừng, tiếp tục, hủy, chạy lại), bảng theo dõi trực tiếp (vòng %, 4 chặng,
// đang làm gì, thời gian; job-stages.js), khối thông báo của bước Claude, các tập dạng Lưới (episode-grid.js) hoặc
// Bảng (4 chấm Đo → Frame → Thoại → Claude), log. F15: thiết kế lại cho dễ theo dõi realtime.
// Tiến độ SSE chỉ sửa ô đang chạy, không dựng lại bảng.
import { h } from '../../lib/dom.js';
import { api } from '../../lib/api.js';
import { formatDuration } from '../../lib/format.js';
import { button, setLoading } from '../../components/ui/button.js';
import { badge } from '../../components/ui/badge.js';
import { dataTable } from '../../components/ui/data-table.js';
import { stepDot } from '../../components/ui/step-dot.js';
import { openModal } from '../../components/ui/modal.js';
import { alert } from '../../components/ui/alert.js';
import { navigate } from '../../router.js';
import { i18nText } from '../../components/ui/text.js';
import { failToast } from '../library/series-actions.js';
import { STEPS, STATUS_TONE, jobActions, episodeSeconds, formatSeconds, claudeNotice } from './queue-model.js';
import { jobLog } from './job-log.js';
import { jobStages } from './job-stages.js';
import { episodeGrid } from './episode-grid.js';
import { segmented } from '../../components/ui/segmented.js';

const VIEW_KEY = 'dramacut.queueEpView';
const readView = () => { try { return localStorage.getItem(VIEW_KEY) === 'table' ? 'table' : 'grid'; } catch { return 'grid'; } };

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

// Thư mục XML + SRT đã xuất (tự xuất khi job xong, hoặc lần bấm Xuất gần nhất)
function exportButton(state) {
  const dir = state.exported?.dir;
  if (!dir) return [];
  return [button({
    labelKey: 'queue.openExport', icon: 'FolderOpen', variant: 'secondary', size: 'sm', title: dir,
    onClick: () => api(`/results/${encodeURIComponent(state.jobId)}/export/reveal`, { method: 'POST', body: { dir } }).catch(failToast),
  })];
}

// Tự xuất không được (plan có lỗi chặn, thiếu bản dịch…): nhắc mở Studio bấm Xuất
function exportNotice(state) {
  if (state.status !== 'done' || !state.exported?.error) return null;
  const action = button({ labelKey: 'queue.action.studio', icon: 'Clapperboard', variant: 'secondary', size: 'sm', onClick: () => navigate('studio', { id: state.jobId }) });
  return alert({ tone: 'warn', titleKey: 'queue.autoExportFailedTitle', body: [i18nText('queue.autoExportFailedBody', 'p', {}, { code: state.exported.error })], action });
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
  const notice = h('div.qd__notice');
  const stages = jobStages();
  let view = readView();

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
    onSelect: (ep) => setFilter(ep.label),
  });
  const grid = episodeGrid({ onPick: (label) => setFilter(filter === label ? null : label) });
  const log = jobLog({ open: true, onClearFilter: () => setFilter(null) });

  // Lọc log theo tập (bấm ô / hàng); null = tất cả
  function setFilter(label) {
    filter = label;
    grid.select(label);
    if (label) table.select(label, { notify: false });
    else table.select(null, { notify: false });
    onFilter?.(filter);
  }

  const epsBox = h('div.qd__eps');
  const viewSeg = segmented({
    size: 'sm', value: view,
    options: [{ value: 'grid', labelKey: 'queue.view.grid' }, { value: 'table', labelKey: 'queue.view.table' }],
    onChange: (v) => {
      view = v;
      try { localStorage.setItem(VIEW_KEY, v); } catch { /* chỉ là tiện lợi */ }
      showEpisodes();
    },
  });
  const legend = h('ul.qlegend', { 'aria-hidden': 'true' }, ['done', 'running', 'pending', 'error'].map((k) => h('li', { dataset: { k } }, i18nText(`queue.legend.${k}`))));
  const epCount = h('span.qd__ep-count.mono');

  function showEpisodes() {
    epsBox.replaceChildren(view === 'grid' ? grid.el : h('div.qd__table-wrap', {}, table.el));
  }

  const el = h('section.qd', {}, [
    h('header.qd__head', {}, [h('div.qd__heading', {}, [title, status]), actions]),
    stages.el,
    notice,
    h('section.qd__episodes', {}, [
      h('header.qd__sec-head', {}, [i18nText('queue.episodesTitle', 'h3', { class: 'qd__sec-title' }), epCount, legend, h('span.qd__spacer'), viewSeg]),
      epsBox,
    ]),
    log.el,
  ]);
  showEpisodes();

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
    const btns = jobActions(state).map((a) => {
      const onClick = () => {
        if (a === 'cancel') return confirmCancel(state, () => run(null, 'cancel'));
        if (a === 'studio') return navigate('studio', { id: state.jobId });
        return run(btn, a);
      };
      const btn = button({ ...ACTION[a], labelKey: a === 'retry' && state.status === 'error' ? 'queue.action.retryErrors' : ACTION[a].labelKey, variant: PRIMARY.includes(a) ? 'primary' : 'secondary', size: 'sm', onClick });
      return btn;
    });
    // Mở folder xuất đứng ngay sau nút chính (Mở Studio)
    btns.splice(1, 0, ...exportButton(state));
    actions.replaceChildren(...btns);
  }

  // Phần đổi theo % (gọi mỗi lần SSE báo tiến độ)
  function syncProgress() {
    stages.update(state);
    grid.progress(state.episodes);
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
      notice.replaceChildren(...[noticeEl(claudeNotice(next, result)), exportNotice(next)].filter(Boolean));
      dots.clear();
      table.setRows(next.episodes);
      grid.setEpisodes(next.episodes);
      epCount.textContent = String(next.episodes.length);
      if (filter) {
        table.select(filter, { notify: false });
        grid.select(filter);
      }
      syncProgress();
      log.show(logs, filter);
    },
    progress: () => state && syncProgress(),
    showLogs: (logs) => log.show(logs, filter),
  };
}
