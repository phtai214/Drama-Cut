// Danh sách chọn phần trong hộp Xuất (Trace 09/11/2026): ba nhóm Body · Creative · Hook riêng, mỗi hàng: ô tick · nhãn
// (B1 / A / B / C) · tên · độ dài; hook riêng ghi thêm creative nguồn. Mỗi nhóm có ô chọn cả nhóm + số đang chọn;
// đầu danh sách: Chọn tất cả + tổng. Tick sẵn timeline đang mở ở Studio. Phần đã có thư mục ở nơi xuất thì ghi tên
// thư mục mới (_2…) sẽ tạo, không ghi đè.
import { h } from '../../lib/dom.js';
import { t } from '../../lib/i18n.js';
import { badge } from '../../components/ui/badge.js';
import { i18nText } from '../../components/ui/text.js';
import { formatDuration } from '../../lib/format.js';

const GROUPS = ['body', 'output', 'hook'];
const tag = (p) => (p.kind === 'body' ? h('span.xp-part__body.mono', {}, p.body ?? p.name.split('_').at(-1)) : badge({ tone: p.type ?? 'queued' }));

// parts: [{ name, kind: 'body' | 'output' | 'hook', type, body, len, of }]
export function exportParts({ parts, picked, onChange }) {
  const chosen = new Set(picked);
  const all = h('input.xp-parts__all', { type: 'checkbox', 'aria-label': t('studio.export.partsAll') });
  const count = h('span.xp-parts__count.mono');
  const notes = new Map();
  const boxes = new Map();
  const groupSync = [];

  const groups = GROUPS.map((kind) => {
    const items = parts.filter((p) => p.kind === kind);
    if (!items.length) return null;
    const head = h('input', { type: 'checkbox', 'aria-label': t(`studio.export.group_${kind}`) });
    const n = h('span.xp-group__count.mono');
    head.addEventListener('change', () => {
      items.forEach((p) => (head.checked ? chosen.add(p.name) : chosen.delete(p.name)));
      sync(true);
    });
    groupSync.push(() => {
      const on = items.filter((p) => chosen.has(p.name)).length;
      head.checked = on === items.length;
      head.indeterminate = on > 0 && on < items.length;
      n.textContent = `${on}/${items.length}`;
    });
    return h('li.xp-group', { dataset: { kind } }, [
      h('label.xp-group__head', {}, [head, i18nText(`studio.export.group_${kind}`, 'span', { class: 'xp-group__title' }), n]),
      h('ul.xp-group__list', {}, items.map((p) => {
        const box = h('input', { type: 'checkbox', checked: chosen.has(p.name), onchange: () => { if (box.checked) chosen.add(p.name); else chosen.delete(p.name); sync(true); } });
        const note = h('span.xp-part__note.mono');
        notes.set(p.name, note);
        boxes.set(p.name, box);
        return h('li', {}, h('label.xp-part', { dataset: { kind: p.kind } }, [
          box,
          tag(p),
          h('span.xp-part__name', {}, [
            h('span.mono', { title: p.name }, p.name),
            p.of ? h('span.xp-part__of.mono', { title: p.of }, t('studio.export.hookOf', { name: p.of })) : null,
          ]),
          note,
          h('span.xp-part__len.mono', {}, p.len != null ? formatDuration(p.len) : '–'),
        ]));
      })),
    ]);
  }).filter(Boolean);

  function sync(notify) {
    const n = chosen.size;
    all.checked = n === parts.length;
    all.indeterminate = n > 0 && n < parts.length;
    count.textContent = t('studio.export.partsCount', { n });
    for (const [name, box] of boxes) box.checked = chosen.has(name);
    groupSync.forEach((f) => f());
    if (notify) onChange([...chosen]);
  }
  all.addEventListener('change', () => {
    chosen.clear();
    if (all.checked) parts.forEach((p) => chosen.add(p.name));
    sync(true);
  });
  sync(false);

  return {
    el: h('div.xp-parts', {}, [
      h('div.xp-parts__head', {}, [h('label.xp-parts__toggle', {}, [all, i18nText('studio.export.partsAll', 'span')]), count]),
      h('ul.xp-parts__list', {}, groups),
    ]),
    // Thư mục sẽ tạo cho từng phần: chỉ ghi khi khác tên phần (đã có → _2…)
    setTargets(targets) {
      for (const note of notes.values()) note.textContent = '';
      for (const p of targets ?? []) {
        const leaf = p.target.split('/').filter(Boolean).at(-1);
        if (leaf !== p.name && notes.has(p.name)) notes.get(p.name).textContent = `→ ${leaf}`;
      }
    },
  };
}
