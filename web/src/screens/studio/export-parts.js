// Danh sách chọn phần trong hộp Xuất (Trace 09/11/2026): mỗi timeline một hàng: ô tick · nhãn (B1 / A / B / C) · tên ·
// độ dài; tick sẵn timeline đang mở ở Studio. Đầu danh sách: Chọn tất cả + số phần đang chọn. Phần đã có thư mục ở nơi
// xuất thì ghi tên thư mục mới (_2…) sẽ tạo, không ghi đè.
import { h } from '../../lib/dom.js';
import { t } from '../../lib/i18n.js';
import { badge } from '../../components/ui/badge.js';
import { i18nText } from '../../components/ui/text.js';
import { formatDuration } from '../../lib/format.js';

const tag = (tl) => (tl.kind === 'body' ? h('span.xp-part__body.mono', {}, tl.body ?? tl.name.split('_').at(-1)) : badge({ tone: tl.type ?? 'queued' }));

export function exportParts({ timelines, picked, onChange }) {
  const chosen = new Set(picked);
  const all = h('input.xp-parts__all', { type: 'checkbox', 'aria-label': t('studio.export.partsAll') });
  const count = h('span.xp-parts__count.mono');
  const rows = new Map();
  const list = h('ul.xp-parts__list', {}, timelines.map((tl) => {
    const box = h('input', { type: 'checkbox', checked: chosen.has(tl.name), onchange: () => { if (box.checked) chosen.add(tl.name); else chosen.delete(tl.name); sync(true); } });
    const note = h('span.xp-part__note.mono');
    rows.set(tl.name, { note });
    return h('li', {}, h('label.xp-part', { dataset: { kind: tl.kind } }, [
      box,
      tag(tl),
      h('span.xp-part__name.mono', { title: tl.name }, tl.name),
      note,
      h('span.xp-part__len.mono', {}, tl.len != null ? formatDuration(tl.len) : '–'),
    ]));
  }));

  function sync(notify) {
    const n = chosen.size;
    all.checked = n === timelines.length;
    all.indeterminate = n > 0 && n < timelines.length;
    count.textContent = t('studio.export.partsCount', { n });
    if (notify) onChange([...chosen]);
  }
  all.addEventListener('change', () => {
    const boxes = list.querySelectorAll('input[type=checkbox]');
    chosen.clear();
    if (all.checked) timelines.forEach((tl) => chosen.add(tl.name));
    boxes.forEach((b, i) => { b.checked = chosen.has(timelines[i].name); });
    sync(true);
  });
  sync(false);

  return {
    el: h('div.xp-parts', {}, [
      h('div.xp-parts__head', {}, [h('label.xp-parts__toggle', {}, [all, i18nText('studio.export.partsAll', 'span')]), count]),
      list,
    ]),
    // Thư mục sẽ tạo cho từng phần: chỉ ghi khi khác tên phần (đã có → _2…)
    setTargets(parts) {
      for (const { note } of rows.values()) note.textContent = '';
      for (const p of parts ?? []) {
        const leaf = p.target.split('/').filter(Boolean).at(-1);
        if (leaf !== p.name && rows.has(p.name)) rows.get(p.name).note.textContent = `→ ${leaf}`;
      }
    },
  };
}
