// Bước Dịch sub của job (F18): sau Claude, dịch các tập có trong plan sang ngôn ngữ job chọn. Tập đã dịch ở batch
// trước (cache theo phim) không gọi Claude lại. Ghi chú bước: số câu mới dịch, số lượt Claude.
import path from 'node:path';
import { readJson } from '../../store.js';
import { jobDir } from './job-state.js';

// Nhãn tập của mọi clip trong plan (hook + body), theo thứ tự xuất hiện
export const planLabels = (plan) => [...new Set(Object.values(plan?.clips ?? {}).map((c) => c.label).filter(Boolean))];

export function createSubsStep({ subs }) {
  async function run(job, { signal, onPct = () => {} } = {}) {
    const langs = job.request?.subLangs ?? [];
    const { data: plan } = await readJson(path.join(jobDir(job), 'plan.json'));
    const labels = planLabels(plan);
    if (!langs.length || !labels.length) return { cached: true };
    const r = await subs.ensure(job, { langs, labels, claude: job.request.subsClaude, signal, onPct });
    if (!r.cues) return { cached: true, note: `${langs.map((l) => l.toUpperCase()).join(' ')} · cache` };
    return { cached: false, note: `${langs.map((l) => l.toUpperCase()).join(' ')} · ${r.cues} câu · ${r.calls} lượt` };
  }
  return { run };
}
