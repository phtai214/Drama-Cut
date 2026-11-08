// S3 · Hàng đợi (#/queue): thẻ job (mới nhất trước, job-list.js) + chi tiết job đang chọn (theo dõi trực tiếp, lưới tập,
// log; F15 thiết kế lại),
// Inspector là yêu cầu của job. Dữ liệu từ state/jobs.js (SSE); tiến độ chỉ sửa ô đang chạy.
import { h } from '../../lib/dom.js';
import { watch } from '../../lib/watch.js';
import { navigate, toHash } from '../../router.js';
import { emptyState } from '../../components/ui/empty-state.js';
import { skeleton } from '../../components/ui/skeleton.js';
import { loadError } from '../../components/ui/alert.js';
import { i18nText } from '../../components/ui/text.js';
import { failToast } from '../library/series-actions.js';
import { jobDetail } from './job-detail.js';
import { jobList } from './job-list.js';
import { cacheUrl } from '../../lib/format.js';
import { jobInspector } from './job-inspector.js';

// Giữ job đang chọn khi quay lại màn
const memory = { selected: null };

export function renderQueue(ctx, { id } = {}) {
  const { jobs, inspector, series } = ctx;
  // Poster phim của job (thẻ job); danh sách phim có thể về sau
  const posterOf = (seriesId) => {
    const sr = series?.get().list?.find((x) => x.id === seriesId);
    return sr?.poster ? cacheUrl(sr.videoDir, sr.poster) : null;
  };
  // #/queue/<jobId> (Wizard vừa tạo job, toast xong): mở đúng job đó
  if (id) memory.selected = id;
  let current = null;

  const detail = jobDetail({ jobs, onFilter: () => detail.showLogs(jobs.get().logs[current] ?? []) });
  const list = jobList({ posterOf, onSelect: (jobId) => { list.select(jobId); pick(jobId); } });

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
      return body.replaceChildren(emptyState({ illustration: 'queue', titleKey: 'screens.queue.emptyTitle', bodyKey: 'screens.queue.emptyBody', actionKey: 'screens.queue.emptyAction', actionIcon: 'CirclePlus', onAction: () => navigate('wizard') }));
    }
    list.select(memory.selected);
    list.setRows(all);
    if (!body.contains(list.el)) body.replaceChildren(list.el, detail.el);
    const keep = all.find((s) => s.jobId === memory.selected) ?? all[0];
    list.select(keep.jobId);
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
      // Thanh tiến độ + còn lại trên thẻ job
      list.progress(next.list);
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
