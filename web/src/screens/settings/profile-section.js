// Hồ sơ: tên editor (dùng trong tên video export) và chỉ tiêu theo phim.
import { h } from '../../lib/dom.js';
import { t } from '../../lib/i18n.js';
import { button } from '../../components/ui/button.js';
import { i18nText } from '../../components/ui/text.js';
import { live, section, settingRow, textInput } from './parts.js';

// Tên editor nằm trong tên file: chỉ chữ không dấu, số, . _ -
const EDITOR_RE = /^[a-z0-9._-]*$/i;
const QUOTA_MAX = 999;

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

function quotaTable(prefs) {
  const body = h('tbody');
  const table = h('table.set-table.set-quota', {}, [
    h('thead', {}, h('tr', {}, [
      i18nText('settings.profile.quotaSeries', 'th', { scope: 'col' }),
      i18nText('settings.profile.quotaTarget', 'th', { scope: 'col', class: 'is-num' }),
      h('th', { scope: 'col', class: 'is-action' }, i18nText('settings.profile.quotaActions', 'span', { class: 'visually-hidden' })),
    ])),
    body,
  ]);

  // Đọc lại cả bảng mỗi lần một ô đổi; hàng thiếu tên bị bỏ, số kẹp trong 1–999
  // seriesId (gắn ở Thư viện) giữ nguyên khi sửa tên/số
  const readRows = () => [...body.querySelectorAll('tr[data-row]')].map((tr) => ({
    title: tr.querySelector('.set-quota__title').value.trim(),
    target: Math.min(QUOTA_MAX, Math.max(1, Math.round(Number(tr.querySelector('.set-quota__target').value) || 1))),
    ...(tr.dataset.seriesId ? { seriesId: tr.dataset.seriesId } : {}),
  })).filter((q) => q.title);
  const commit = () => prefs.set({ quotas: readRows() });

  const row = (q) => h('tr', { dataset: q.seriesId ? { row: '', seriesId: q.seriesId } : { row: '' } }, [
    h('td', {}, textInput({ value: q.title, class: 'set-quota__title', maxlength: 200, 'aria-label': t('settings.profile.quotaSeries'), onCommit: commit })),
    h('td.is-num', {}, textInput({ value: q.target, type: 'number', mono: true, min: 1, max: QUOTA_MAX, class: 'set-quota__target', 'aria-label': t('settings.profile.quotaTarget'), onCommit: commit })),
    h('td.is-action', {}, button({
      variant: 'ghost', size: 'sm', iconOnly: true, icon: 'Trash2', tooltipKey: 'settings.profile.quotaRemove',
      onClick: (e) => {
        e.currentTarget.closest('tr').remove();
        if (!body.querySelector('tr[data-row]')) body.replaceChildren(empty());
        commit();
      },
    })),
  ]);

  const empty = () => h('tr.set-table__empty', {}, h('td', { colspan: 3 }, i18nText('settings.profile.quotaEmpty')));

  const add = button({
    labelKey: 'settings.profile.quotaAdd', icon: 'Plus', size: 'sm',
    onClick: () => {
      body.querySelector('.set-table__empty')?.remove();
      const tr = row({ title: '', target: 1 });
      body.append(tr);
      tr.querySelector('input').focus();
    },
  });

  const wrap = h('div.set-stack', {}, [table, h('div', {}, add)]);
  live(prefs, wrap, ({ quotas }, prev) => {
    if (prev && prev.quotas === quotas) return;
    // Bảng đang hiện đúng dữ liệu này (vừa commit từ chính nó) → không dựng lại, giữ ô đang gõ
    if (prev && JSON.stringify(readRows()) === JSON.stringify(quotas)) return;
    body.replaceChildren(...(quotas.length ? quotas.map((q) => row(q)) : [empty()]));
  });
  return wrap;
}

export function profileSection(prefs) {
  return section('settings.profile.title', 'settings.profile.desc', [
    editorRow(prefs),
    h('div.set-block', {}, [
      h('div.set-row__text', {}, [
        i18nText('settings.profile.quota', 'h3', { class: 'set-row__label' }),
        i18nText('settings.profile.quotaHint', 'p', { class: 'set-row__hint' }),
      ]),
      quotaTable(prefs),
    ]),
  ]);
}
