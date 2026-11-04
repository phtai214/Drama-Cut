// Hộp thoại Xuất trong Studio (F09): "Xuất vào … [Đổi]" như Wizard bước 4, định dạng, "Chỉ xuất hook", lỗi chặn,
// cảnh báo (câu bị cắt, đường dẫn có ký tự ngoài ASCII). Folder đã có: không ghi đè, chỉ cho xuất vào folder mới (_2…).
// Lưu hết phần đang sửa trước khi hỏi server, để thứ được xuất đúng là thứ đang thấy.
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

const enc = encodeURIComponent;
const MAX_ERRORS = 5;
const leaf = (dir) => dir.split('/').filter(Boolean).at(-1);
// Đường dẫn dài: giữ phần cuối (tên batch) thay vì cắt mất nó
const MAX_PATH = 48;
const outPath = (dir) => {
  const short = shortPath(dir);
  return short.length > MAX_PATH ? `…/${dir.split('/').filter(Boolean).slice(-2).join('/')}` : short;
};

export function openExport({ model, flush }) {
  const jobId = model.job.jobId;
  const opts = { outRoot: null, hooksOnly: false };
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
      load();
    },
  });
  const resetBtn = button({ size: 'sm', variant: 'ghost', labelKey: 'wizard.review.useDefault', onClick: () => { opts.outRoot = null; load(); } });
  const hooksToggle = canHooks ? toggle({ labelKey: 'studio.export.hooksOnly', hintKey: 'studio.export.hooksHint', onChange: (v) => { opts.hooksOnly = v; load(); } }) : null;

  function render() {
    const s = state;
    const blocked = s.errors.length > 0;
    body.replaceChildren(...[
      h('div.review-out.export__out', {}, [
        i18nText('wizard.review.outTo', 'span', { class: 'review-out__label' }),
        h('span.review-out__path.mono', { title: s.dir }, outPath(s.dir)),
        h('span.review-out__fmt.mono', {}, s.formats.map((f) => f.toUpperCase()).join(' + ')),
        h('div.review-out__actions', {}, [changeBtn, opts.outRoot ? resetBtn : null]),
      ]),
      hooksToggle,
      blocked ? alert({
        tone: 'err', titleKey: 'studio.export.blocked', titleVars: { n: s.errors.length },
        body: itemGroup(s.errors.slice(0, MAX_ERRORS).map((e) => item({ media: icon('CircleAlert'), tone: 'err', title: h('span.st-warn', { title: e.message }, e.message ?? e.rule) }))),
      }) : null,
      s.exists ? alert({ tone: 'warn', titleKey: 'studio.export.exists', titleVars: { name: leaf(s.dir) }, body: h('p', {}, t('studio.export.existsBody', { name: leaf(s.suggestion) })) }) : null,
      clipped && !opts.hooksOnly ? alert({ tone: 'warn', titleKey: 'studio.export.clipped', titleVars: { n: clipped } }) : null,
      s.warnings.includes('non-ascii-path') ? alert({ tone: 'warn', titleKey: 'settings.output.nonAscii' }) : null,
    ].filter(Boolean));
    go.disabled = blocked;
    go.querySelector('.btn__label').replaceChildren(s.exists ? t('studio.export.goNew', { name: leaf(s.suggestion) }) : t('studio.export.go'));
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
      state = await api(`/results/${enc(jobId)}/export/check`, { method: 'POST', body: opts });
      render();
    } catch (err) {
      body.replaceChildren(alert({ tone: 'err', titleKey: err.code === 'OFFLINE' ? 'errors.offline' : 'studio.export.failed', body: h('p.mono', {}, err.message) }));
    }
  }

  async function run() {
    setLoading(go, true);
    try {
      const res = await api(`/results/${enc(jobId)}/export`, { method: 'POST', body: { ...opts, newFolder: state.exists } });
      modal.close();
      toast({
        tone: 'ok', messageKey: 'studio.export.done', messageVars: { n: res.files.length, name: leaf(res.dir) }, duration: 10000,
        action: { labelKey: 'studio.export.reveal', onClick: () => api(`/results/${enc(jobId)}/export/reveal`, { method: 'POST', body: { dir: res.dir } }).catch(() => {}) },
      });
    } catch (err) {
      setLoading(go, false);
      // Thư mục vừa có ai tạo / lỗi mới xuất hiện: hỏi lại server cho đúng tình trạng
      if (err.code === 'EXPORT_EXISTS' || err.code === 'EXPORT_BLOCKED') return load();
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
