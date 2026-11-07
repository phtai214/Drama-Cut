// S5 · Hook Lab (#/hooks): brief hook của mọi job đã có plan trên Kanban Ý tưởng → Đang gen → Xong.
// Thanh công cụ (tìm + lọc Phim / Loại / Mức độ có số đếm), Inspector chi tiết hook đang chọn.
// Trạng thái, mức độ, loại cảnh, đã dùng lưu thẳng vào hooks.json của job (F10).
import { h } from '../../lib/dom.js';
import { t } from '../../lib/i18n.js';
import { api } from '../../lib/api.js';
import { watch } from '../../lib/watch.js';
import { navigate } from '../../router.js';
import { loadError } from '../../components/ui/alert.js';
import { emptyState } from '../../components/ui/empty-state.js';
import { skeleton } from '../../components/ui/skeleton.js';
import { toast } from '../../components/ui/toast.js';
import { button, setLoading } from '../../components/ui/button.js';
import { kbd } from '../../components/ui/kbd.js';
import { openShortcutSheet } from '../../components/ui/shortcut-sheet.js';
import { celebrate } from './celebrate.js';
import { i18nText } from '../../components/ui/text.js';
import { facetedFilter, searchInput, tableToolbar } from '../../components/ui/table-toolbar.js';
import { focusStudio } from '../studio/index.js';
import { failToast } from '../library/series-actions.js';
import { createHookData } from './hook-data.js';
import { createBoard } from './board.js';
import { hookInspector } from './hook-inspector.js';
import { openRefPicker } from './ref-picker.js';
import { TAGS, TYPES, columns, facetCounts, filterHooks, fullIndex, reorder, seriesOptions, tagKey } from './hook-model.js';

// Lỗi riêng của Hook Lab có câu riêng; còn lại dùng câu chung của Thư viện
const HOOK_ERRORS = ['NOT_EXPORTED', 'BAD_TIME', 'EPISODE_NOT_FOUND', 'NOT_FOUND', 'JOB_STATE', 'HOOK_NOT_FOUND', 'HOOKS_CORRUPT'];
const hookFail = (err) => (HOOK_ERRORS.includes(err?.code) ? toast({ messageKey: `hooklab.error.${err.code}`, tone: 'err' }) : failToast(err));

// Thẻ đang chọn + bộ lọc giữ khi quay lại màn
const memory = { selected: null, filters: { q: '', series: new Set(), types: new Set(), tags: new Set() } };

export function renderHookLab(ctx) {
  const { inspector } = ctx;
  const data = createHookData({ api });
  const filters = memory.filters;

  const board = createBoard({
    onSelect: (key) => select(key),
    // Đổi cột và/hoặc vị trí: đánh số lại cột đích đang hiện (chỉ PUT thẻ đổi số), thẻ chuyển cột kèm status mới
    // col là cột đang hiện (có thể đã lọc): đặt thẻ ngay sau thẻ hiện đứng trước nó trong cột đầy đủ,
    // đánh số lại cả cột đầy đủ để thẻ đang ẩn vì bộ lọc không bị trùng số
    onMove: (key, status, index, col) => {
      const moved = data.find(key);
      const full = columns(data.get().hooks ?? [], data.get().jobs ?? [])[status];
      for (const { key: k, order } of reorder(full, key, fullIndex(full, col, key, index))) {
        patch(k, k === key && moved?.status !== status ? { status, order } : { order });
      }
    },
  });

  const search = searchInput({ placeholderKey: 'hooklab.search', onInput: (v) => { filters.q = v; render(); } });
  search.input.value = filters.q;
  let seriesFilter = null;
  const seriesSlot = h('span.hl-series-slot');
  const typeFilter = facetedFilter({ labelKey: 'hooklab.filter.type', options: TYPES.map((v) => ({ value: v, labelKey: `hooklab.type.${v}` })), onChange: (v) => { filters.types = v; render(); } });
  const tagFilter = facetedFilter({ labelKey: 'hooklab.filter.tag', options: TAGS.map((v) => ({ value: v, labelKey: `hooklab.tag.${tagKey(v)}` })), onChange: (v) => { filters.tags = v; render(); } });
  // Gợi ý phím ngay sau bộ lọc Mức độ, cách một khoảng (F13 đợt 2, thay dòng chữ ở đáy bảng)
  const keyHint = h('div.hl-keyhint', { role: 'note' }, [
    h('span.hl-keyhint__item', {}, [kbd(['⌥', '←', '→']), i18nText('hooklab.keyhint.move')]),
    h('span.hl-keyhint__item', {}, [kbd(['↑', '↓', '←', '→']), i18nText('hooklab.keyhint.select')]),
    h('span.hl-keyhint__item', {}, [kbd(['Enter']), i18nText('hooklab.keyhint.open')]),
    button({ variant: 'ghost', size: 'sm', iconOnly: true, icon: 'Keyboard', tooltipKey: 'studio.shortcuts', onClick: () => openShortcutSheet({ screen: 'hooks' }) }),
  ]);
  const toolbar = tableToolbar({
    start: [search, seriesSlot, typeFilter, tagFilter, keyHint],
    end: [],
    onReset: () => {
      Object.assign(filters, { q: '', series: new Set(), types: new Set(), tags: new Set() });
      search.input.value = '';
      [seriesFilter, typeFilter, tagFilter].forEach((f) => f?.reset());
      render();
    },
  });

  const count = h('span.sheet__count.mono');
  const body = h('div.hl-body', {}, skeleton({ rows: 4 }));
  const el = h('div.sheet.hooklab', {}, [
    h('header.sheet__head', {}, [i18nText('screens.hooks.title', 'h1', { class: 'sheet__title' }), count]),
    body,
  ]);

  // Bộ lọc Phim dựng theo danh sách phim có hook (tên phim là dữ liệu, không qua i18n)
  let seriesSig = '';
  function syncSeriesFilter(jobs) {
    const options = seriesOptions(jobs);
    const sig = JSON.stringify(options);
    if (sig === seriesSig) return;
    seriesSig = sig;
    seriesFilter = facetedFilter({ labelKey: 'hooklab.filter.series', options, onChange: (v) => { filters.series = v; render(); } });
    seriesSlot.replaceChildren(seriesFilter);
  }

  function showInspector() {
    const hk = memory.selected && data.find(memory.selected);
    if (!hk) return inspector.setContent(null);
    const job = data.get().jobs.find((j) => j.jobId === hk.jobId);
    inspector.setContent(hookInspector(hk, job, {
      onPatch: (body) => patch(memory.selected, body),
      onCopy: copy,
      onPickRef: (index) => openRefPicker({ hk, index, onExport: (tt) => exportRefs(hk, { index, t: tt }) }),
      onExportRefs: (btn) => withBusy(btn, () => exportRefs(hk)),
      onWriteDocs: (btn) => withBusy(btn, () => writeDocs(hk.jobId)),
      onOpenStudio: () => {
        focusStudio(hk.jobId, hk.output);
        navigate('studio', { id: hk.jobId });
      },
    }));
  }

  async function withBusy(btn, fn) {
    setLoading(btn, true);
    try {
      await fn();
    } finally {
      if (btn.isConnected) setLoading(btn, false);
    }
  }

  async function copy(text, messageKey) {
    try {
      await navigator.clipboard.writeText(text);
      toast({ messageKey, tone: 'ok', duration: 2500 });
    } catch {
      toast({ messageKey: 'hooklab.copyFailed', tone: 'err' });
    }
  }

  async function patch(key, body) {
    const hk = data.find(key);
    const was = hk?.status ?? 'idea';
    try {
      await data.patch(key, body);
      // Vừa vào cột Xong (kéo thả, ⌥→ hoặc Inspector) và đã lưu: ăn mừng
      if (body.status === 'done' && was !== 'done') celebrate(hk?.output ?? key, { area: el.closest('.shell__main') ?? el, petsOn: ctx.prefs.get().sidebarPet });
    } catch (err) {
      hookFail(err);
    }
  }

  async function exportRefs(hk, opts) {
    try {
      const res = await data.exportRefs(`${hk.jobId}/${hk.hookId}`, opts);
      toast({ messageKey: res.batchDir ? 'hooklab.refsExportedBatch' : 'hooklab.refsExported', messageVars: { n: res.files.length, dir: res.batchDir?.split('/').pop() ?? '' }, tone: 'ok' });
    } catch (err) {
      hookFail(err);
      throw err;
    }
  }

  async function writeDocs(jobId) {
    try {
      const res = await data.writeDocs(jobId);
      toast({ messageKey: 'hooklab.docsWritten', messageVars: { n: res.files.length, dir: res.dir.split('/').pop() }, tone: 'ok' });
    } catch (err) {
      hookFail(err);
    }
  }

  function select(key) {
    memory.selected = key;
    render();
    showInspector();
  }

  function render() {
    const { jobs, hooks, loading, error } = data.get();
    if (error && !hooks) return body.replaceChildren(loadError(() => data.load()));
    if (!hooks) return body.replaceChildren(loading ? skeleton({ rows: 4 }) : '');
    count.textContent = String(hooks.length);
    if (!hooks.length) {
      inspector.setContent(null);
      return body.replaceChildren(emptyState({ illustration: 'hooks', titleKey: 'screens.hooks.emptyTitle', bodyKey: 'screens.hooks.emptyBody', actionKey: 'screens.hooks.emptyAction', actionIcon: 'CirclePlus', onAction: () => navigate('wizard') }));
    }
    syncSeriesFilter(jobs);
    const shown = filterHooks(hooks, jobs, filters);
    const counts = facetCounts(hooks, jobs, filters);
    seriesFilter.setCounts(counts.series);
    typeFilter.setCounts(counts.types);
    tagFilter.setCounts(counts.tags);
    const filtering = Boolean(filters.q || filters.series.size || filters.types.size || filters.tags.size);
    toolbar.setState({ filtering, shown: shown.length, total: hooks.length });
    if (!body.contains(board.el)) body.replaceChildren(toolbar, board.el);
    board.render(columns(shown, jobs), memory.selected);
    if (filtering && !shown.length) board.el.dataset.empty = 'true';
    else delete board.el.dataset.empty;
  }

  watch(data, el, (next, prev) => {
    if (next.hooks !== prev.hooks || next.error !== prev.error || next.loading !== prev.loading) {
      render();
      if (next.hooks !== prev.hooks) showInspector();
    }
  });
  render();
  data.load().then(() => {
    // Chưa chọn gì (hoặc thẻ cũ không còn): chọn thẻ đầu để Inspector có nội dung
    const { hooks } = data.get();
    if (hooks?.length && !(memory.selected && data.find(memory.selected))) select(`${hooks[0].jobId}/${hooks[0].hookId}`);
  });
  el.title = t('screens.hooks.title');
  return el;
}
