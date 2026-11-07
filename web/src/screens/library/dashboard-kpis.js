// 4 ô KPI đầu dashboard Thư viện (mẫu SectionCards của shadcn dashboard-01): nhãn, số lớn mono, dòng xu hướng.
// Ô nào cũng bấm được, rê thấy bấm để làm gì (Trace 07/11/2026: không ô nào im lặng): Creative → Báo cáo,
// Job → Hàng đợi, Cảnh báo → lọc bảng, Tập đã phân tích → xếp phim ít tập đã phân tích lên đầu bảng.
import { h } from '../../lib/dom.js';
import { icon } from '../../lib/icons.js';
import { countUp } from '../../lib/motion.js';
import { navigate } from '../../router.js';
import { t } from '../../lib/i18n.js';
import { i18nText } from '../../components/ui/text.js';

// Sparkline 7 ngày: cột bo, hôm nay tô màu nhấn
function spark(days) {
  const max = Math.max(1, ...days);
  const wrap = document.createElement('span');
  wrap.className = 'dash-kpi__spark';
  wrap.innerHTML = `<svg viewBox="0 0 ${days.length * 10} 32" aria-hidden="true">${days.map((v, i) => {
    const hh = Math.max(2, (v / max) * 30);
    return `<rect x="${i * 10}" y="${32 - hh}" width="6" height="${hh}" rx="2" style="--i:${i}" class="${i === days.length - 1 ? 'is-today' : ''}"/>`;
  }).join('')}</svg>`;
  return wrap;
}

// Xu hướng so tuần trước: ↑ xanh / ↓ / = (kèm chữ, không chỉ dựa vào màu)
function trend(now, prev) {
  const d = now - prev;
  const dir = d > 0 ? 'up' : d < 0 ? 'down' : 'flat';
  return h('span.dash-kpi__trend', { dataset: { dir } }, [
    icon(d > 0 ? 'TrendingUp' : d < 0 ? 'TrendingDown' : 'Minus'),
    i18nText(`library.dash.trend_${dir}`, 'span', {}, { n: Math.abs(d) }),
  ]);
}

function kpi({ labelKey, iconName, value, of, foot, side, onClick, tone, tipKey }) {
  const num = h('span.dash-kpi__num.mono', {}, '0');
  const tag = onClick ? 'button.dash-kpi' : 'div.dash-kpi';
  const el = h(tag, { ...(onClick ? { type: 'button', onclick: onClick } : {}), dataset: { ...(tone ? { tone } : {}), ...(tipKey ? { tip: t(tipKey), i18nAttr: `data-tip:${tipKey}` } : {}) } }, [
    h('div.dash-kpi__head', {}, [i18nText(labelKey, 'span', { class: 'dash-kpi__label' }), h('span.dash-kpi__icon', {}, icon(iconName))]),
    h('div.dash-kpi__body', {}, [h('span.dash-kpi__value', {}, [num, of != null ? h('span.dash-kpi__of.mono', {}, `/${of}`) : null]), side]),
    h('div.dash-kpi__foot', {}, foot),
  ]);
  countUp(num, value);
  return el;
}

export function dashboardKpis(s, { onWarnings, onAnalyzed, onDelivered }) {
  const pct = s.analyzed.total ? Math.round((s.analyzed.done / s.analyzed.total) * 100) : 0;
  return h('section.dash-kpis', { 'aria-labelledby': 'dash-kpis-title' }, [
    i18nText('library.ov.label', 'h2', { class: 'visually-hidden', id: 'dash-kpis-title' }),
    kpi({ labelKey: 'library.ov.delivered', iconName: 'Clapperboard', value: s.delivered.week, onClick: onDelivered, tipKey: 'library.ov.tipDelivered', side: spark(s.delivered.days), foot: [trend(s.delivered.week, s.delivered.prev), i18nText('library.ov.deliveredSub', 'span', {}, s.delivered.quota)] }),
    kpi({ labelKey: 'library.ov.jobs', iconName: 'ListTodo', value: s.jobs.active, tone: s.jobs.active ? 'live' : null, onClick: () => navigate('queue'), tipKey: 'library.ov.tipJobs', foot: i18nText(s.jobs.review ? 'library.ov.jobsReview' : 'library.ov.jobsSub', 'span', {}, { n: s.jobs.review }) }),
    kpi({ labelKey: 'library.ov.warnings', iconName: 'TriangleAlert', value: s.warnings.total, tone: s.warnings.total ? 'warn' : null, onClick: s.warnings.total ? onWarnings : null, tipKey: s.warnings.total ? 'library.ov.tipWarnings' : 'library.ov.tipWarningsNone', foot: i18nText('library.ov.warningsSub', 'span', {}, { n: s.warnings.films }) }),
    kpi({ labelKey: 'library.ov.analyzed', iconName: 'AudioLines', value: s.analyzed.done, of: s.analyzed.total, onClick: onAnalyzed, tipKey: 'library.ov.tipAnalyzed', foot: [h('span.dash-kpi__meter', { 'aria-hidden': 'true' }, h('i', { style: { inlineSize: `${pct}%` } })), i18nText('library.ov.analyzedSub', 'span', {}, { pct })] }),
  ]);
}
