// Hộp thoại Xuất trong Studio (F09): "Xuất vào … [Đổi]" như Wizard bước 4, định dạng, "Chỉ xuất hook", lỗi chặn,
// cảnh báo (câu bị cắt, đường dẫn có ký tự ngoài ASCII). Folder đã có: không ghi đè, chỉ cho xuất vào folder mới (_2…).
// Lưu hết phần đang sửa trước khi hỏi server, để thứ được xuất đúng là thứ đang thấy.
// Trace 09/11/2026: "Cả batch | Chọn phần" (xuất riêng creative / body vừa sửa; Chọn phần tick sẵn timeline đang mở), folder xuất
// chọn tự do và được nhớ theo batch (lần sau mở là đúng chỗ).
import { h } from '../../lib/dom.js';
import { t } from '../../lib/i18n.js';
import { api } from '../../lib/api.js';
import { shortPath } from '../../lib/format.js';
import { openModal } from '../../components/ui/modal.js';
import { alert } from '../../components/ui/alert.js';
import { button, setLoading } from '../../components/ui/button.js';
import { item, itemGroup } from '../../components/ui/item.js';
import { skeleton } from '../../components/ui/skeleton.js';
import { toast } from '../../components/ui/toast.js';
import { toggle } from '../../components/ui/toggle.js';
import { i18nText } from '../../components/ui/text.js';
import { icon } from '../../lib/icons.js';
import { segmented } from '../../components/ui/segmented.js';
import { exportParts } from './export-parts.js';
import { exportSubs, missingEpisodes } from './export-subs.js';

const enc = encodeURIComponent;
const MAX_ERRORS = 5;
const leaf = (dir) => dir.split('/').filter(Boolean).at(-1);
// Đường dẫn dài: giữ phần cuối (tên batch) thay vì cắt mất nó
const MAX_PATH = 48;
const outPath = (dir) => {
  const short = shortPath(dir);
  return short.length > MAX_PATH ? `…/${dir.split('/').filter(Boolean).slice(-2).join('/')}` : short;
};

// Folder xuất user chọn lần trước cho batch này (chỉ là tiện lợi: không đọc được thì như chưa chọn)
const rootKey = (jobId) => `dramacut.exportRoot.${jobId}`;
const savedRoot = (jobId) => { try { return localStorage.getItem(rootKey(jobId)); } catch { return null; } };
const saveRoot = (jobId, dir) => { try { if (dir) localStorage.setItem(rootKey(jobId), dir); else localStorage.removeItem(rootKey(jobId)); } catch { /* bỏ qua */ } };

// jobs: nghe tiến độ dịch sub (SSE subs-progress)
export function openExport({ model, flush, current = null, jobs = null }) {
  const jobId = model.job.jobId;
  const timelines = model.timelines.filter((tl) => tl.segments);
  const opts = { outRoot: savedRoot(jobId), hooksOnly: false };
  // Mặc định cả batch như trước; chuyển "Chọn phần" thì timeline đang mở ở Studio đã tick sẵn
  let scope = 'all';
  let parts = current && timelines.some((tl) => tl.name === current) ? [current] : [];
  // Chưa tick phần nào: hỏi server như cả batch (vẫn có đường dẫn / định dạng), nút Xuất khóa
  // F18: subLangs chỉ gửi khi editor đổi chip ở hộp này (không gửi = ngôn ngữ của job)
  const withSubs = (b) => (opts.subLangs ? { ...b, subLangs: opts.subLangs } : b);
  const request = () => withSubs(scope === 'parts' && parts.length ? { outRoot: opts.outRoot, parts } : scope === 'parts' ? { outRoot: opts.outRoot } : { outRoot: opts.outRoot, hooksOnly: opts.hooksOnly });
  const subs = exportSubs({ onLangs: (v) => { opts.subLangs = v; load(); } });
  let translating = false;
  const body = h('div.export', {}, skeleton({ rows: 3 }));
  const go = button({ variant: 'primary', icon: 'FolderOutput', labelKey: 'studio.export.go', onClick: () => run() });
  let state = null;
  const clipped = (model.errors ?? []).filter((e) => e.rule === 'cut-dialogue').length;
  const canHooks = model.edit?.request?.mode !== 'hooks' && model.edit?.outputs.some((o) => o.type === 'A' || o.type === 'B');

  const changeBtn = button({
    size: 'sm', icon: 'FolderOpen', labelKey: 'wizard.review.change',
    onClick: async () => {
      const res = await api('/system/pick-folder', { method: 'POST', body: { prompt: t('studio.export.pick') } }).catch(() => null);
      if (!res?.path) return;
      opts.outRoot = res.path;
      saveRoot(jobId, res.path);
      load();
    },
  });
  const resetBtn = button({ size: 'sm', variant: 'ghost', labelKey: 'wizard.review.useDefault', onClick: () => { opts.outRoot = null; saveRoot(jobId, null); load(); } });
  let picker = null;
  const scopeSeg = segmented({
    labelKey: 'studio.export.scope', value: scope,
    options: [{ value: 'all', labelKey: 'studio.export.scopeAll' }, { value: 'parts', labelKey: 'studio.export.scopeParts' }],
    onChange: (v) => { scope = v; picker = null; load(); },
  });
  const hooksToggle = canHooks ? toggle({ labelKey: 'studio.export.hooksOnly', hintKey: 'studio.export.hooksHint', onChange: (v) => { opts.hooksOnly = v; load(); } }) : null;

  function render() {
    const s = state;
    const partial = scope === 'parts';
    const none = partial && !parts.length;
    const blocked = s.errors.length > 0;
    if (partial) {
      // Body + creative theo danh sách Studio (độ dài đã dựng), hook riêng theo server (tên như chế độ Chỉ xuất hook)
      const list = [
        ...timelines.map((tl) => ({ name: tl.name, kind: tl.kind === 'body' ? 'body' : 'output', type: tl.type, body: tl.body, len: tl.len })),
        ...(s.all ?? []).filter((p) => p.kind === 'hook'),
      ];
      picker ??= exportParts({ parts: list, picked: parts, onChange: (names) => { parts = names; load(); } });
      picker.setTargets(s.parts);
    }
    body.replaceChildren(...[
      scopeSeg,
      h('div.review-out.export__out', {}, [
        i18nText(partial ? 'studio.export.partsTo' : 'wizard.review.outTo', 'span', { class: 'review-out__label' }),
        h('span.review-out__path.mono', { title: s.dir }, outPath(s.dir)),
        h('span.review-out__fmt.mono', {}, s.formats.map((f) => f.toUpperCase()).join(' + ')),
        h('div.review-out__actions', {}, [changeBtn, opts.outRoot ? resetBtn : null]),
      ]),
      partial ? picker.el : hooksToggle,
      subs.el,
      partial ? i18nText('studio.export.partsHint', 'p', { class: 'export__hint' }) : null,
      blocked ? alert({
        tone: 'err', titleKey: 'studio.export.blocked', titleVars: { n: s.errors.length },
        body: itemGroup(s.errors.slice(0, MAX_ERRORS).map((e) => item({ media: icon('CircleAlert'), tone: 'err', title: h('span.st-warn', { title: e.message }, e.message ?? e.rule) }))),
      }) : null,
      !partial && s.exists ? alert({ tone: 'warn', titleKey: 'studio.export.exists', titleVars: { name: leaf(s.dir) }, body: h('p', {}, t('studio.export.existsBody', { name: leaf(s.suggestion) })) }) : null,
      clipped && !opts.hooksOnly && !partial ? alert({ tone: 'warn', titleKey: 'studio.export.clipped', titleVars: { n: clipped } }) : null,
      s.warnings.includes('non-ascii-path') ? alert({ tone: 'warn', titleKey: 'settings.output.nonAscii' }) : null,
    ].filter(Boolean));
    subs.set(s.subLangs ?? { langs: [], missing: {}, total: 0 });
    go.disabled = blocked || none || translating;
    const gaps = missingEpisodes(s.subLangs);
    const label = partial ? t('studio.export.goParts', { n: parts.length }) : s.exists ? t('studio.export.goNew', { name: leaf(s.suggestion) }) : t('studio.export.go');
    go.querySelector('.btn__label').replaceChildren(gaps ? t('studio.export.goTranslate', { n: gaps }) : label);
  }

  async function load() {
    go.disabled = true;
    try {
      // Chưa lưu được phần đang sửa (mất kết nối, xung đột): không xuất bản trên đĩa thay cho bản đang thấy
      const saved = await flush();
      if (saved && saved !== 'saved' && saved !== 'invalid') {
        body.replaceChildren(alert({ tone: 'err', titleKey: 'studio.save.notSaved' }));
        return;
      }
      state = await api(`/results/${enc(jobId)}/export/check`, { method: 'POST', body: request() });
      render();
    } catch (err) {
      body.replaceChildren(alert({ tone: 'err', titleKey: err.code === 'OFFLINE' ? 'errors.offline' : 'studio.export.failed', body: h('p.mono', {}, err.message) }));
    }
  }

  // Dịch nốt các tập còn thiếu (một lượt cho mọi ngôn ngữ đang chọn), tiến độ qua SSE
  async function translate() {
    translating = true;
    subs.progress(0);
    const off = jobs?.onSubsProgress((p) => p.jobId === jobId && subs.progress(p.pct));
    try {
      state = { ...state, subLangs: await api(`/results/${enc(jobId)}/export/subs`, { method: 'POST', body: withSubs({}) }) };
    } finally {
      off?.();
      translating = false;
      subs.progress(null);
    }
  }

  async function run() {
    setLoading(go, true);
    try {
      const partial = scope === 'parts';
      if (missingEpisodes(state.subLangs)) {
        await translate();
        render();
      }
      const res = await api(`/results/${enc(jobId)}/export`, { method: 'POST', body: partial ? request() : { ...request(), newFolder: state.exists } });
      modal.close();
      toast({
        tone: 'ok', messageKey: partial ? 'studio.export.doneParts' : 'studio.export.done', messageVars: { n: partial ? res.parts.length : res.files.length, name: leaf(res.dir) }, duration: 10000,
        action: { labelKey: 'studio.export.reveal', onClick: () => api(`/results/${enc(jobId)}/export/reveal`, { method: 'POST', body: { dir: res.dir } }).catch(() => {}) },
      });
    } catch (err) {
      setLoading(go, false);
      // Thư mục vừa có ai tạo / lỗi mới xuất hiện: hỏi lại server cho đúng tình trạng
      if (err.code === 'EXPORT_EXISTS' || err.code === 'EXPORT_BLOCKED' || err.code === 'SUBS_MISSING') return load();
      toast({ tone: 'err', messageKey: 'studio.export.failed', message: err.message });
    }
  }

  const modal = openModal({
    titleKey: 'studio.export.title', descKey: 'studio.export.desc', width: 'lg', body,
    footer: [button({ labelKey: 'ui.cancel', onClick: () => modal.close() }), go],
  });
  load();
  return modal;
}
