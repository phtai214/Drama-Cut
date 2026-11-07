// "Hoạt động gần đây" ở dashboard Thư viện (F13 đợt 2): gộp job, batch đã giao, phim mới quét thành một feed
// mới nhất trước. Hàm thuần, dữ liệu có sẵn ở web (không thêm route server).
const JOB_KIND = { done: 'job-done', review: 'job-review', error: 'job-error', running: 'job-running', queued: 'job-running', paused: 'job-paused', analyzed: 'job-done' };

export function activityItems({ jobs = [], batches = [], series = [], limit = 6 } = {}) {
  const items = [];
  for (const j of jobs) {
    const kind = JOB_KIND[j.status];
    if (!kind) continue;
    items.push({ kind, at: j.finishedAt ?? j.createdAt, title: `${j.show ?? ''} ${j.batch ?? ''}`.trim(), sub: j.title ?? '', target: { screen: kind === 'job-done' ? 'studio' : 'queue', id: j.jobId } });
  }
  for (const b of batches) {
    if (!b.delivered || !b.date) continue;
    items.push({ kind: b.hooksOnly ? 'hooks-delivered' : 'delivered', at: b.date, title: `${b.show ?? ''} ${b.batch ?? ''}`.trim(), sub: b.title ?? '', target: { screen: 'reports' } });
  }
  for (const s of series) {
    if (!s.id || !s.scannedAt) continue;
    items.push({ kind: 'scanned', at: s.scannedAt, title: s.title ?? s.code ?? '', sub: s.code ?? '', target: { screen: 'library', key: s.id } });
  }
  // Job vừa xong và batch của chính job đó trùng nhau: giữ dòng job
  const seen = new Set();
  return items
    .filter((i) => i.at)
    .sort((a, b) => String(b.at).localeCompare(String(a.at)))
    .filter((i) => {
      const k = `${i.title}|${i.kind.startsWith('job') || i.kind.endsWith('delivered') ? 'batch' : i.kind}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    })
    .slice(0, limit);
}
