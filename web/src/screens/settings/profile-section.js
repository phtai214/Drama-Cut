// Hồ sơ: tên editor (dùng trong tên video export) + lối tắt sang chỉ tiêu ở Thư viện.
import { h } from '../../lib/dom.js';
import { t } from '../../lib/i18n.js';
import { navigate } from '../../router.js';
import { button } from '../../components/ui/button.js';
import { i18nText } from '../../components/ui/text.js';
import { live, liveLang, section, settingRow, textInput } from './parts.js';

// Tên editor nằm trong tên file: chỉ chữ không dấu, số, . _ -
const EDITOR_RE = /^[a-z0-9._-]*$/i;

const ddmmyy = (d = new Date()) => [d.getDate(), d.getMonth() + 1, d.getFullYear() % 100].map((n) => String(n).padStart(2, '0')).join('');
export const exportNameSample = (editor) => `video90041_hypereels_en_45s_1080x1920_${editor || 'editor'}_${ddmmyy()}.mp4`;

function editorRow(prefs) {
  const warn = i18nText('settings.profile.editorInvalid', 'p', { class: 'field__msg is-error', hidden: true });
  const sample = h('p.set-sample.mono');
  const input = textInput({
    value: prefs.get().editor,
    maxlength: 64,
    placeholder: 'trace',
    onCommit: (v) => prefs.set({ editor: v.trim() }),
  });
  input.addEventListener('input', () => {
    const ok = EDITOR_RE.test(input.value.trim());
    warn.hidden = ok;
    input.setAttribute('aria-invalid', String(!ok));
    sample.textContent = exportNameSample(input.value.trim());
  });
  warn.id = `${input.id}-warn`;
  input.setAttribute('aria-describedby', warn.id);

  const row = settingRow({
    labelKey: 'settings.profile.editor',
    hintKey: 'settings.profile.editorHint',
    control: () => h('div.set-stack', {}, [input, warn, sample]),
  });
  row.querySelector('label').htmlFor = input.id;
  live(prefs, row, ({ editor }) => {
    if (document.activeElement !== input) input.value = editor;
    sample.textContent = exportNameSample(editor);
    warn.hidden = EDITOR_RE.test(editor);
  });
  return row;
}

// Chỉ tiêu quản lý ở Thư viện (hộp thoại Thêm series, Inspector); ở đây chỉ còn lối tắt
function quotaRow(prefs) {
  const count = h('span.set-row__hint.mono');
  const row = settingRow({
    labelKey: 'settings.profile.quota',
    hintKey: 'settings.profile.quotaMoved',
    control: () => h('div.set-inline', {}, [count, button({ labelKey: 'settings.profile.openLibrary', icon: 'LibraryBig', size: 'sm', onClick: () => navigate('library') })]),
  });
  const render = () => {
    const { quotas } = prefs.get();
    count.textContent = quotas.length ? t('settings.profile.quotaCount', { n: quotas.length, total: quotas.reduce((s, q) => s + q.target, 0) }) : '';
  };
  live(prefs, row, render);
  liveLang(row, render);
  return row;
}

export function profileSection(prefs) {
  return section('settings.profile.title', 'settings.profile.desc', [editorRow(prefs), quotaRow(prefs)]);
}
