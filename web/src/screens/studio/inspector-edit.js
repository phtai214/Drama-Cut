// Phần sửa trong Inspector của Studio (F09): lỗi validator của timeline/đoạn (kèm "Sửa tên" cho luật name-eps),
// đổi body B1/B2, đổi hook, thêm đoạn; với đoạn đang chọn: xóa, cắt, cảnh báo body dùng chung đổi N creative.
import { h } from '../../lib/dom.js';
import { icon } from '../../lib/icons.js';
import { alert } from '../../components/ui/alert.js';
import { button } from '../../components/ui/button.js';
import { item, itemGroup } from '../../components/ui/item.js';
import { kbd } from '../../components/ui/kbd.js';
import { segmented } from '../../components/ui/segmented.js';
import { i18nText } from '../../components/ui/text.js';
import { isBlocking, pathKey } from './edit-errors.js';
import { qaSection } from './qa-section.js';

const section = (key, children, end) => h('section.lib-insp__section', {}, [
  h('div.lib-insp__section-head', {}, [i18nText(key, 'h4'), end != null ? h('span.mono', {}, String(end)) : null]),
  ...children,
]);

function errorList(errors, ed) {
  if (!errors.length) return i18nText('studio.insp.noWarnings', 'p', { class: 'lib-insp__muted' });
  return itemGroup(errors.map((e) => item({
    media: icon(isBlocking(e) ? 'CircleAlert' : 'TriangleAlert'),
    tone: isBlocking(e) ? 'err' : 'warn',
    title: h('span.st-warn', { title: e.message }, e.message ?? e.rule),
    end: e.rule === 'name-eps' ? button({ size: 'sm', variant: 'ghost', labelKey: 'studio.edit.fixNames', onClick: () => ed.fixNames() }) : null,
  })));
}

// Lỗi + cảnh báo của timeline (thay cho result.errors cũ khi đang sửa), rồi QA điểm cắt
export function timelineErrorSection(tl, ed) {
  const errs = ed.errorsFor(tl);
  return [
    section('studio.insp.warnings', [errorList(errs, ed)], errs.length || null),
    qaSection(ed.jobId(), ed.fps(), ed.qaFor(tl), { onSeek: ed.seek }),
  ];
}

export function timelineEditSection(model, tl, ed) {
  const edit = ed.edit;
  const out = edit.outputs.find((o) => o.name === tl.name);
  // Body theo loại hook (09/11/2026): creative chỉ đổi sang body cùng loại; job cũ (body không có loại) đổi tự do
  const typeOf = new Map((edit.request?.bodies ?? []).filter((b) => b.type).map((b) => [b.name, b.type]));
  const bodies = Object.keys(edit.bodies).filter((b) => !out || !typeOf.size || typeOf.get(b) === out.type);
  const rows = [];
  if (out && bodies.length > 1) {
    rows.push(h('div.st-edit-row', {}, [
      i18nText('studio.edit.body', 'span', { class: 'st-edit-row__label' }),
      segmented({ size: 'sm', value: out.body, options: bodies.map((b) => ({ value: b, label: b })), onChange: (b) => ed.setBody(tl, b) }),
    ]));
  }
  const tools = [
    out?.body || tl.kind === 'body' ? button({ size: 'sm', icon: 'Plus', labelKey: 'studio.edit.add', onClick: () => ed.openAdd() }) : null,
    out && (out.type === 'A' || out.type === 'B') ? button({ size: 'sm', icon: 'Replace', labelKey: 'studio.edit.changeHook', onClick: () => ed.openHook(tl) }) : null,
  ].filter(Boolean);
  if (tools.length) rows.push(h('div.st-edit-tools', {}, tools));
  const shared = tl.kind === 'body' ? edit.outputs.filter((o) => o.body === tl.body).length : 0;
  return section('studio.edit.title', [
    shared ? alert({ tone: 'info', titleKey: 'studio.edit.sharedBody', titleVars: { n: shared, body: tl.body } }) : null,
    ...rows,
  ]);
}

export function pieceEditSection(model, tl, seg, ed) {
  const affected = ed.affected(seg);
  const key = pathKey(seg.path);
  const errs = ed.errorsFor(tl).filter((e) => (e.path ?? '').startsWith(key));
  const hook = seg.part === 'hook';
  return section('studio.edit.title', [
    affected.length > 1 ? alert({ tone: 'info', titleKey: 'studio.edit.affects', titleVars: { n: affected.length }, body: h('p.mono.st-affected', {}, affected.join(' · ')) }) : null,
    h('div.st-edit-tools', {}, [
      button({ size: 'sm', icon: 'Scissors', labelKey: 'studio.edit.cut', onClick: () => ed.cut() }),
      button({ size: 'sm', variant: 'danger', icon: 'Trash2', labelKey: 'studio.edit.remove', onClick: () => ed.remove() }),
      hook ? button({ size: 'sm', icon: 'Replace', labelKey: 'studio.edit.changeHook', onClick: () => ed.openHook(tl) }) : null,
    ]),
    h('p.st-edit-hint', {}, [kbd(['⌥']), i18nText('studio.edit.altHint', 'span')]),
    errs.length ? errorList(errs, ed) : null,
  ]);
}
