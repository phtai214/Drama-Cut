// Tab Đặt tên export: chọn folder Output → bảng xem trước (tên cũ → tên mới, thời lượng ffprobe, ID tăng dần,
// xung đột) → nút "Đổi tên N file" → toast có Hoàn tác. Lịch sử các lần đổi bên dưới, hoàn tác từng lần.
import { h } from '../../lib/dom.js';
import { t } from '../../lib/i18n.js';
import { api } from '../../lib/api.js';
import { icon } from '../../lib/icons.js';
import { shortPath, formatDate } from '../../lib/format.js';
import { getLang } from '../../lib/i18n.js';
import { alert } from '../../components/ui/alert.js';
import { button, setLoading } from '../../components/ui/button.js';
import { dataTable } from '../../components/ui/data-table.js';
import { emptyState } from '../../components/ui/empty-state.js';
import { item, itemGroup } from '../../components/ui/item.js';
import { menuSelect } from '../../components/ui/menu-select.js';
import { skeleton } from '../../components/ui/skeleton.js';
import { toast } from '../../components/ui/toast.js';
import { i18nText } from '../../components/ui/text.js';
import { failToast } from '../library/series-actions.js';
import { entryRange, guessSeries, idRange, summarize } from './rename-model.js';

// Folder + phim + ID đang dùng giữ khi chuyển tab / quay lại màn
// startId chỉ gửi khi user tự gõ (typed); không thì server dùng bộ đếm hiện tại (hai cửa sổ không cấp trùng ID)
const memory = { dir: null, seriesId: null, startId: null, typed: false };
const RENAME_ERRORS = ['NO_EDITOR', 'NO_START_ID', 'START_ID_USED', 'DIR_NOT_FOUND', 'PREVIEW_STALE', 'RENAME_NOT_FOUND', 'ALREADY_UNDONE'];
const fail = (err) => (RENAME_ERRORS.includes(err?.code) ? toast({ messageKey: `reports.rename.error.${err.code}`, messageVars: { next: err.body?.next ?? '' }, tone: 'err' }) : failToast(err));

const STATUS_CELL = {
  ok: () => i18nText('reports.rename.status.ok', 'span', { class: 'rp-state rp-state--delivered' }),
  conflict: () => h('span.rp-warn', {}, [icon('TriangleAlert', { size: 14 }), i18nText('reports.rename.status.conflict')]),
  error: () => h('span.rp-warn', {}, [icon('TriangleAlert', { size: 14 }), i18nText('reports.rename.status.error')]),
  named: () => i18nText('reports.rename.status.named', 'span', { class: 'rp-state rp-state--pending' }),
};

const COLUMNS = [
  { id: 'from', labelKey: 'reports.rename.col.from', width: '34%', render: (i) => h('span.rp-file', { title: i.file }, i.file) },
  { id: 'to', labelKey: 'reports.rename.col.to', render: (i) => (i.to ? h('span.rp-file.mono', { title: i.to, dataset: i.status === 'ok' ? {} : { dim: 'true' } }, i.to) : '–') },
  { id: 'secs', labelKey: 'reports.rename.col.secs', align: 'end', width: '88px', class: () => 'rp-col-mono', render: (i) => (i.secs != null ? `${i.secs}s` : '–') },
  { id: 'id', labelKey: 'reports.rename.col.id', align: 'end', width: '80px', class: () => 'rp-col-mono', render: (i) => (i.id != null ? String(i.id) : '–') },
  { id: 'status', labelKey: 'reports.rename.col.status', width: '136px', render: (i) => STATUS_CELL[i.status]() },
];

export function renameTab({ series, prefs, onChanged }) {
  let preview = null;
  let busy = false;
  const dirText = h('span.rp-pick__path.mono');
  const pickBtn = button({ labelKey: 'reports.rename.pick', icon: 'FolderOpen', onClick: () => pick() });
  const seriesSlot = h('span.rp-field');
  const startInput = h('input.field__input.mono.is-numeric.rp-start', {
    type: 'number', min: 1, inputmode: 'numeric', 'aria-label': t('reports.rename.startId'), dataset: { i18nAttr: 'aria-label:reports.rename.startId' },
    onchange: () => {
      const n = Math.round(Number(startInput.value));
      memory.startId = n >= 1 ? n : null;
      memory.typed = Boolean(memory.startId);
      load();
    },
    onkeydown: (e) => e.key === 'Enter' && startInput.blur(),
  });
  const editorText = h('span.mono');
  const form = h('div.rp-form', {}, [
    h('div.rp-pick', {}, [i18nText('reports.rename.folder', 'span', { class: 'rp-form__label' }), dirText, pickBtn]),
    h('label.rp-field', {}, [i18nText('reports.rename.series', 'span', { class: 'rp-form__label' }), seriesSlot]),
    h('label.rp-field', {}, [i18nText('reports.rename.startId', 'span', { class: 'rp-form__label' }), startInput]),
    h('span.rp-field', {}, [i18nText('reports.rename.editor', 'span', { class: 'rp-form__label' }), editorText, h('a.rp-link', { href: '#/settings' }, i18nText('reports.rename.editorEdit'))]),
  ]);

  const table = dataTable({ columns: COLUMNS, getKey: (i) => i.file, labelKey: 'reports.tabs.rename', class: 'rp-table rp-rename-table' });
  const summary = h('p.rp-summary');
  const previewBox = h('div.rp-preview');
  const history = h('section.rp-history');
  const el = h('div.rp-tab.rp-rename', {}, [form, previewBox, history]);

  function seriesMenu() {
    const list = (series.get().list ?? []).filter((s) => s.id);
    seriesSlot.replaceChildren(menuSelect({
      ariaKey: 'reports.rename.series', variant: 'field', align: 'start', value: memory.seriesId ?? '',
      options: [{ value: '', labelKey: 'reports.rename.noSeries' }, ...list.map((s) => ({ value: s.id, label: s.title }))],
      onChange: (v) => { memory.seriesId = v || null; load(); },
    }));
  }

  async function pick() {
    try {
      const res = await api('/system/pick-folder', { method: 'POST', body: { prompt: t('reports.rename.pickPrompt') } });
      if (!res.path) return;
      memory.dir = res.path;
      memory.seriesId = guessSeries(series.get().list, res.path) ?? memory.seriesId;
      seriesMenu();
      load();
    } catch (err) {
      failToast(err);
    }
  }

  async function load() {
    dirText.textContent = memory.dir ? shortPath(memory.dir) : t('reports.rename.noFolder');
    dirText.title = memory.dir ?? '';
    editorText.textContent = prefs.get().editor || '–';
    if (!memory.dir) {
      previewBox.replaceChildren(emptyState({ illustration: 'reports', titleKey: 'reports.rename.emptyTitle', bodyKey: 'reports.rename.emptyBody', actionKey: 'reports.rename.pick', actionIcon: 'FolderOpen', onAction: pick }));
      return;
    }
    previewBox.replaceChildren(skeleton({ rows: 4 }));
    try {
      preview = await api('/exports/rename/preview', { method: 'POST', body: { dir: memory.dir, seriesId: memory.seriesId, ...(memory.typed ? { startId: memory.startId } : {}) } });
      memory.startId = preview.startId;
      startInput.value = String(preview.startId);
      startInput.removeAttribute('aria-invalid');
      renderPreview();
    } catch (err) {
      preview = null;
      if (err.code === 'NO_START_ID' || err.code === 'START_ID_USED') {
        startInput.setAttribute('aria-invalid', 'true');
        startInput.focus();
      }
      previewBox.replaceChildren(alert({ tone: ['NO_START_ID', 'START_ID_USED', 'NO_EDITOR'].includes(err.code) ? 'warn' : 'err', titleKey: RENAME_ERRORS.includes(err.code) ? `reports.rename.error.${err.code}` : 'errors.offline', titleVars: { next: err.body?.next ?? '' } }));
    }
  }

  function renderPreview() {
    const { counts, first, last } = summarize(preview.items);
    table.setRows(preview.items, { empty: i18nText('reports.rename.noVideos', 'p', { class: 'rp-empty-row' }) });
    summary.replaceChildren(...['ok', 'conflict', 'error', 'named'].filter((k) => counts[k]).flatMap((k, i) => [
      ...(i ? [' · '] : []), i18nText(`reports.rename.count.${k}`, 'span', { class: k === 'ok' ? null : 'rp-muted' }, { n: counts[k], range: idRange(first, last) }),
    ]));
    // Số file nằm trong nhãn nút: dựng lại nút mỗi lần (i18n dịch lại nhãn có biến khi đổi ngôn ngữ)
    const applyBtn = h('span', {}, i18nText('reports.rename.applyN', 'span', {}, { n: counts.ok }));
    const btn = button({ label: applyBtn, variant: 'primary', icon: 'Check', disabled: !counts.ok || busy, class: 'rp-apply', onClick: (e) => apply(e.currentTarget) });
    previewBox.replaceChildren(h('div.rp-scroll', {}, table.el), h('div.rp-actions', {}, [summary, btn]));
  }

  async function apply(btn) {
    if (!preview || busy) return;
    busy = true;
    setLoading(btn, true);
    try {
      const res = await api('/exports/rename', { method: 'POST', body: { dir: memory.dir, ...(memory.typed ? { startId: memory.startId } : {}), token: preview.token, seriesId: memory.seriesId } });
      Object.assign(memory, { startId: null, typed: false });
      if (res.warnings?.includes('bible-failed')) toast({ messageKey: 'reports.rename.bibleFailed', tone: 'warn' });
      if (res.entry) {
        toast({
          messageKey: res.failed.length ? 'reports.rename.donePartial' : 'reports.rename.done',
          messageVars: { n: res.entry.items.length, failed: res.failed.length }, tone: res.failed.length ? 'warn' : 'ok', duration: 10000,
          action: { labelKey: 'reports.rename.undo', onClick: () => undo(res.entry.id) },
        });
      }
      onChanged?.();
    } catch (err) {
      fail(err);
    } finally {
      busy = false;
      if (btn.isConnected) setLoading(btn, false);
      await load();
      await loadHistory();
    }
  }

  async function undo(id, btn) {
    if (btn) setLoading(btn, true);
    try {
      const res = await api(`/exports/renames/${encodeURIComponent(id)}/undo`, { method: 'POST' });
      toast({ messageKey: res.failed.length ? 'reports.rename.undonePartial' : 'reports.rename.undone', messageVars: { n: res.restored, failed: res.failed.length }, tone: res.failed.length ? 'warn' : 'ok' });
      Object.assign(memory, { startId: null, typed: false });
    } catch (err) {
      fail(err);
    } finally {
      await load();
      await loadHistory();
    }
  }

  async function loadHistory() {
    const list = await api('/exports/renames').then((r) => r.renames, () => []);
    const head = h('div.rp-section-head', {}, [i18nText('reports.rename.history', 'h2'), h('span.mono.rp-muted', {}, String(list.length))]);
    if (!list.length) return history.replaceChildren(head, i18nText('reports.rename.historyEmpty', 'p', { class: 'rp-muted' }));
    history.replaceChildren(head, itemGroup(list.slice(0, 20).map((e) => item({
      media: icon(e.undoneAt ? 'Undo2' : 'FolderOutput'),
      title: h('span', {}, [h('span.mono', {}, entryRange(e)), ' · ', h('span', { title: e.dir }, shortPath(e.dir))]),
      description: h('span', {}, [formatDate(e.at, getLang()), ' · ', i18nText('reports.rename.files', 'span', {}, { n: e.items.length }), ...(e.undoneAt ? [' · ', i18nText('reports.rename.undoneTag')] : [])]),
      end: e.undoneAt ? null : h('span.rp-row-actions', {}, [
        button({ variant: 'ghost', size: 'sm', icon: 'FolderOpen', iconOnly: true, tooltipKey: 'reports.rename.reveal', onClick: () => api(`/exports/renames/${encodeURIComponent(e.id)}/reveal`, { method: 'POST' }).catch(failToast) }),
        button({ variant: 'ghost', size: 'sm', icon: 'Undo2', labelKey: 'reports.rename.undo', onClick: (ev) => undo(e.id, ev.currentTarget) }),
      ]),
    }))));
  }

  seriesMenu();
  load();
  loadHistory();
  return { el, render: () => {} };
}
