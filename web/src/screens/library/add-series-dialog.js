// Hộp thoại "Thêm series": gõ tên → gợi ý folder phim trong ~/Downloads + tên đã dùng → chọn số video → thêm.
// Có folder: quét ngay, phim vào Thư viện đủ tập. Chưa có: chỉ lưu chỉ tiêu, quét sau. Không chuyển trang.
import { h } from '../../lib/dom.js';
import { icon } from '../../lib/icons.js';
import { shortPath } from '../../lib/format.js';
import { matchScore, normalize } from '../../lib/fuzzy.js';
import { openModal } from '../../components/ui/modal.js';
import { combobox } from '../../components/ui/combobox.js';
import { button, setLoading } from '../../components/ui/button.js';
import { field } from '../../components/ui/field.js';
import { segmented } from '../../components/ui/segmented.js';
import { t } from '../../lib/i18n.js';
import { i18nText } from '../../components/ui/text.js';
import { toast } from '../../components/ui/toast.js';
import { failToast } from './series-actions.js';
import { navigate } from '../../router.js';
import { bodyRule, upsertQuota, rememberTitle, findQuota } from './quota-model.js';

const PRESETS = ['4', '6', '10'];
const MAX_SUGGEST = 8;
const MAX_ALL = 40;
const CODE_RE = /^[A-Z0-9]{1,8}$/;
// Mã như server đoán (scan/index.js guessCode): chữ đầu các từ chính, tối đa 4
const STOP = new Set(['a', 'an', 'the', 'of', 'for', 'to', 'and', 'in', 'on', 'with', 'my', 'get']);
const guessCode = (title) => normalize(title).split(' ').filter((w) => w && !STOP.has(w)).map((w) => w[0]).join('').replace(/[^a-z0-9]/g, '').toUpperCase().slice(0, 4);

// Nguồn gợi ý: folder trên máy (chưa có trong Thư viện trước) + tên đã dùng (chỉ tiêu, phim, lịch sử).
// Chưa gõ gì: chỉ hiện folder có SRT (gần như chắc là phim), folder tư liệu gom vào một dòng "Folder khác (n)".
export function suggestions(query, { folders, recent, showAll = false }) {
  const scored = [];
  const collapse = !query.trim() && !showAll;
  const hidden = collapse ? folders.filter((f) => !f.srtDir) : [];
  for (const f of folders) {
    if (hidden.includes(f)) continue;
    const s = matchScore(query, f.title, f.code);
    // Folder có SRT đi kèm gần như chắc là phim: xếp trên folder tư liệu
    if (s) scored.push({ s: s + (f.srtDir ? 5 : 0) - (f.known ? 20 : 0), it: { id: `f:${f.videoDir}`, groupKey: 'addSeries.groupFolders', title: f.title, sub: shortPath(f.videoDir), data: { folder: f } } });
  }
  const folderTitles = new Set(folders.map((f) => normalize(f.title)));
  for (const title of recent) {
    if (folderTitles.has(normalize(title))) continue;
    const s = matchScore(query, title);
    if (s) scored.push({ s: s - 1, it: { id: `r:${title}`, groupKey: 'addSeries.groupRecent', title, data: { title } } });
  }
  // Nhóm folder luôn đứng trước để danh sách không nhảy qua lại giữa hai nhóm
  scored.sort((a, b) => (a.it.groupKey === b.it.groupKey ? b.s - a.s : a.it.groupKey === 'addSeries.groupFolders' ? -1 : 1));
  const out = scored.slice(0, showAll ? MAX_ALL : MAX_SUGGEST).map((x) => x.it);
  if (hidden.length) {
    const at = out.findIndex((it) => it.groupKey !== 'addSeries.groupFolders');
    out.splice(at < 0 ? out.length : at, 0, { id: 'more', groupKey: 'addSeries.groupFolders', expand: true, title: '', data: { more: hidden.length } });
  }
  return out;
}

const folderEnd = (f) => h('span.combo__end', {}, [
  f.known ? i18nText('addSeries.inLibrary', 'span', { class: 'badge badge--outline' }) : null,
  h('span.mono', {}, String(f.episodes)), i18nText('addSeries.eps'),
]);

// opts: { title, target } khi mở từ hàng chỉ tiêu chưa có folder. onDone(key) chọn hàng vừa thêm
export async function openAddSeries(ctx, { title = '', target = 4 } = {}, onDone = () => {}) {
  const { series, prefs } = ctx;
  const state = { title, target, folder: null, code: guessCode(title), codeTouched: false, kind: 'original' };
  let folders = [];
  let showAll = false;
  const recent = () => {
    const p = prefs.get();
    const list = series.get().list ?? [];
    return [...new Set([...p.recentTitles, ...p.quotas.map((q) => q.title), ...list.map((s) => s.title).filter(Boolean)])];
  };

  // ---- Tên phim (combobox) ----
  const name = combobox({
    labelKey: 'addSeries.title', placeholderKey: 'addSeries.titlePlaceholder', value: title, emptyKey: 'addSeries.noSuggest',
    search: (q) => suggestions(q, { folders, recent: recent(), showAll }).map((it) => {
      if (it.expand) return { ...it, title: t('addSeries.moreFolders', { n: it.data.more }), end: icon('ChevronDown') };
      return it.data.folder ? { ...it, end: folderEnd(it.data.folder) } : it;
    }),
    onInput: (v) => {
      state.title = v;
      if (!state.codeTouched) setCode(guessCode(v));
      sync();
    },
    onPick: (it) => {
      if (it.expand) {
        showAll = true;
        return;
      }
      state.title = it.title;
      if (it.data.folder) state.folder = it.data.folder;
      if (!state.codeTouched) setCode(it.data.folder?.code ?? guessCode(it.title));
      if (it.data.folder?.kind) setKind(it.data.folder.kind);
      sync();
    },
  });

  // ---- Folder video ----
  const folderInfo = h('div.add-folder__info');
  const pickBtn = button({ labelKey: 'addSeries.pickFolder', icon: 'FolderOpen', size: 'sm', onClick: async () => {
    setLoading(pickBtn, true);
    try {
      const dir = await series.pickFolder('series.pickVideo');
      if (dir) {
        const f = folders.find((x) => x.videoDir === dir) ?? (await series.inspectFolder(dir));
        state.folder = f;
        if (!state.title.trim() && f.title) name.input.value = state.title = f.title;
        if (!state.codeTouched && f.code) setCode(f.code);
        if (f.kind) setKind(f.kind);
      }
      sync();
    } catch (err) {
      failToast(err);
    } finally {
      setLoading(pickBtn, false);
    }
  } });
  const clearBtn = button({ labelKey: 'addSeries.clearFolder', size: 'sm', variant: 'ghost', onClick: () => { state.folder = null; sync(); } });
  const folderBlock = h('div.field', {}, [
    i18nText('addSeries.folder', 'span', { class: 'field__label' }),
    h('div.add-folder', {}, [icon('FolderOpen'), folderInfo, h('div.add-folder__actions', {}, [pickBtn, clearBtn])]),
  ]);

  // ---- Số video ----
  const count = h('input.field__input.mono.is-numeric.add-count__input', {
    type: 'number', min: 1, max: 999, value: String(target), 'aria-labelledby': 'add-count-label',
    oninput: () => { state.target = Math.round(Number(count.value)) || 0; sync(); },
  });
  const presets = segmented({ value: PRESETS.includes(String(target)) ? String(target) : null, options: PRESETS.map((v) => ({ value: v, label: v })), onChange: (v) => { state.target = Number(v); count.value = v; sync(); } });
  const rule = h('p.field__msg.add-count__rule');
  const countBlock = h('div.field', {}, [
    i18nText('addSeries.count', 'span', { class: 'field__label', id: 'add-count-label' }),
    h('div.add-count', {}, [presets, count, i18nText('addSeries.videos', 'span', { class: 'set-unit' })]),
    rule,
  ]);

  // ---- Mã + Loại ----
  const code = field({ labelKey: 'wizard.code', value: state.code, maxlength: 8, class: 'mono', hintKey: 'wizard.codeHint', oninput: (e) => { state.codeTouched = true; state.code = e.target.value.toUpperCase(); e.target.value = state.code; sync(); } });
  const codeInput = code.querySelector('input');
  function setCode(v) {
    state.code = v;
    codeInput.value = v;
  }
  const kind = segmented({ labelKey: 'wizard.kind', value: 'original', options: [{ value: 'original', labelKey: 'series.kind.original' }, { value: 'supplied', labelKey: 'series.kind.supplied' }], onChange: (v) => { state.kind = v; } });
  const setKind = (v) => {
    state.kind = v;
    kind.setValue(v);
  };

  const notice = h('p.add-notice', { hidden: true });
  const cancel = button({ labelKey: 'addSeries.cancel', variant: 'ghost', onClick: () => modal.close() });
  const submit = button({ labelKey: 'addSeries.submitScan', variant: 'primary', icon: 'Plus', type: 'submit' });

  function sync() {
    const f = state.folder;
    folderInfo.replaceChildren(...(f
      ? [h('span.add-folder__path.mono', { title: f.videoDir }, shortPath(f.videoDir)), h('span.add-folder__meta', {}, [
        f.episodes != null ? i18nText('addSeries.folderEps', 'span', {}, { n: f.episodes }) : null,
        f.srtDir ? i18nText('addSeries.folderSrt', 'span', {}, { name: f.srtDir.split('/').pop() }) : i18nText('addSeries.folderNoSrt', 'span', { class: 'is-warn' }),
      ])]
      : [i18nText('addSeries.noFolder', 'span', { class: 'add-folder__empty' })]));
    clearBtn.hidden = !f;
    presets.setValue(PRESETS.includes(String(state.target)) ? String(state.target) : null);
    const r = bodyRule(state.target);
    rule.replaceChildren(r ? i18nText(r.key, 'span', {}, r.vars) : '');
    const existing = findQuota(prefs.get().quotas, { title: state.title });
    notice.hidden = !existing;
    if (existing) notice.replaceChildren(icon('Info'), i18nText('addSeries.exists', 'span', {}, { n: existing.target }));
    const key = f ? 'addSeries.submitScan' : existing ? 'addSeries.submitUpdate' : 'addSeries.submitQuota';
    const label = submit.querySelector('.btn__label');
    label.dataset.i18n = key;
    label.textContent = t(key);
    submit.disabled = !state.title.trim() || !(state.target >= 1 && state.target <= 999) || !CODE_RE.test(state.code || 'X');
  }

  async function save(e) {
    e.preventDefault();
    if (submit.disabled) return;
    setLoading(submit, true);
    try {
      const titleText = state.title.trim();
      let id = null;
      if (state.folder) {
        const scanned = await series.scan({ videoDir: state.folder.videoDir });
        id = scanned.id;
        const patch = { title: titleText, kind: state.kind, ...(CODE_RE.test(state.code) ? { code: state.code } : {}) };
        await series.saveMeta(id, patch);
      }
      const p = prefs.get();
      prefs.set({ quotas: upsertQuota(p.quotas, { title: titleText, target: state.target, seriesId: id }), recentTitles: rememberTitle(p.recentTitles, titleText) });
      toast(id
        ? { messageKey: 'addSeries.doneScan', messageVars: { title: titleText }, tone: 'ok', duration: 8000, action: { labelKey: 'library.createOutput', onClick: () => navigate('wizard', { id }) } }
        : { messageKey: 'addSeries.doneQuota', tone: 'ok' });
      modal.close();
      onDone(id ?? `quota:${titleText}`);
    } catch (err) {
      failToast(err);
    } finally {
      if (submit.isConnected) setLoading(submit, false);
    }
  }

  const form = h('form.add-form', { onsubmit: save }, [
    name, folderBlock, countBlock,
    h('div.add-row', {}, [h('div.add-row__code', {}, code), kind]),
    notice,
  ]);
  submit.setAttribute('form', 'add-series-form');
  form.id = 'add-series-form';

  const modal = openModal({ titleKey: 'addSeries.heading', descKey: 'addSeries.desc', body: form, footer: [cancel, submit] });
  sync();
  name.input.focus();

  // Tải gợi ý folder sau khi hộp thoại đã hiện (vài ms, không chặn gõ)
  try {
    folders = await series.folders();
    // Mở từ hàng chỉ tiêu: folder trùng tên thì chọn sẵn
    if (title && !state.folder) state.folder = folders.find((f) => normalize(f.title) === normalize(title)) ?? null;
    sync();
    if (document.activeElement === name.input) name.input.dispatchEvent(new Event('focus'));
  } catch {
    // Không có gợi ý vẫn thêm được bằng tay
  }
}
