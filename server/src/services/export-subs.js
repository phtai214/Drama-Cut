// Sub dịch cho lần xuất (F18): ngôn ngữ = hộp Xuất gửi lên, không thì của job (Wizard). Đọc bản dịch đã cache theo
// tập, đổi sang khóa clip của plan cho builder. Tập còn thiếu bản dịch → missing (hộp Xuất mời dịch nốt rồi xuất).
import { isLangList, normalizeMaxChars, sortLangs } from './subs/langs.js';
import { planLabels } from './pipeline/subs-step.js';

export function createExportSubs({ subs, settings }) {
  // source: ngôn ngữ sub gốc; chọn trùng thì bỏ (sub gốc đã xuất sẵn <tên>.srt)
  async function load(job, plan, wanted) {
    const labels = planLabels(plan);
    const source = subs ? await subs.source(job, labels) : null;
    const langs = sortLangs(isLangList(wanted) ? wanted : job.request?.subLangs ?? []).filter((l) => l !== source);
    if (!langs.length || !subs) return { langs: [], sets: [], missing: {}, total: 0, source };
    const maxChars = normalizeMaxChars((await settings.get()).subMaxChars);
    const sets = [];
    const missing = {};
    for (const lang of langs) {
      const byLabel = await subs.cuesFor(job, lang, labels);
      const gaps = labels.filter((l) => !byLabel[l]);
      if (gaps.length) missing[lang] = gaps;
      const cues = Object.fromEntries(Object.entries(plan.clips).filter(([, c]) => byLabel[c.label]).map(([clip, c]) => [clip, byLabel[c.label]]));
      sets.push({ lang, maxChars: maxChars[lang], cues });
    }
    return { langs, sets, missing, total: labels.length, source };
  }

  // Dịch phần còn thiếu của các ngôn ngữ đang chọn; onPct đẩy tiến độ về hộp Xuất qua SSE
  async function translate(job, plan, wanted, { onPct } = {}) {
    const langs = sortLangs(isLangList(wanted) ? wanted : job.request?.subLangs ?? []);
    if (!langs.length) return { cues: 0, calls: 0 };
    return subs.ensure(job, { langs, labels: planLabels(plan), claude: job.request?.subsClaude, onPct });
  }

  return { load, translate };
}
