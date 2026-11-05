// Dải scenario của một video export: mỗi đoạn rộng theo thời gian thật, tô màu tập (cùng bảng màu thước tập ở
// Thư viện + timeline Studio), hook AI sọc chéo, payoff viền magenta (màu hook B), end card xám. Rê chuột = tooltip.
import { h } from '../../lib/dom.js';
import { t } from '../../lib/i18n.js';
import { mmss, sourceText, stripParts, trackWidth } from './match-model.js';

const tip = (p) => [t(`reports.match.role.${p.role}`), `${mmss(p.t0)}–${mmss(p.t1)}`, p.label ? sourceText(p) : null].filter(Boolean).join(' · ');

export function matchStrip(v, scale) {
  return h('div.mstrip', { role: 'img', 'aria-label': t('reports.match.stripLabel', { name: v.name }) }, [
    h('div.mstrip__track', { style: { width: `${trackWidth(v, scale)}%` } }, stripParts(v).map((p) => h('span.mstrip__seg', {
      // Màu tập qua data-tone (SCSS map sang --epN): style của h() không đặt được biến CSS
      dataset: { role: p.role, tip: tip(p), ...(p.tone != null ? { tone: String(p.tone) } : {}) },
      style: { left: `${p.left}%`, width: `${p.width}%` },
    }, p.width > 6 && p.label ? h('span.mstrip__label.mono', {}, p.label) : null))),
  ]);
}
