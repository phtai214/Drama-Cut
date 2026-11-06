// Mục Chỉ tiêu cuối sidebar: tổng tuần + mỗi phim một hàng (tên, số mono, thanh mảnh 4px).
// Số đã làm = creative đã giao (Báo cáo, F11); bấm mở tab Thống kê. Rail thu gọn: chỉ còn vòng tổng.
import { h } from '../../lib/dom.js';
import { icon } from '../../lib/icons.js';
import { toHash } from '../../router.js';
import { quotaDone } from '../../state/reports.js';
import { i18nText } from '../ui/text.js';

// Tổng của các phim đã biết số (hàm thuần): done chặn ở target để phim làm dư không bù cho phim thiếu
export function quotaTotals(items) {
  const known = items.filter((i) => i.done != null);
  const target = items.reduce((s, i) => s + i.target, 0);
  const done = known.reduce((s, i) => s + Math.min(i.done, i.target), 0);
  return { done, target, pct: target ? Math.round((done / target) * 100) : 0, known: known.length > 0 };
}

// SVG phải tạo bằng chuỗi (h() tạo phần tử HTML, không vẽ được <circle>)
function ring(pct) {
  const r = 9;
  const c = 2 * Math.PI * r;
  const wrap = document.createElement('span');
  wrap.innerHTML = `<svg class="side__ring" viewBox="0 0 24 24" aria-hidden="true"><circle class="side__ring-track" cx="12" cy="12" r="${r}"/>`
    + `<circle class="side__ring-fill" cx="12" cy="12" r="${r}" stroke-dasharray="${((c * pct) / 100).toFixed(2)} ${c.toFixed(2)}"/></svg>`;
  return wrap.firstChild;
}

export function createQuota(prefs, reports) {
  const head = h('div.side__quota-head');
  const body = h('div');
  const ringEl = h('a.side__quota-ring', { href: toHash('reports', { id: 'stats' }) });
  const el = h('section.side__quota', {}, [head, body]);

  const row = (item) => {
    const full = item.done != null && item.done >= item.target;
    const pct = item.done == null ? 0 : Math.min(100, Math.round((item.done / item.target) * 100));
    return h('li', {}, h('a.side__quota-row', { href: toHash('reports', { id: 'stats' }), dataset: full ? { full: 'true' } : {} }, [
      h('span.side__quota-name', { title: item.title }, item.title),
      h('span.side__quota-count.mono', {}, [full ? icon('Check', { size: 12 }) : null, `${item.done ?? '–'}/${item.target}`]),
      h('span.side__quota-bar', { 'aria-hidden': 'true' }, h('i', { style: { inlineSize: `${pct}%` } })),
    ]));
  };

  function sync() {
    const { quotas } = prefs.get();
    const rows = reports?.get().rows ?? null;
    const items = quotas.map((q) => ({ title: q.title, target: q.target, done: quotaDone(rows, q) }));
    const total = quotaTotals(items);
    head.replaceChildren(
      i18nText('shell.quotaTitle', 'h2', { class: 'side__quota-title' }),
      items.length && total.known ? h('span.side__quota-total.mono', {}, `${total.done}/${total.target} · ${total.pct}%`) : '',
    );
    body.replaceChildren(items.length
      ? h('ul.side__quota-list', {}, items.map(row))
      : i18nText('shell.quotaEmpty', 'a', { class: 'side__quota-empty', href: toHash('settings') }));
    ringEl.replaceChildren(ring(total.pct), h('span.side__quota-ring-label', {}, `${total.pct}%`));
    ringEl.dataset.label = `${total.done}/${total.target}`;
    ringEl.hidden = !items.length;
  }

  sync();
  prefs.subscribe((next, prev) => next.quotas !== prev.quotas && sync());
  reports?.subscribe((next, prev) => next.rows !== prev.rows && sync());
  return { el, ring: ringEl };
}
