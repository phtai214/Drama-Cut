// Danh sách phim ở trang chọn phim (mẫu Item/ItemGroup shadcn): poster · tên + mã · chỉ tiêu có thanh · cảnh báo ·
// batch kế tiếp · mở lần cuối. Listbox: ↑↓ chọn (panel bên phải đổi theo), Enter / bấm đúp bắt đầu.
import { h } from '../../lib/dom.js';
import { getLang, t } from '../../lib/i18n.js';
import { icon } from '../../lib/icons.js';
import { cacheUrl, formatAgo, formatDuration } from '../../lib/format.js';
import { i18nText } from '../../components/ui/text.js';

function row(r, selected) {
  const pct = r.quota ? Math.min(100, Math.round(((r.made ?? 0) / r.quota) * 100)) : null;
  return h('li.pick-row', { role: 'option', id: `pick-${r.id}`, 'aria-selected': String(selected), tabindex: '-1', dataset: { id: r.id } }, [
    r.poster ? h('img.pick-row__poster', { src: cacheUrl(r.videoDir, r.poster), alt: '', loading: 'lazy' }) : h('span.pick-row__poster.is-empty', {}, icon('Clapperboard')),
    h('div.pick-row__main', {}, [
      h('div.pick-row__title', {}, [h('span', { title: r.title }, r.title), r.warnings ? h('span.pick-row__warn', { title: t('library.col.warnings') }, [icon('TriangleAlert'), h('span.mono', {}, r.warnings)]) : null]),
      h('div.pick-row__meta', {}, [h('span.mono', {}, r.code), ' · ', i18nText(`series.kind.${r.kind}`), ' · ', i18nText('library.episodeCount', 'span', {}, { n: r.episodes }), ' · ', h('span.mono', {}, formatDuration(r.totalDur))]),
      pct != null
        ? h('div.pick-row__quota', { dataset: pct >= 100 ? { full: 'true' } : {} }, [h('span.pick-row__bar', { 'aria-hidden': 'true' }, h('i', { style: { inlineSize: `${pct}%` } })), h('span.mono', {}, `${r.made ?? 0}/${r.quota}`)])
        : i18nText('library.dash.noQuota', 'span', { class: 'pick-row__muted' }),
    ]),
    h('div.pick-row__end', {}, [
      h('span.pick-row__batch.mono', {}, r.nextBatchName),
      h('span.pick-row__muted', { title: r.openedAt ?? '' }, r.openedAt ? formatAgo(r.openedAt, getLang()) : t('wizard.pick.never')),
    ]),
  ]);
}

// onSelect(row) khi đổi hàng, onStart(row) khi Enter / bấm đúp
export function pickerList({ onSelect, onStart }) {
  let rows = [];
  let current = null;
  const el = h('ul.pick-list', { role: 'listbox', tabindex: '0', 'aria-label': t('wizard.pick.tableLabel'), dataset: { i18nAttr: 'aria-label:wizard.pick.tableLabel' } });

  function select(id, { notify = true, focus = false } = {}) {
    current = id;
    el.querySelectorAll('.pick-row').forEach((li) => li.setAttribute('aria-selected', String(li.dataset.id === id)));
    el.setAttribute('aria-activedescendant', id ? `pick-${id}` : '');
    const li = el.querySelector(`.pick-row[data-id="${CSS.escape(id ?? '')}"]`);
    li?.scrollIntoView({ block: 'nearest' });
    if (focus) el.focus();
    const r = rows.find((x) => x.id === id);
    if (notify && r) onSelect(r);
  }

  el.addEventListener('click', (e) => {
    const id = e.target.closest('.pick-row')?.dataset.id;
    if (id) select(id);
  });
  el.addEventListener('dblclick', (e) => {
    const r = rows.find((x) => x.id === e.target.closest('.pick-row')?.dataset.id);
    if (r) onStart(r);
  });
  el.addEventListener('keydown', (e) => {
    const i = rows.findIndex((r) => r.id === current);
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (step) {
      e.preventDefault();
      const next = rows[Math.max(0, Math.min(rows.length - 1, i + step))];
      if (next) select(next.id);
    } else if (e.key === 'Enter' && rows[i]) {
      e.preventDefault();
      onStart(rows[i]);
    }
  });

  return {
    el,
    get current() {
      return current;
    },
    setRows(next, keepId) {
      rows = next;
      const id = next.some((r) => r.id === keepId) ? keepId : next[0]?.id ?? null;
      el.replaceChildren(...next.map((r) => row(r, r.id === id)));
      select(id);
    },
  };
}
