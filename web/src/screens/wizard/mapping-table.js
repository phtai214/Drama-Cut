// Bước 1 · bảng ghép tập ↔ video ↔ SRT. Ô có vấn đề tô vàng đúng ô đó (fps, SRT, nhãn), rê chuột hiện lý do.
// Sửa nhãn (ô chữ), SRT (menu), nhánh phụ (ô tick) → on.save([{ file, … }]) lưu ngay.
import { h } from '../../lib/dom.js';
import { icon } from '../../lib/icons.js';
import { t } from '../../lib/i18n.js';
import { formatDuration, formatFps, cacheUrl } from '../../lib/format.js';
import { dataTable } from '../../components/ui/data-table.js';
import { menuSelect } from '../../components/ui/menu-select.js';
import { i18nText } from '../../components/ui/text.js';
import { toast } from '../../components/ui/toast.js';

const LABEL_RE = /^E\d{1,4}(\.\d{1,2})?$/;
// Ô nào chịu cảnh báo nào
const CELL_WARN = {
  label: ['dup-number', 'unlabeled'],
  dur: ['probe-failed'],
  fps: ['fps-differs', 'fps-realtime'],
  srt: ['srt-too-long', 'name-mismatch', 'no-srt'],
};
const firstWarn = (ep, cell) => CELL_WARN[cell].find((w) => ep.warn.includes(w));
const warnClass = (cell) => (ep) => (firstWarn(ep, cell) ? 'map-warn' : '');

// Tooltip giải thích ô vàng (chữ không có biến, chi tiết nằm ở Inspector)
function tip(node, ep, cell) {
  const w = firstWarn(ep, cell);
  if (!w) return node;
  node.dataset.tip = t(`series.warnTip.${w}`);
  node.dataset.i18nAttr = `data-tip:series.warnTip.${w}`;
  return node;
}

function labelInput(ep, save) {
  const input = h('input.field__input.mono.map-label', {
    value: ep.label ?? '', placeholder: '?', maxlength: 8, spellcheck: 'false', autocomplete: 'off',
    'aria-label': t('wizard.col.label'), dataset: { i18nAttr: 'aria-label:wizard.col.label' },
    onclick: (e) => e.stopPropagation(),
    onkeydown: (e) => e.key === 'Enter' && input.blur(),
    onchange: () => {
      const v = input.value.trim().toUpperCase();
      if (v === (ep.label ?? '')) return;
      if (v && !LABEL_RE.test(v)) {
        input.value = ep.label ?? '';
        return toast({ messageKey: 'wizard.labelInvalid', tone: 'warn' });
      }
      save([{ file: ep.file, label: v || null }]);
    },
  });
  return tip(input, ep, 'label');
}

function srtMenu(ep, series, save) {
  const NONE = '';
  const used = new Map(series.episodes.filter((e) => e.srt && e.file !== ep.file).map((e) => [e.srt, e.label]));
  const options = [{ value: NONE, labelKey: 'wizard.noSrt' }, ...series.srtFiles.map((s) => ({ value: s.file, label: s.file, short: used.get(s.file) ?? '' }))];
  const menu = menuSelect({ variant: 'field', value: ep.srt ?? NONE, options, onChange: (v) => save([{ file: ep.file, srt: v || null }]) });
  menu.classList.add('map-srt');
  menu.addEventListener('click', (e) => e.stopPropagation());
  return tip(menu, ep, 'srt');
}

function branchBox(ep, save) {
  return h('input.map-branch', {
    type: 'checkbox', checked: ep.branch,
    'aria-label': t('wizard.branchAria', { label: ep.label ?? ep.file }),
    onclick: (e) => e.stopPropagation(),
    onchange: (e) => save([{ file: ep.file, branch: e.target.checked }]),
  });
}

function statusCell(ep) {
  if (ep.branch) return h('span.map-status.is-muted', {}, [icon('GitBranch'), i18nText('series.branch', 'span', { class: 'map-status__text' })]);
  if (!ep.warn.length) return h('span.map-status.is-ok', {}, icon('Check'));
  return h('span.map-status.is-warn', {}, [
    icon('TriangleAlert'),
    i18nText(`series.warn.${ep.warn[0]}`, 'span', { class: 'map-status__text' }),
    ep.warn.length > 1 ? h('span.mono', {}, ` +${ep.warn.length - 1}`) : null,
  ]);
}

export function mappingTable({ onSelect, save }) {
  let series = null;
  const thumb = (ep) => {
    const url = cacheUrl(series.videoDir, ep.thumb);
    return url ? h('img.map-thumb', { src: url, alt: '', loading: 'lazy' }) : h('span.map-thumb.is-empty');
  };
  const table = dataTable({
    labelKey: 'wizard.tableLabel',
    class: 'map-table',
    getKey: (ep) => ep.file,
    onSelect,
    columns: [
      { id: 'thumb', width: '40px', class: 'is-opt', render: thumb },
      { id: 'label', labelKey: 'wizard.col.label', width: '88px', class: warnClass('label'), render: (ep) => labelInput(ep, save) },
      { id: 'file', labelKey: 'wizard.col.file', class: 'is-grow', render: (ep) => h('span.mono.map-file', { title: ep.file }, ep.file) },
      { id: 'dur', labelKey: 'wizard.col.duration', align: 'end', class: warnClass('dur'), render: (ep) => tip(h('span.mono', {}, formatDuration(ep.dur)), ep, 'dur') },
      { id: 'fps', labelKey: 'wizard.col.fps', align: 'end', class: warnClass('fps'), render: (ep) => tip(h('span.mono', {}, formatFps(ep.fps)), ep, 'fps') },
      // F20: phim sub cứng không ghép SRT
      { id: 'srt', labelKey: 'wizard.col.srt', width: '160px', class: warnClass('srt'), render: (ep) => (series.subSource === 'burned' ? i18nText('wizard.subSource.burned', 'span', { class: 'map-burned' }) : srtMenu(ep, series, save)) },
      { id: 'branch', labelKey: 'wizard.col.branch', width: '72px', render: (ep) => branchBox(ep, save) },
      { id: 'status', labelKey: 'wizard.col.status', align: 'end', render: statusCell },
    ],
  });
  return {
    el: table.el,
    set(next) {
      series = next;
      table.setRows(next.episodes);
    },
    select: (file) => table.select(file, { notify: false }),
  };
}
