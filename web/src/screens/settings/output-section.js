// Xuất: thư mục ghi batch (mặc định ~/Downloads/claude_output) và định dạng timeline + sub.
// Đổi thư mục gửi thẳng lên server (không qua hàng đợi lưu) vì server phải tạo và kiểm ghi được trước khi nhận.
import { h } from '../../lib/dom.js';
import { t } from '../../lib/i18n.js';
import { api } from '../../lib/api.js';
import { button, setLoading } from '../../components/ui/button.js';
import { toggle } from '../../components/ui/toggle.js';
import { toast } from '../../components/ui/toast.js';
import { i18nText } from '../../components/ui/text.js';
import { live, section, settingRow } from './parts.js';

const FORMATS = ['xml', 'edl', 'srt'];
const TIMELINE = ['xml', 'edl'];
// Premiere lỗi khi import XML từ đường dẫn có emoji/chữ Hàn
const hasNonAscii = (p) => [...p].some((ch) => ch.codePointAt(0) > 127);

function folderRow(prefs) {
  const value = h('p.set-path-value.mono');
  const warn = i18nText('settings.output.nonAscii', 'p', { class: 'field__msg is-warn', hidden: true });
  const error = i18nText('settings.output.notWritable', 'p', { class: 'field__msg is-error', hidden: true, role: 'alert' });

  const change = button({
    labelKey: 'settings.output.change', icon: 'FolderOpen', size: 'sm',
    onClick: async () => {
      setLoading(change, true);
      try {
        const picked = await api('/system/pick-folder', { method: 'POST', body: { prompt: t('settings.output.pickPrompt') } });
        if (picked.canceled || !picked.path) return;
        const saved = await api('/settings', { method: 'PUT', body: { outputRoot: picked.path } });
        error.hidden = true;
        prefs.set({ outputRoot: saved.outputRoot });
      } catch (err) {
        if (err.body?.reason === 'notWritable') error.hidden = false;
        else toast({ messageKey: 'settings.output.failed', tone: 'warn' });
      } finally {
        setLoading(change, false);
      }
    },
  });
  const reveal = button({
    labelKey: 'settings.output.reveal', icon: 'ExternalLink', size: 'sm', variant: 'ghost',
    onClick: () => api('/system/reveal', { method: 'POST' }).catch(() => toast({ messageKey: 'settings.output.failed', tone: 'warn' })),
  });

  const row = settingRow({
    labelKey: 'settings.output.folder',
    hintKey: 'settings.output.folderHint',
    wide: true,
    control: () => h('div.set-stack', {}, [value, h('div.set-inline', {}, [change, reveal]), warn, error]),
  });
  live(prefs, row, ({ outputRoot }) => {
    value.textContent = outputRoot;
    warn.hidden = !hasNonAscii(outputRoot);
  });
  return row;
}

function formatsRow(prefs) {
  const toggles = {};
  const apply = (formats) => {
    for (const f of FORMATS) {
      toggles[f].setValue(formats.includes(f));
      // Luôn giữ ít nhất một timeline: XML hoặc EDL cuối cùng không tắt được
      const sw = toggles[f].querySelector('[role="switch"]');
      sw.disabled = TIMELINE.includes(f) && formats.includes(f) && formats.filter((x) => TIMELINE.includes(x)).length === 1;
    }
  };
  for (const f of FORMATS) {
    toggles[f] = toggle({
      labelKey: `settings.output.${f}`,
      hintKey: `settings.output.${f}Hint`,
      checked: prefs.get().exportFormats.includes(f),
      onChange: (on) => {
        const cur = prefs.get().exportFormats;
        prefs.set({ exportFormats: FORMATS.filter((x) => (x === f ? on : cur.includes(x))) });
      },
    });
  }
  const row = h('div.set-block', {}, [
    h('div.set-row__text', {}, [
      i18nText('settings.output.formats', 'h3', { class: 'set-row__label' }),
      i18nText('settings.output.formatsHint', 'p', { class: 'set-row__hint' }),
    ]),
    h('div.set-formats', {}, FORMATS.map((f) => toggles[f])),
  ]);
  live(prefs, row, ({ exportFormats }) => apply(exportFormats));
  return row;
}

export function outputSection(prefs) {
  return section('settings.output.title', 'settings.output.desc', [folderRow(prefs), formatsRow(prefs)]);
}
