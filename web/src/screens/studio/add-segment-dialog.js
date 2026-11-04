// Hộp thoại Thêm đoạn (F09): chọn tập (chỉ tập trong khoảng body, không làm tập đi lùi), kéo IN/OUT trên dải
// contact sheet (nấc 1s), khi chèn thì bám shot + không cắt câu. Chèn sau đoạn body đang chọn hoặc cuối body.
import { h } from '../../lib/dom.js';
import { t } from '../../lib/i18n.js';
import { formatDuration } from '../../lib/format.js';
import { openModal } from '../../components/ui/modal.js';
import { button } from '../../components/ui/button.js';
import { menuSelect } from '../../components/ui/menu-select.js';
import { rangeDual } from '../../components/ui/range-dual.js';
import { alert } from '../../components/ui/alert.js';
import { i18nText } from '../../components/ui/text.js';
import { mediaUrl } from './studio-data.js';
import { cueAcross, toFrameSec } from './edit-model.js';
import { insertChoices, snapRange } from './insert-model.js';
import { clock, fpsOf, sheetCell, SHEET, tc } from './studio-model.js';

const THUMBS = 14;
const THUMB_H = 72;
const DEFAULT_LEN = 10;

function strip(ep) {
  const scale = THUMB_H / SHEET.h;
  return h('div.add-strip', {}, Array.from({ length: THUMBS }, (_, k) => {
    const cell = sheetCell(ep.sheets, ((k + 0.5) / THUMBS) * ep.dur);
    const style = cell ? {
      backgroundImage: `url("${mediaUrl(cell.file)}")`,
      backgroundSize: `${SHEET.w * SHEET.cols * scale}px ${SHEET.h * SHEET.rows * scale}px`,
      backgroundPosition: `${-cell.col * SHEET.w * scale}px ${-cell.row * SHEET.h * scale}px`,
    } : {};
    return h('span.add-strip__cell', { style });
  }));
}

export function openAddSegment({ model, edit, timeline, selectedPath, onInsert }) {
  const choices = insertChoices(model, edit, timeline, selectedPath).filter((c) => c.allowed);
  const body = h('div.add-seg');
  let ep = null;
  let range = null;
  // Cùng tập với đoạn trước: IN không được lùi trước OUT của đoạn đó (tập chỉ đi tới)
  let minIn = 0;
  let maxOut = Infinity;
  const insertBtn = button({ variant: 'primary', labelKey: 'studio.add.insert', icon: 'Plus', onClick: () => insert() });
  const readout = h('dl.add-seg__readout');

  const cfps = () => fpsOf(model.plan.clips[ep.file]?.fps ?? ep.fps ?? model.plan.fps);
  function snapped() {
    const seg = snapRange(ep, Math.max(range[0], minIn), Math.min(range[1] + 1, maxOut), cfps());
    if (seg[1] < minIn) seg[1] = toFrameSec(minIn, cfps());
    if (seg[2] > maxOut) seg[2] = toFrameSec(maxOut, cfps());
    return seg;
  }

  function renderReadout() {
    const [, a, b] = snapped();
    const f = cfps();
    // Câu đầu tiên nằm trong khoảng: editor đọc để biết đoạn mở bằng câu gì
    const firstLine = ep.cues?.find((c) => c.e > a + 0.05 && c.s < b)?.t.replace(/\n/g, ' ');
    readout.replaceChildren(
      h('div', {}, [i18nText('studio.add.in', 'dt'), h('dd.mono', {}, tc(Math.round(a * f), f))]),
      h('div', {}, [i18nText('studio.add.out', 'dt'), h('dd.mono', {}, tc(Math.round(b * f), f))]),
      h('div', {}, [i18nText('studio.insp.length', 'dt'), h('dd.mono', {}, formatDuration(b - a))]),
      h('div.add-seg__cue', {}, [i18nText('studio.add.firstLine', 'dt'), h('dd', { title: firstLine ?? '' }, firstLine ?? '–')]),
    );
    insertBtn.disabled = b - a < 0.5 || Boolean(cueAcross(ep.cues, a) || cueAcross(ep.cues, b));
  }

  function pick(file) {
    const c = choices.find((x) => x.file === file);
    ep = model.episodes[c.label];
    const n = Math.max(2, Math.ceil(ep.dur));
    minIn = c.start;
    maxOut = c.end;
    const a = Math.min(Math.ceil(c.start), n - 2);
    range = [a, Math.min(n - 1, a + DEFAULT_LEN)];
    const rd = rangeDual({
      count: n, value: range, labelKey: 'studio.add.range', format: (i) => clock(i),
      onInput: (v) => { range = v; renderReadout(); },
      onChange: (v) => { range = v; renderReadout(); },
    });
    body.replaceChildren(
      h('div.add-seg__head', {}, [select, h('span.add-seg__dur.mono', {}, formatDuration(ep.dur))]),
      h('div.add-seg__track', {}, [strip(ep), rd]),
      readout,
      i18nText('studio.add.snapNote', 'p', { class: 'add-seg__note' }),
    );
    renderReadout();
  }

  const select = choices.length ? menuSelect({
    labelKey: 'studio.add.episode', variant: 'field', align: 'start',
    options: choices.map((c) => ({ value: c.file, label: `${c.label} · ${clock(c.dur)}` })),
    value: choices[0].file,
    onChange: pick,
  }) : null;

  function insert() {
    onInsert(snapped());
    modal.close();
  }

  const modal = openModal({
    titleKey: 'studio.add.title', descKey: 'studio.add.desc', width: 'lg', body,
    footer: [button({ labelKey: 'ui.cancel', onClick: () => modal.close() }), choices.length ? insertBtn : null],
  });
  if (choices.length) pick(choices[0].file);
  else body.replaceChildren(alert({ tone: 'warn', titleKey: 'studio.add.none', body: h('p', {}, t('studio.add.noneBody')) }));
  return modal;
}
