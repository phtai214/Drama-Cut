// Xuất: thư mục ghi batch (mặc định ~/Downloads/claude_output) và định dạng timeline + sub.
// Đổi thư mục gửi thẳng lên server (không qua hàng đợi lưu) vì server phải tạo và kiểm ghi được trước khi nhận.
import { h } from '../../lib/dom.js';
import { t } from '../../lib/i18n.js';
import { api } from '../../lib/api.js';
import { button, setLoading } from '../../components/ui/button.js';
import { toast } from '../../components/ui/toast.js';
import { i18nText } from '../../components/ui/text.js';
import { live, section, settingRow } from './parts.js';
import { stepper } from '../../components/ui/stepper.js';
import { langChips } from '../../components/subs/lang-chips.js';
import { LANG_CODES, MAX_CHARS } from '../../../../server/src/services/subs/langs.js';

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

// Ba định dạng là một nhóm nút bật/tắt (shadcn ToggleGroup nhiều lựa chọn); giải thích từng định dạng nằm trong tooltip
function formatsRow(prefs) {
  const chips = Object.fromEntries(FORMATS.map((f) => {
    const chip = h('button.set-chip', {
      type: 'button',
      'aria-pressed': 'false',
      // Nhóm nằm sát mép phải: tooltip canh mép phải để không đẩy trang cuộn ngang
      dataset: { tip: t(`settings.output.${f}Hint`), tipSide: 'left', i18nAttr: `data-tip:settings.output.${f}Hint` },
      onclick: () => {
        const cur = prefs.get().exportFormats;
        const on = !cur.includes(f);
        prefs.set({ exportFormats: FORMATS.filter((x) => (x === f ? on : cur.includes(x))) });
      },
    }, [h('span.set-chip__check', { 'aria-hidden': 'true' }), i18nText(`settings.output.${f}`)]);
    return [f, chip];
  }));
  const row = settingRow({
    labelKey: 'settings.output.formats',
    hintKey: 'settings.output.formatsHint',
    control: () => h('div.set-chips', { role: 'group' }, FORMATS.map((f) => chips[f])),
  });
  live(prefs, row, ({ exportFormats }) => {
    for (const f of FORMATS) {
      chips[f].setAttribute('aria-pressed', String(exportFormats.includes(f)));
      // Luôn giữ ít nhất một timeline: XML hoặc EDL cuối cùng không tắt được
      chips[f].disabled = TIMELINE.includes(f) && exportFormats.includes(f) && exportFormats.filter((x) => TIMELINE.includes(x)).length === 1;
    }
  });
  return row;
}

// F18: ngôn ngữ sub dịch mặc định + ký tự mỗi dòng từng ngôn ngữ (một hàng stepper nhỏ, nhãn là đuôi file)
function subLangsRow(prefs) {
  const chips = langChips({ value: prefs.get().subLangs, labelKey: 'settings.output.subLangs', onChange: (subLangs) => prefs.set({ subLangs }) });
  const row = settingRow({ labelKey: 'settings.output.subLangs', hintKey: 'settings.output.subLangsHint', control: () => chips });
  live(prefs, row, ({ subLangs }) => chips.setValue(subLangs));
  return row;
}

function maxCharsRow(prefs) {
  const steppers = LANG_CODES.map((l) => stepper({
    labelKey: `subs.suffix.${l}`, value: prefs.get().subMaxChars[l], ...MAX_CHARS,
    onChange: (n) => prefs.set({ subMaxChars: { ...prefs.get().subMaxChars, [l]: n } }),
  }));
  return settingRow({ labelKey: 'settings.output.maxChars', hintKey: 'settings.output.maxCharsHint', control: () => h('div.set-steppers', {}, steppers) });
}

export function outputSection(prefs) {
  return section('settings.output.title', 'settings.output.desc', [folderRow(prefs), formatsRow(prefs), subLangsRow(prefs), maxCharsRow(prefs)]);
}
