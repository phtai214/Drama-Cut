// Số liệu dải tổng quan + "Tiếp tục làm" của Thư viện (F13). Hàm thuần để test không cần DOM.
import { countsToQuota, quotaDone } from '../../state/reports.js';
import { quotaTotals } from '../../components/shell/sidebar-quota.js';

const DAY = 86400000;
const ACTIVE = ['running', 'queued'];

// rows: hàng Thư viện (libraryRows), reportRows: Báo cáo, jobs: danh sách job, now: Date
export function overviewStats({ rows = [], reportRows = null, quotas = [], jobs = [], now = new Date() }) {
  const ready = rows.filter((r) => r.state === 'ready');
  // 7 ngày gần nhất, ngày cuối là hôm nay (theo giờ máy)
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const days = Array(7).fill(0);
  // 7 ngày liền trước đó: để so "tuần này / tuần trước"
  let prev = 0;
  for (const r of reportRows ?? []) {
    if (!countsToQuota(r) || !r.date) continue;
    const d = new Date(r.date);
    const i = 6 - Math.round((today - new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()) / DAY);
    if (i >= 0 && i < 7) days[i] += 1;
    else if (i >= -7 && i < 0) prev += 1;
  }
  const quota = quotaTotals(quotas.map((q) => ({ target: q.target, done: quotaDone(reportRows, q) })));
  const episodes = ready.reduce((s, r) => s + (r.episodes ?? 0), 0);
  return {
    delivered: { week: days.reduce((a, b) => a + b, 0), prev, days, quota },
    jobs: { active: jobs.filter((j) => ACTIVE.includes(j.status)).length, review: jobs.filter((j) => j.status === 'review' || j.status === 'error').length },
    warnings: { total: ready.reduce((s, r) => s + (r.warnings ?? 0), 0), films: rows.filter((r) => r.state === 'missing' || (r.warnings ?? 0) > 0).length },
    analyzed: { done: ready.reduce((s, r) => s + (r.analyzed ?? 0), 0), total: episodes },
  };
}

// Phim mở gần đây (settings.recentSeries) trước, rồi phim mới quét; tối đa n phim đã quét
export function continueRows(rows, recent = [], n = 4) {
  const ready = rows.filter((r) => r.state === 'ready' && r.id);
  const order = new Map(recent.map((r, i) => [r.id, i]));
  return [...ready]
    .sort((a, b) => (order.get(a.id) ?? 1e9) - (order.get(b.id) ?? 1e9) || String(b.scannedAt ?? '').localeCompare(String(a.scannedAt ?? '')))
    .slice(0, n);
}

// Job dựng xong gần nhất của phim (nút Studio trên thẻ)
export function latestDoneJob(jobs, seriesId) {
  return jobs.filter((j) => j.seriesId === seriesId && (j.status === 'done' || j.status === 'review'))
    .sort((a, b) => String(b.createdAt ?? b.jobId).localeCompare(String(a.createdAt ?? a.jobId)))[0] ?? null;
}
