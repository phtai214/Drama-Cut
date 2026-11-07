// Tab Thống kê: F15 thêm hàng KPI (tuần này + xu hướng, tổng đã giao, số phim, chỉ tiêu %) và xếp các khối thành thẻ:
// theo tuần (cột chồng 12 tuần gần nhất, số trên đầu cột), theo phim (thanh ngang chồng A/B/C), tiến độ chỉ tiêu
// (cùng số với sidebar). Vẽ bằng HTML/CSS (không thư viện): màu hook A/B, C sọc chéo như ô loại;
// mọi cột có tooltip số liệu, có chú giải và số tổng, nên không đọc bằng màu một mình.
import { h } from '../../lib/dom.js';
import { t } from '../../lib/i18n.js';
import { loadError } from '../../components/ui/alert.js';
import { emptyState } from '../../components/ui/empty-state.js';
import { progress } from '../../components/ui/progress.js';
import { skeleton } from '../../components/ui/skeleton.js';
import { i18nText } from '../../components/ui/text.js';
import { icon } from '../../lib/icons.js';
import { quotaDone } from '../../state/reports.js';

const PARTS = ['A', 'B', 'C', 'other'];
const legend = () => h('ul.chart-legend', {}, ['A', 'B', 'C'].map((k) => h('li', { dataset: { part: k } }, [h('span.chart-legend__swatch'), i18nText(`reports.stats.type.${k}`)])));
const tipOf = (d) => PARTS.filter((k) => d[k]).map((k) => `${k === 'other' ? '–' : k}: ${d[k]}`).join(' · ');

// Đầu mục: tiêu đề + số tổng; chú giải nằm riêng một dòng dưới (không chen vào tiêu đề khi hẹp)
function section(key, body, { total = null, withLegend = false, wide = false } = {}) {
  return h(`section.rp-stat${wide ? '.is-wide' : ''}`, {}, [
    h('div.rp-section-head', {}, [i18nText(key, 'h2'), total != null ? h('span.mono.rp-muted', {}, String(total)) : null]),
    withLegend ? legend() : null,
    body,
  ]);
}

function filmBars(byFilm) {
  const max = Math.max(1, ...byFilm.map((f) => f.total));
  return h('ul.hbars', {}, byFilm.map((f) => h('li.hbars__row', {}, [
    h('span.hbars__label', { title: f.title }, f.title),
    h('span.hbars__track', { dataset: { tip: tipOf(f) }, tabindex: '0', 'aria-label': `${f.title}: ${tipOf(f)}` },
      h('span.hbars__fill', { style: { width: `${(f.total / max) * 100}%` } }, PARTS.filter((k) => f[k]).map((k) => h('span.hbars__seg', { dataset: { part: k }, style: { flexGrow: String(f[k]) } })))),
    h('span.hbars__value.mono', {}, String(f.total)),
  ])));
}

function weekColumns(byWeek) {
  const max = Math.max(1, ...byWeek.map((w) => w.total));
  // Vạch lưới mờ ở các mốc nguyên đẹp (≤ 3 mốc), số trục mono bên trái
  const step = Math.max(1, Math.ceil(max / 3));
  const ticks = [];
  for (let v = step; v <= max; v += step) ticks.push(v);
  const top = Math.max(max, ticks.at(-1) ?? 1);
  return h('div.vcols', {}, [
    h('div.vcols__grid', { 'aria-hidden': 'true' }, ticks.map((v) => h('span.vcols__tick', { style: { bottom: `${(v / top) * 100}%` } }, h('span.mono', {}, String(v))))),
    h('ol.vcols__list', {}, byWeek.map((w) => {
      const d = new Date(`${w.start}T00:00:00`);
      const date = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
      const n = Number(w.week.slice(6));
      const label = t('reports.weekLabel', { n, d: date });
      // Trục chỉ ghi số tuần ngắn (12 cột vừa khung hẹp); ngày thứ Hai nằm trong tooltip
      return h('li.vcols__col', { dataset: { tip: `${label} · ${w.total ? tipOf(w) : '0'}` }, tabindex: '0', 'aria-label': `${label}: ${w.total}` }, [
        h('span.vcols__bar', { style: { height: `${(w.total / top) * 100}%` } }, [
          w.total ? h('span.vcols__val.mono', {}, String(w.total)) : null,
          ...PARTS.filter((k) => w[k]).map((k) => h('span.vcols__seg', { dataset: { part: k }, style: { flexGrow: String(w[k]) } })),
        ]),
        h('span.vcols__x.mono', {}, t('reports.weekShort', { n })),
      ]);
    })),
  ]);
}

function quotaList(quotas, rows) {
  if (!quotas.length) return h('p.rp-muted', {}, [i18nText('reports.stats.noQuota'), ' ', h('a.rp-link', { href: '#/library' }, i18nText('reports.stats.setQuota'))]);
  return h('ul.qlist', {}, quotas.map((q) => {
    const done = quotaDone(rows, q) ?? 0;
    const full = done >= q.target;
    return h('li.qlist__row', { dataset: full ? { full: 'true' } : {} }, [
      h('span.qlist__title', { title: q.title }, [full ? icon('CircleCheck', { size: 14 }) : null, q.title]),
      progress({ value: done, max: q.target }),
      i18nText(full ? 'reports.stats.quotaFull' : 'reports.stats.quotaLeft', 'span', { class: 'qlist__note' }, { n: Math.max(0, q.target - done) }),
    ]);
  }));
}

// Hàng KPI đầu tab (F15): số mono lớn + dòng phụ, xu hướng tuần có mũi tên + chữ (không chỉ dựa vào màu)
function kpis(stats, quotas, rows) {
  const weeks = stats.byWeek;
  const now = weeks.at(-1)?.total ?? 0;
  const prev = weeks.at(-2)?.total ?? 0;
  const d = now - prev;
  const dir = d > 0 ? 'up' : d < 0 ? 'down' : 'flat';
  const total = stats.byFilm.reduce((n, f) => n + f.total, 0);
  const target = quotas.reduce((n, q) => n + q.target, 0);
  const done = quotas.reduce((n, q) => n + Math.min(q.target, quotaDone(rows, q) ?? 0), 0);
  const pct = target ? Math.round((done / target) * 100) : null;
  const tile = (labelKey, iconName, value, foot) => h('div.rp-sum', {}, [
    h('div.rp-sum__head', {}, [i18nText(labelKey, 'span', { class: 'rp-sum__label' }), h('span.rp-sum__icon', {}, icon(iconName))]),
    h('div.rp-sum__body', {}, value),
    h('div.rp-sum__foot', {}, foot),
  ]);
  return h('section.rp-sums', {}, [
    tile('reports.kpi.week', 'CalendarRange', h('span.rp-sum__num.mono', {}, String(now)),
      h('span.rp-trend', { dataset: { dir } }, [icon(d > 0 ? 'TrendingUp' : d < 0 ? 'TrendingDown' : 'Minus'), i18nText(`library.dash.trend_${dir}`, 'span', {}, { n: Math.abs(d) })])),
    tile('reports.kpi.total', 'PackageCheck', h('span.rp-sum__num.mono', {}, String(total)), i18nText('reports.kpi.totalSub', 'span', {}, { n: weeks.filter((w) => w.total).length })),
    tile('reports.kpi.films', 'Film', h('span.rp-sum__num.mono', {}, String(stats.byFilm.length)), i18nText('reports.kpi.filmsSub', 'span', {}, { title: stats.byFilm[0]?.title ?? '–' })),
    tile('reports.kpi.quota', 'ListTodo', pct == null ? h('span.rp-sum__num.mono', {}, '–') : [h('span.rp-sum__num.mono', {}, `${pct}%`), h('span.rp-sum__of.mono', {}, ` ${done}/${target}`)],
      h('span.rp-sum__meter', { 'aria-hidden': 'true' }, h('i', { style: { inlineSize: `${pct ?? 0}%` } }))),
  ]);
}

export function statsTab({ reports, prefs }) {
  const el = h('div.rp-tab.rp-stats', {}, skeleton({ rows: 4 }));
  function render() {
    const { rows, stats, loading, error } = reports.get();
    if (error && !rows) return el.replaceChildren(loadError(() => reports.load()));
    if (!rows || !stats) return el.replaceChildren(loading ? skeleton({ rows: 4 }) : '');
    const quotas = prefs.get().quotas ?? [];
    if (!stats.byFilm.length && !quotas.length) {
      return el.replaceChildren(emptyState({ illustration: 'reports', titleKey: 'reports.stats.emptyTitle', bodyKey: 'reports.stats.emptyBody' }));
    }
    const total = stats.byFilm.reduce((n, f) => n + f.total, 0);
    el.replaceChildren(
      kpis(stats, quotas, rows),
      h('div.rp-stats__grid', {}, [
        section('reports.stats.byWeek', weekColumns(stats.byWeek), { withLegend: true, wide: true }),
        section('reports.stats.byFilm', stats.byFilm.length ? filmBars(stats.byFilm) : i18nText('reports.stats.none', 'p', { class: 'rp-muted' }), { total, withLegend: true }),
        section('reports.stats.quota', quotaList(quotas, rows)),
      ]),
    );
  }
  render();
  return { el, render };
}
