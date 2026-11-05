// S3 · Hàng đợi (#/queue): danh sách job (mới nhất trên) + chi tiết job đang chọn (4 chấm mỗi tập, log),
// Inspector là yêu cầu của job. Dữ liệu từ state/jobs.js (SSE); tiến độ chỉ sửa ô đang chạy.
import { h } from '../../lib/dom.js';
import { getLang } from '../../lib/i18n.js';
import { formatDate } from '../../lib/format.js';
import { watch } from '../../lib/watch.js';
import { navigate, toHash } from '../../router.js';
import { badge } from '../../components/ui/badge.js';
import { dataTable } from '../../components/ui/data-table.js';
import { progress } from '../../components/ui/progress.js';
import { emptyState } from '../../components/ui/empty-state.js';
import { skeleton } from '../../components/ui/skeleton.js';
import { loadError } from '../../components/ui/alert.js';
import { i18nText } from '../../components/ui/text.js';
import { failToast } from '../library/series-actions.js';
import { STATUS_TONE, jobProgress, etaLabel } from './queue-model.js';
import { jobDetail } from './job-detail.js';
import { jobInspector } from './job-inspector.js';

// Giữ job đang chọn khi quay lại màn
const memory = { selected: null };

function jobColumns() {
  return [
    {
      id: 'job',
      labelKey: 'queue.col.job',
      render: (s) => h('div.ql-name', {}, [
        h('span.ql-name__title', { title: s.title }, s.title),
        h('span.ql-name__sub', {}, [h('span.mono', {}, s.batch), ' · ', i18nText(s.mode === 'hooks' ? 'wizard.req.modeHooks' : 'wizard.req.modeFull')]),
      ]),
    },
    { id: 'status', labelKey: 'queue.col.status', render: (s) => badge({ tone: STATUS_TONE[s.status], labelKey: `queue.status.${s.status}` }) },
    {
      id: 'progress',
      labelKey: 'queue.col.progress',
      class: 'ql-progress',
      render: (s) => {
        const p = jobProgress(s);
        return progress({ value: p.done, max: p.total, labelKey: 'queue.col.progress' });
      },
    },
    {
      id: 'eta',
      labelKey: 'queue.col.eta',
      align: 'end',
      class: 'is-opt',
      render: (s) => {
        const e = etaLabel(s);
        return e ? i18nText(e.key, 'span', { class: 'ql-eta' }, e.vars) : h('span.lib-dash', {}, '–');
      },
    },
    { id: 'created', labelKey: 'queue.col.created', align: 'end', class: 'is-opt', render: (s) => h('span.mono', {}, `${formatDate(s.createdAt, getLang())} ${new Date(s.createdAt).toTimeString().slice(0, 5)}`) },
  ];
}

export function renderQueue(ctx, { id } = {}) {
  const { jobs, inspector } = ctx;
  // #/queue/<jobId> (Wizard vừa tạo job, toast xong): mở đúng job đó
  if (id) memory.selected = id;
  let current = null;

  const detail = jobDetail({ jobs, onFilter: () => detail.showLogs(jobs.get().logs[current] ?? []) });
  const list = dataTable({ columns: jobColumns(), getKey: (s) => s.jobId, labelKey: 'queue.tableLabel', class: 'ql-table', onSelect: (s) => pick(s.jobId) });

  const count = h('span.sheet__count.mono');
  const body = h('div.q-body');

  function showInspector() {
    const s = jobs.find(current);
    if (s) inspector.setContent(jobInspector(s, jobs.get().meta[current], jobs.get().results[current]));
  }

  function pick(id) {
    memory.selected = current = id;
    // Địa chỉ theo job đang xem (reload vẫn mở đúng job); replaceState không kích hoạt router
    if (location.hash !== toHash('queue', { id })) history.replaceState(null, '', toHash('queue', { id }));
    const { logs, meta, results } = jobs.get();
    detail.show(jobs.find(id), logs[id], results[id]);
    showInspector();
    if (!logs[id] || !meta[id]) jobs.open(id).catch(failToast);
  }

  function render() {
    const { list: everything, loading, error } = jobs.get();
    // Job đã ẩn (nút Ẩn khỏi danh sách) không hiện ở Hàng đợi; dữ liệu vẫn dùng cho Báo cáo / Studio
    const all = everything?.filter((s) => !s.hidden) ?? null;
    count.textContent = all ? String(all.length) : '';
    if (error && !all) return body.replaceChildren(loadError(() => jobs.load()));
    if (!all) return body.replaceChildren(loading ? skeleton({ rows: 4 }) : '');
    if (!all.length) {
      inspector.setContent(null);
      return body.replaceChildren(emptyState({ illustration: 'queue', titleKey: 'screens.queue.emptyTitle', bodyKey: 'screens.queue.emptyBody', actionKey: 'screens.queue.emptyAction', actionIcon: 'SquarePlus', onAction: () => navigate('wizard') }));
    }
    list.setRows(all);
    if (!body.contains(list.el)) body.replaceChildren(h('div.ql-wrap', {}, list.el), detail.el);
    const keep = all.find((s) => s.jobId === memory.selected) ?? all[0];
    list.select(keep.jobId, { notify: false });
    if (keep.jobId !== current) pick(keep.jobId);
    else {
      detail.show(keep, jobs.get().logs[current], jobs.get().results[current]);
      showInspector();
    }
  }

  const el = h('div.sheet.queue', {}, [
    h('header.sheet__head', {}, [i18nText('screens.queue.title', 'h1', { class: 'sheet__title' }), count]),
    body,
  ]);

  watch(jobs, el, (next, prev) => {
    if (next.list !== prev.list || next.error !== prev.error || next.loading !== prev.loading) return render();
    if (next.tick !== prev.tick) {
      detail.progress();
      // Cột tiến độ + ETA của danh sách theo % mới (vẽ lại cả bảng job, ít hàng)
      list.setRows(next.list);
      return;
    }
    if (current && next.logs[current] !== prev.logs[current]) detail.showLogs(next.logs[current]);
    if (current && next.meta[current] !== prev.meta[current]) showInspector();
    if (current && next.results[current] !== prev.results[current]) {
      detail.show(jobs.find(current), next.logs[current], next.results[current]);
      showInspector();
    }
  });
  render();
  jobs.load();
  return el;
}
