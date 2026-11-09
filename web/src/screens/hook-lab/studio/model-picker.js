// Chọn model Higgsfield (F16): nút hiện model đang chọn; popover có ô tìm, nhóm "Đề xuất cho hook" rồi theo hãng,
// mỗi model ghi độ phân giải cao nhất, thời lượng, có nhận ảnh ref không. ↑↓ chọn, Enter dùng, Esc đóng.
import { h, nextId } from '../../../lib/dom.js';
import { t } from '../../../lib/i18n.js';
import { icon } from '../../../lib/icons.js';
import { anchorBelow } from '../../../lib/popover.js';
import { i18nText } from '../../../components/ui/text.js';
import { modelsOf } from '../../../../../server/src/services/hookgen/catalog.js';

const fold = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
// Tìm theo từng từ: "kling 3" khớp "Kling v3.0", "Kling 3.0 Turbo" (mỗi từ phải có trong tên / hãng / mã)
export function matchModel(m, query) {
  const words = fold(query).split(/\s+/).filter(Boolean);
  const hay = fold(`${m.name} ${m.provider} ${m.id.replace(/_/g, ' ')}`);
  return words.every((w) => hay.includes(w));
}

export function modelFacts(m) {
  const facts = [];
  if (m.res) facts.push(m.res.options.at(-1).label);
  if (m.durations) facts.push(m.durations.options ? `${m.durations.options.join('/')}s` : `${m.durations.min}–${m.durations.max}s`);
  if (m.kind === 'image' ? m.refRole : m.refRole) facts.push(t('hookstudio.gen.acceptsRefs'));
  return facts;
}

export function modelPicker({ kind, value, onChange }) {
  const id = nextId('mp');
  const models = modelsOf(kind);
  let current = value;
  const label = h('span.mp__value');
  const trigger = h('button.mp__trigger', { type: 'button', popovertarget: id, 'aria-haspopup': 'listbox', 'aria-expanded': 'false', 'aria-label': t('hookstudio.gen.model') }, [label, icon('ChevronDown')]);
  const search = h('input.mp__search', { type: 'search', placeholder: t('hookstudio.gen.searchModel'), 'aria-label': t('hookstudio.gen.searchModel'), autocomplete: 'off' });
  const list = h('div.mp__list', { role: 'listbox', 'aria-label': t('hookstudio.gen.model') });
  const panel = h('div.mp.popover-glass', { id, popover: 'auto' }, [h('div.mp__head', {}, [icon('Search'), search]), list]);
  anchorBelow(panel, trigger, { align: 'start' });
  panel.addEventListener('beforetoggle', () => { panel.style.minWidth = `${Math.max(360, trigger.offsetWidth)}px`; });

  const paintLabel = () => {
    const m = models.find((x) => x.id === current);
    label.replaceChildren(h('strong', {}, m?.name ?? current), m ? h('span.mp__provider', {}, m.provider) : null, m ? h('span.mp__facts.mono', {}, modelFacts(m).join(' · ')) : null);
  };

  function option(m) {
    return h('button.mp__opt', { type: 'button', role: 'option', 'aria-selected': String(m.id === current), dataset: { id: m.id }, onclick: () => choose(m.id) }, [
      h('span.mp__name', {}, [h('strong', {}, m.name), m.unlim ? i18nText('hookstudio.gen.unlim', 'span', { class: 'mp__tag', title: t('hookstudio.gen.unlimHint') }) : null]),
      h('span.mp__meta', {}, [h('span', {}, m.provider), h('span.mono', {}, modelFacts(m).join(' · '))]),
      m.id === current ? icon('Check') : null,
    ]);
  }

  function paintList() {
    const q = search.value.trim();
    const hit = models.filter((m) => !q || matchModel(m, q));
    const groups = [];
    const rec = hit.filter((m) => m.recommended);
    if (rec.length && !q) groups.push([t('hookstudio.gen.recommended'), rec]);
    const rest = q ? hit : hit.filter((m) => !m.recommended);
    for (const p of [...new Set(rest.map((m) => m.provider))]) groups.push([p || '—', rest.filter((m) => m.provider === p)]);
    list.replaceChildren(...(hit.length
      ? groups.map(([name, ms]) => h('div.mp__group', { role: 'group', 'aria-label': name }, [h('div.mp__group-head', {}, [h('span', {}, name), h('span.mono', {}, String(ms.length))]), ...ms.map(option)]))
      : [i18nText('hookstudio.gen.noModel', 'p', { class: 'mp__empty' })]));
  }

  function choose(next) {
    panel.hidePopover();
    trigger.focus();
    if (next === current) return;
    current = next;
    paintLabel();
    onChange(next);
  }

  search.addEventListener('input', paintList);
  // Xóa ô tìm khi đóng (không xóa lúc mở: gõ nhanh ngay sau khi mở không bị mất chữ)
  panel.addEventListener('toggle', (e) => {
    if (e.newState !== 'open') { search.value = ''; return; }
    paintList();
    search.focus();
    list.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'center' });
  });
  panel.addEventListener('keydown', (e) => {
    const opts = [...list.querySelectorAll('.mp__opt')];
    const i = opts.indexOf(document.activeElement);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      opts[Math.max(0, Math.min(opts.length - 1, i < 0 ? 0 : i + (e.key === 'ArrowDown' ? 1 : -1)))]?.focus();
    } else if (e.key === 'Enter' && document.activeElement === search && opts[0]) {
      e.preventDefault();
      choose(opts[0].dataset.id);
    }
  });
  paintLabel();
  return h('div.mp-field', {}, [trigger, panel]);
}
