import { h } from '../../lib/dom.js';
import { t } from '../../lib/i18n.js';

// Khung chờ dạng hàng bảng (hình thức chính của hướng "Sổ dựng"). Độ rộng cột khác nhau để không trông như sọc đều.
const WIDTHS = [['42%', '18%', '12%'], ['36%', '22%', '10%'], ['48%', '14%', '12%'], ['30%', '20%', '14%']];

export function skeleton({ rows = 4 } = {}) {
  return h('div.skeleton', { role: 'status', 'aria-busy': 'true', dataset: { i18nAttr: 'aria-label:ui.loading' }, 'aria-label': t('ui.loading') },
    Array.from({ length: rows }, (_, i) => h('div.skeleton__row', {},
      WIDTHS[i % WIDTHS.length].map((w) => h('span.skeleton__bar', { style: { width: w } })))));
}
