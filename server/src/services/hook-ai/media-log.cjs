'use strict';
// Joins the jobs sent from this Studio with what Higgsfield recorded for them: model, result and refund.
const time = (s) => Date.parse(s) || 0;
const failed = (s) => /failed|cancel|reject|error|nsfw|ip_detected/.test(String(s).toLowerCase());
const matches = (tx, job) =>
  tx.action === 'refund' &&
  tx.credits === job.price &&
  time(tx.created_at) >= job.at - 5000 &&
  (!job.display || String(tx.display_name).startsWith(job.display));
// Every refund belongs to one job. Older failures take the earlier refund.
function withRefunds(jobs, transactions) {
  const refunds = transactions
    .filter((t) => t.action === 'refund')
    .sort((a, b) => time(a.created_at) - time(b.created_at));
  for (const job of jobs.filter((j) => j.state === 'failed').sort((a, b) => a.at - b.at)) {
    const i = refunds.findIndex((t) => matches(t, job));
    job.refunded = i < 0 ? 0 : refunds.splice(i, 1)[0].credits;
  }
  return jobs;
}
function mediaLog(stored, remote, transactions) {
  const known = new Map(remote.map((x) => [x.id, x]));
  const jobs = stored.map(({ id, file, ...meta }) => {
    const x = known.get(id);
    return {
      id,
      kind: meta.type,
      model: meta.model || x?.job_type || '',
      display: x?.display_name || '',
      at: meta.at || time(x?.created_at),
      price: Number.isFinite(meta.cost) ? meta.cost : meta.price,
      film: meta.film || '',
      name: meta.name || '',
      state: file
        ? 'done'
        : x
          ? failed(x.status)
            ? 'failed'
            : x.result_url
              ? 'done'
              : 'running'
          : meta.state || 'unknown',
      reason: x && failed(x.status) ? String(x.status).toLowerCase() : meta.reason || '',
    };
  });
  return withRefunds(
    jobs.filter((j) => j.at),
    transactions,
  );
}
module.exports = { mediaLog, withRefunds, failed };
