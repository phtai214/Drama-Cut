// Tab "Đoạn": đoạn đang chọn trên timeline: tập nguồn, In / Out / độ dài (TC nguồn), nhích ±1 / ±10 frame,
// cắt tại playhead, xóa, chèn đoạn, đổi hook. Chưa chọn đoạn thì hướng dẫn chọn.
import { h } from '../../lib/dom.js';
import { button } from '../../components/ui/button.js';
import { badge } from '../../components/ui/badge.js';
import { i18nText } from '../../components/ui/text.js';
import { formatDuration } from '../../lib/format.js';
import { pieceView, tc } from './studio-model.js';

const NUDGES = [-10, -1, 1, 10];

function edgeRow(labelKey, value, edge, actions) {
  return h('div.st-seg__row', {}, [
    i18nText(labelKey, 'span', { class: 'st-seg__key' }),
    h('span.st-seg__tc.mono', {}, value),
    h('div.st-seg__nudge', { role: 'group' }, NUDGES.map((n) => button({
      variant: 'ghost', size: 'sm', label: n > 0 ? `+${n}` : String(n), class: 'mono',
      tooltipKey: `studio.seg.nudge${edge === 'in' ? 'In' : 'Out'}${n > 0 ? 'Plus' : 'Minus'}${Math.abs(n)}`,
      onClick: () => actions.nudge(edge, n),
    }))),
  ]);
}

export function segmentPanel({ tl, index, actions }) {
  const seg = index >= 0 && actions ? pieceView(tl, index) : null;
  if (!seg) {
    return h('div.st-seg.is-empty', {}, [
      i18nText('studio.seg.none', 'p', { class: 'st-panel__muted' }),
      actions ? h('div.st-seg__actions', {}, [
        button({ variant: 'secondary', size: 'sm', icon: 'Plus', labelKey: 'studio.seg.insert', onClick: () => actions.openAdd() }),
      ]) : null,
    ]);
  }
  const cf = seg.cfps;
  const isHook = seg.part === 'hook';
  return h('div.st-seg', {}, [
    h('div.st-seg__head', {}, [
      isHook ? badge({ tone: tl.type ?? 'A' }) : h('span.st-tag.mono', {}, tl.body ?? 'B'),
      h('span.st-seg__label.mono', {}, seg.label),
      i18nText(isHook ? 'studio.part.hook' : 'studio.part.body', 'span', { class: 'st-panel__muted' }),
      h('span.st-seg__rec.mono', {}, `${formatDuration(seg.recIn)} → ${formatDuration(seg.recOut)}`),
    ]),
    h('div.st-seg__rows', {}, [
      edgeRow('studio.seg.in', tc(seg.fa, cf), 'in', actions),
      edgeRow('studio.seg.out', tc(seg.fb, cf), 'out', actions),
      h('div.st-seg__row', {}, [
        i18nText('studio.seg.len', 'span', { class: 'st-seg__key' }),
        h('span.st-seg__tc.mono', {}, `${(seg.srcOut - seg.srcIn).toFixed(2)}s · ${seg.fb - seg.fa}f`),
      ]),
    ]),
    h('div.st-seg__actions', {}, [
      button({ variant: 'secondary', size: 'sm', icon: 'Scissors', labelKey: 'studio.seg.cut', onClick: () => actions.cut() }),
      button({ variant: 'secondary', size: 'sm', icon: 'Plus', labelKey: 'studio.seg.insert', onClick: () => actions.openAdd() }),
      isHook && tl.kind === 'output' ? button({ variant: 'secondary', size: 'sm', icon: 'Replace', labelKey: 'studio.seg.replaceHook', onClick: () => actions.openHook(tl) }) : null,
      button({ variant: 'ghost', size: 'sm', icon: 'Trash2', labelKey: 'studio.seg.remove', class: 'st-seg__remove', onClick: () => actions.remove() }),
    ]),
  ]);
}
