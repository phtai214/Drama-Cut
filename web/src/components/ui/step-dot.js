// Chấm tiến độ một bước (Hàng đợi: Đo → Frame → Thoại → Claude). Màu chỉ cho trạng thái:
// chờ = vòng rỗng, chạy = vòng xanh quay + %, xong = chấm đặc, cache = chấm viền, lỗi = đỏ, không cần = gạch.
import { h } from '../../lib/dom.js';
import { t } from '../../lib/i18n.js';

// showPct false: chấm Claude từng tập chỉ báo đang đọc/xem, không có %
export function stepDot(step, { labelKey, showPct = true } = {}) {
  const status = step?.status ?? 'na';
  const el = h(`span.step-dot.is-${status}`, { role: 'img' });
  const pct = h('span.step-dot__pct.mono');
  el.append(h('span.step-dot__mark', { 'aria-hidden': 'true' }), pct);
  const label = () => {
    const parts = [labelKey ? t(labelKey) : null, t(`queue.stepStatus.${status}`)];
    if (status === 'error' && step.error) parts.push(step.error);
    return parts.filter(Boolean).join(' · ');
  };
  const sync = (next) => {
    if (next.status === 'running' && showPct) pct.textContent = `${Math.round((next.pct ?? 0) * 100)}%`;
  };
  el.setAttribute('aria-label', label());
  el.dataset.tip = label();
  sync(step ?? {});
  // Cập nhật % tại chỗ khi SSE báo tiến độ (không dựng lại hàng)
  el.update = sync;
  return el;
}
