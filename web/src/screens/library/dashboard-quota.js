// "Chỉ tiêu theo phim" (dashboard Thư viện): mỗi phim một thanh ngang đã làm / chỉ tiêu, đủ thì xanh → hồng + ✓.
// Thanh chạy từ 0 khi mở màn. Bấm hàng = chọn phim ở bảng dưới.
import { animate } from 'motion';
import { introDone } from '../../lib/intro-gate.js';
import { h } from '../../lib/dom.js';
import { icon } from '../../lib/icons.js';
import { countUp, prefersReducedMotion } from '../../lib/motion.js';
import { navigate } from '../../router.js';
import { button } from '../../components/ui/button.js';
import { i18nText } from '../../components/ui/text.js';
import { quotaTotals } from '../../components/shell/sidebar-quota.js';

// Hàng có chỉ tiêu, phim còn thiếu nhiều nhất lên đầu (hàm thuần)
export function quotaBars(rows) {
  return rows
    .filter((r) => r.quota != null)
    .map((r) => ({ key: r.key, title: r.title, done: r.made ?? 0, target: r.quota, pct: Math.min(100, Math.round(((r.made ?? 0) / r.quota) * 100)) }))
    .sort((a, b) => a.pct - b.pct || b.target - a.target);
}

export function dashboardQuota(rows, { onSelect }) {
  const bars = quotaBars(rows);
  const fills = [];
  const list = bars.length
    ? h('ul.dash-quota__list', {}, bars.map((b) => {
      const fill = h('i', { dataset: { pct: String(b.pct) } });
      fills.push(fill);
      const full = b.done >= b.target;
      return h('li', {}, h('button.dash-quota__row', { type: 'button', dataset: full ? { full: 'true' } : {}, onclick: () => onSelect(b.key) }, [
        h('span.dash-quota__name', { title: b.title }, b.title),
        h('span.dash-quota__count.mono', {}, [full ? icon('Check') : null, `${b.done}/${b.target}`]),
        h('span.dash-quota__bar', { 'aria-hidden': 'true' }, fill),
      ]));
    }))
    : h('div.dash-empty', {}, [i18nText('shell.quotaEmpty', 'p'), button({ size: 'sm', variant: 'secondary', icon: 'Settings2', labelKey: 'library.dash.setQuota', onClick: () => navigate('settings') })]);
  // Dòng tổng: số lớn + thanh tổng (phim làm dư không bù phim thiếu, như sidebar)
  const total = quotaTotals(bars);
  const totalFill = h('i', { dataset: { pct: String(total.pct) } });
  if (bars.length) fills.unshift(totalFill);
  const bigNum = h('span', {}, '0');
  countUp(bigNum, total.done);
  const el = h('section.dash-panel.dash-quota', {}, [
    h('header.dash-panel__head', {}, [i18nText('library.dash.quota', 'h2', { class: 'dash-panel__title' }), i18nText('library.dash.quotaHint', 'span', { class: 'dash-panel__hint' })]),
    bars.length ? h('div.dash-quota__total', {}, [
      h('span.dash-quota__big.mono', {}, [bigNum, h('span', {}, `/${total.target}`)]),
      i18nText('library.dash.quotaTotal', 'span', { class: 'dash-panel__hint' }, { pct: total.pct, left: Math.max(0, total.target - total.done) }),
      h('span.dash-quota__bar.is-total', { 'aria-hidden': 'true' }, totalFill),
    ]) : null,
    list,
  ]);
  // Thanh chạy từ 0 sau khi gắn vào trang (so le 40ms)
  requestAnimationFrame(() => fills.forEach((f, i) => {
    const to = `${f.dataset.pct}%`;
    if (prefersReducedMotion()) f.style.inlineSize = to;
    else {
      f.style.inlineSize = '0%';
      introDone.then(() => animate(f, { inlineSize: ['0%', to] }, { duration: 0.8, delay: 0.15 + i * 0.06, ease: [0.2, 0.8, 0.2, 1] }));
    }
  }));
  return el;
}
