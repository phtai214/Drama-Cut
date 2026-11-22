// #/wizard chưa chọn phim (F13 đợt 2): hai cột. Trái: danh sách phim giàu thông tin + tìm + lọc nhanh
// (Còn thiếu chỉ tiêu · Có cảnh báo · Mở gần đây). Phải: panel xem trước phim đang chọn với gợi ý batch.
// ↑↓ chọn, Enter / "Bắt đầu BatchNN" mở bước 1; "Dùng lại cài đặt" điền nháp từ job trước rồi mở bước Chọn tập.
import { h } from '../../lib/dom.js';
import { api } from '../../lib/api.js';
import { watch } from '../../lib/watch.js';
import { navigate } from '../../router.js';
import { segmented } from '../../components/ui/segmented.js';
import { searchInput } from '../../components/ui/table-toolbar.js';
import { emptyState } from '../../components/ui/empty-state.js';
import { skeleton } from '../../components/ui/skeleton.js';
import { i18nText } from '../../components/ui/text.js';
import { setLoading } from '../../components/ui/button.js';
import { saveDraft } from '../../state/drafts.js';
import { failToast } from '../library/series-actions.js';
import { initialDraft } from './wizard-model.js';
import { draftFromRequest, filterPicker, flagCounts, pickerRows, PICK_FLAGS } from './picker-model.js';
import { pickerList } from './picker-list.js';
import { pickerPreview } from './picker-preview.js';

const memory = { query: '', flag: null, selected: null };

export function renderSeriesPicker({ series, prefs, reports, jobs }) {
  const details = new Map();
  let rows = [];

  const start = (r) => navigate('wizard', { id: r.id });
  async function reuse(r, btn) {
    setLoading(btn, true);
    try {
      const [{ job }, detail] = await Promise.all([api(`/jobs/${encodeURIComponent(r.lastJob.jobId)}`), details.get(r.id) ?? series.detail(r.id)]);
      const base = initialDraft(detail, { quota: r.quota, formats: prefs.get().exportFormats, claude: prefs.get().claudeTasks, subLangs: prefs.get().subLangs, subsClaude: prefs.get().subsClaude });
      saveDraft(r.id, draftFromRequest(base, job.request));
      start(r);
    } catch (err) {
      failToast(err);
      if (btn.isConnected) setLoading(btn, false);
    }
  }

  const preview = pickerPreview({ onStart: start, onReuse: reuse });
  // Gõ tìm làm danh sách vẽ lại: phim đang xem không đổi thì giữ panel (không chạy lại hiệu ứng)
  let shownKey = '';
  async function show(r) {
    memory.selected = r.id;
    const key = JSON.stringify([r.id, r.made, r.quota, r.lastJob, details.has(r.id)]);
    if (key === shownKey) return;
    shownKey = key;
    preview.show(r, details.get(r.id) ?? null);
    if (details.has(r.id)) return;
    try {
      details.set(r.id, await series.detail(r.id));
      if (memory.selected === r.id) {
        shownKey = JSON.stringify([r.id, r.made, r.quota, r.lastJob, true]);
        preview.show(r, details.get(r.id));
      }
    } catch (err) {
      failToast(err);
    }
  }
  const list = pickerList({ onSelect: show, onStart: start });

  const search = searchInput({ placeholderKey: 'library.search', onInput: (q) => { memory.query = q; render(); } });
  search.input.value = memory.query;
  // Lọc nhanh: một lựa chọn, bấm lại "Tất cả" để bỏ (ToggleGroup của shadcn)
  const flags = segmented({
    labelKey: 'wizard.pick.filter', size: 'sm', value: memory.flag ?? 'all',
    options: [{ value: 'all', labelKey: 'wizard.pick.flag.all' }, ...PICK_FLAGS.map((f) => ({ value: f, labelKey: `wizard.pick.flag.${f}` }))],
    onChange: (v) => { memory.flag = v === 'all' ? null : v; render(); },
  });

  const body = h('div.pick-body');
  function render() {
    const { list: all } = series.get();
    if (!all) return body.replaceChildren(skeleton({ rows: 4 }));
    rows = pickerRows(all, { recent: prefs.get().recentSeries, quotas: prefs.get().quotas, reportRows: reports?.get().rows ?? null, jobs: jobs?.get().list ?? [] });
    if (!rows.length) {
      return body.replaceChildren(emptyState({ illustration: 'library', titleKey: 'wizard.pick.emptyTitle', bodyKey: 'wizard.pick.emptyBody', actionKey: 'wizard.backToLibrary', onAction: () => navigate('library') }));
    }
    const counts = flagCounts(rows);
    flags.querySelectorAll('.segmented__item').forEach((b) => { if (b.dataset.value !== 'all') b.dataset.count = String(counts[b.dataset.value] ?? 0); });
    const shown = filterPicker(rows, memory);
    list.setRows(shown, memory.selected);
    if (!shown.length) {
      shownKey = '';
      preview.show(null);
    }
    if (!body.contains(list.el)) {
      body.replaceChildren(h('div.pick-grid', {}, [
        h('div.pick-col', {}, [h('div.pick-tools', {}, [search, flags]), list.el, i18nText('library.noMatch', 'p', { class: 'pick-none' })]),
        preview.el,
      ]));
    }
    body.querySelector('.pick-none').hidden = shown.length > 0;
  }

  const el = h('div.sheet.wizard.picker', {}, [
    h('header.sheet__head', {}, [i18nText('screens.wizard.title', 'h1', { class: 'sheet__title' })]),
    i18nText('wizard.pick.intro', 'p', { class: 'sheet__intro' }),
    body,
  ]);
  watch(series, el, (n, p) => n.list !== p.list && render());
  if (reports) watch(reports, el, (n, p) => n.rows !== p.rows && render());
  if (jobs) watch(jobs, el, (n, p) => n.list !== p.list && render());
  render();
  series.load();
  reports?.reloadSoon();
  // Vào màn: danh sách nhận bàn phím ngay (↑↓ Enter)
  requestAnimationFrame(() => list.el.isConnected && list.el.focus({ preventScroll: true }));
  return el;
}
