// S5 · Hook Lab (#/hooks), F16: xưởng sản xuất hook. Trên: tìm + lọc Phim / Loại / Mức độ có số đếm. Trái: danh sách
// hook theo phim › batch (chip trạng thái, chấm sáng khi đang gen). Giữa: hook C mở Xưởng hook AI 5 chặng, hook A/B
// mở chi tiết hook phim. Inspector: brief, trạng thái, đã dùng, prompt, ảnh ref (F10 giữ nguyên).
import { h } from '../../lib/dom.js';
import { t } from '../../lib/i18n.js';
import { api } from '../../lib/api.js';
import { watch } from '../../lib/watch.js';
import { navigate } from '../../router.js';
import { defineShortcut } from '../../lib/shortcuts.js';
import { loadError } from '../../components/ui/alert.js';
import { emptyState } from '../../components/ui/empty-state.js';
import { skeleton } from '../../components/ui/skeleton.js';
import { toast } from '../../components/ui/toast.js';
import { setLoading } from '../../components/ui/button.js';
import { i18nText } from '../../components/ui/text.js';
import { facetedFilter, searchInput, tableToolbar } from '../../components/ui/table-toolbar.js';
import { focusStudio } from '../studio/index.js';
import { failToast } from '../library/series-actions.js';
import { createHookData } from './hook-data.js';
import { hookRail } from './hook-rail.js';
import { hookAbDetail } from './hook-ab-detail.js';
import { hookInspector } from './hook-inspector.js';
import { openRefPicker } from './ref-picker.js';
import { hookStudio } from './studio/hook-studio.js';
import { TAGS, TYPES, facetCounts, filterHooks, groupHooks, hookKey, seriesOptions, tagKey } from './hook-model.js';

// Lỗi riêng của Hook Lab có câu riêng; còn lại dùng câu chung của Thư viện
const HOOK_ERRORS = ['NOT_EXPORTED', 'BAD_TIME', 'EPISODE_NOT_FOUND', 'NOT_FOUND', 'JOB_STATE', 'HOOK_NOT_FOUND', 'HOOKS_CORRUPT'];
const hookFail = (err) => (HOOK_ERRORS.includes(err?.code) ? toast({ messageKey: `hooklab.error.${err.code}`, tone: 'err' }) : failToast(err));

// Bảng phím tắt (?): chỉ liệt kê, màn tự bắt phím (danh sách ↑↓, ô chat ⌘Enter)
defineShortcut({ id: 'hooks.select', group: 'hooks', labelKey: 'shortcuts.hooks.select', keys: ['↑', '↓'] });
defineShortcut({ id: 'hooks.send', group: 'hooks', labelKey: 'shortcuts.hooks.send', keys: ['⌘', 'Enter'] });

// Hook đang chọn + bộ lọc giữ khi quay lại màn
const memory = { selected: null, filters: { q: '', series: new Set(), types: new Set(), tags: new Set() } };

export function renderHookLab(ctx) {
  const { inspector } = ctx;
  const data = createHookData({ api });
  const filters = memory.filters;
  const live = new Set();
  let studio = null;
  // Nghe SSE chừng nào màn còn trên trang (như watch.js): bị router gỡ thì lần sự kiện kế tiếp tự hủy, kèm Xưởng
  let mounted = false;
  const onEvent = (type, fn) => {
    const off = ctx.events.on(type, (d) => {
      if (el.isConnected) mounted = true;
      else if (mounted) {
        off();
        studio?.dispose?.();
        return;
      }
      fn(d);
    });
    return off;
  };

  const rail = hookRail({ onSelect: (key) => select(key) });
  const search = searchInput({ placeholderKey: 'hooklab.search', onInput: (v) => { filters.q = v; render(); } });
  search.input.value = filters.q;
  let seriesFilter = null;
  const seriesSlot = h('span.hl-series-slot');
  const typeFilter = facetedFilter({ labelKey: 'hooklab.filter.type', options: TYPES.map((v) => ({ value: v, labelKey: `hooklab.type.${v}` })), onChange: (v) => { filters.types = v; render(); } });
  const tagFilter = facetedFilter({ labelKey: 'hooklab.filter.tag', options: TAGS.map((v) => ({ value: v, labelKey: `hooklab.tag.${tagKey(v)}` })), onChange: (v) => { filters.tags = v; render(); } });
  const toolbar = tableToolbar({
    start: [search, seriesSlot, typeFilter, tagFilter],
    end: [],
    onReset: () => {
      Object.assign(filters, { q: '', series: new Set(), types: new Set(), tags: new Set() });
      search.input.value = '';
      [seriesFilter, typeFilter, tagFilter].forEach((f) => f?.reset());
      render();
    },
  });

  const count = h('span.sheet__count.mono');
  const workspace = h('div.hl-ws');
  const layout = h('div.hl-layout', {}, [rail.el, workspace]);
  const body = h('div.hl-body', {}, skeleton({ rows: 4 }));
  const el = h('div.sheet.hooklab', {}, [
    h('header.sheet__head', {}, [i18nText('screens.hooks.title', 'h1', { class: 'sheet__title' }), count, h('a.btn.btn--primary', { href: '/hook-ai/' }, 'Hook AI ↗')]),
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

  async function copy(text, messageKey) {
    try {
      await navigator.clipboard.writeText(text);
      toast({ messageKey, tone: 'ok', duration: 2500 });
    } catch {
      toast({ messageKey: 'hooklab.copyFailed', tone: 'err' });
    }
  }

  async function withBusy(btn, fn) {
    setLoading(btn, true);
    try {
      await fn();
    } catch (err) {
      hookFail(err);
    } finally {
      if (btn.isConnected) setLoading(btn, false);
    }
  }

  async function exportRefs(hk, opts) {
    const res = await data.exportRefs(hookKey(hk), opts);
    toast({ messageKey: res.batchDir ? 'hooklab.refsExportedBatch' : 'hooklab.refsExported', messageVars: { n: res.files.length, dir: res.batchDir?.split('/').pop() ?? '' }, tone: 'ok' });
    return res;
  }

  const openStudio = (hk) => {
    focusStudio(hk.jobId, hk.output);
    navigate('studio', { id: hk.jobId });
  };

  function showInspector() {
    const hk = memory.selected && data.find(memory.selected);
    if (!hk) return inspector.setContent(null);
    const job = data.get().jobs.find((j) => j.jobId === hk.jobId);
    inspector.setContent(hookInspector(hk, job, {
      onPatch: (b) => data.patch(memory.selected, b).catch(hookFail),
      onCopy: copy,
      onPickRef: (index) => openRefPicker({ hk, index, onExport: (tt) => exportRefs(hk, { index, t: tt }).catch((err) => { hookFail(err); throw err; }) }),
      onExportRefs: (btn) => withBusy(btn, () => exportRefs(hk)),
      onWriteDocs: (btn) => withBusy(btn, async () => {
        const res = await data.writeDocs(hk.jobId);
        toast({ messageKey: 'hooklab.docsWritten', messageVars: { n: res.files.length, dir: res.dir.split('/').pop() }, tone: 'ok' });
      }),
      onOpenStudio: () => openStudio(hk),
    }, { hideSource: true, hideBrief: true }));
  }

  // Khu làm việc: chỉ dựng lại khi đổi hook (Xưởng giữ state + SSE riêng của nó)
  function showWorkspace() {
    const hk = memory.selected && data.find(memory.selected);
    if (studio?.key === memory.selected) return;
    studio?.dispose?.();
    studio = null;
    if (!hk) return workspace.replaceChildren(i18nText('hookstudio.pickHook', 'p', { class: 'hl-ws__empty' }));
    const job = data.get().jobs.find((j) => j.jobId === hk.jobId);
    if (hk.type === 'C') {
      const s = hookStudio({ hk, job, api, events: ctx.events, prefs: ctx.prefs, onCopy: copy });
      studio = { key: memory.selected, dispose: s.dispose };
      workspace.replaceChildren(s.el);
    } else {
      studio = { key: memory.selected };
      workspace.replaceChildren(hookAbDetail(hk, job, { onOpenStudio: () => openStudio(hk) }));
    }
  }

  function select(key) {
    memory.selected = key;
    render();
    rail.revealSelected();
    showWorkspace();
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
    if (!body.contains(layout)) body.replaceChildren(toolbar, layout);
    rail.render(groupHooks(shown, jobs), memory.selected, live);
  }

  // Lượt gen chạy/xong ở bất kỳ hook nào: chấm sáng trên danh sách + trạng thái hook (server tự đổi "Đang gen"/"Xong")
  onEvent('hookgen:run', (d) => {
    const key = `${d.jobId}/${d.hookId}`;
    const was = live.has(key);
    if (['uploading', 'generating', 'downloading'].includes(d.run.status)) live.add(key);
    else live.delete(key);
    if (was !== live.has(key)) {
      if (!live.has(key)) data.load();
      else render();
    }
  });
  onEvent('hookgen:exported', () => data.load());

  watch(data, el, (next, prev) => {
    if (next.hooks !== prev.hooks || next.error !== prev.error || next.loading !== prev.loading) {
      render();
      if (next.hooks !== prev.hooks) showInspector();
    }
  });

  render();
  data.load().then(() => {
    // Chưa chọn gì (hoặc hook cũ không còn): chọn hook C đầu tiên (xưởng là việc chính của màn), không có thì hook đầu
    const { hooks } = data.get();
    if (!hooks?.length) return;
    if (!(memory.selected && data.find(memory.selected))) select(hookKey(hooks.find((x) => x.type === 'C') ?? hooks[0]));
    else select(memory.selected);
  });
  el.title = t('screens.hooks.title');
  return el;
}

