// Trang chọn phim của Tạo output (F13 đợt 2): hàng giàu thông tin, lọc nhanh, gợi ý batch kế tiếp. Hàm thuần.
import { bodiesFor, defaultRatio } from '../../../../server/src/services/body-plan.js';
import { migrateBodies } from './wizard-model.js';
import { defaultRanges } from '../../../../server/src/services/jobs/episodes.js';
import { quotaDone } from '../../state/reports.js';
import { findQuota } from '../library/quota-model.js';
import { matchScore } from '../../lib/fuzzy.js';

const pad2 = (n) => String(n).padStart(2, '0');

// Phim đã quét (có folder) + chỉ tiêu + số đã làm + lần mở gần nhất; mở gần nhất trước, rồi mới quét
export function pickerRows(list, { recent = [], quotas = [], reportRows = null, jobs = [] } = {}) {
  const at = new Map(recent.map((r) => [r.id, r.at]));
  return list
    .filter((s) => s.id && !s.missing)
    .map((s) => {
      const q = findQuota(quotas, { seriesId: s.id, title: s.title });
      const made = q ? quotaDone(reportRows, q) : null;
      const last = jobs.filter((j) => j.seriesId === s.id && j.request?.mode !== 'hooks' && j.mode !== 'hooks').sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))[0] ?? null;
      return {
        ...s,
        openedAt: at.get(s.id) ?? null,
        quota: q?.target ?? null,
        made,
        left: q ? Math.max(0, q.target - (made ?? 0)) : null,
        nextBatchName: `Batch${pad2(s.nextBatch ?? 1)}`,
        lastJob: last ? { jobId: last.jobId, batch: last.batch, status: last.status } : null,
      };
    })
    .sort((a, b) => (b.openedAt ?? '').localeCompare(a.openedAt ?? '') || (b.scannedAt ?? '').localeCompare(a.scannedAt ?? ''));
}

export const PICK_FLAGS = ['short', 'warn', 'recent'];
const FLAG_TEST = {
  short: (r) => r.left != null && r.left > 0,
  warn: (r) => (r.warnings ?? 0) > 0,
  recent: (r) => Boolean(r.openedAt),
};

export function filterPicker(rows, { query = '', flag = null } = {}) {
  return rows.filter((r) => matchScore(query, r.title, r.code) && (!flag || FLAG_TEST[flag](r)));
}

export const flagCounts = (rows) => Object.fromEntries(PICK_FLAGS.map((f) => [f, rows.filter(FLAG_TEST[f]).length]));

// Gợi ý batch này: số video = chỉ tiêu còn thiếu (không có / đã đủ thì theo chỉ tiêu hoặc 4), luật body + A:B:C mặc định
export function suggestBatch(row, series = row) {
  const count = Math.min(20, row.left > 0 ? row.left : row.quota ?? 4);
  // Chưa tải chi tiết phim (danh sách chỉ có số tập) thì chưa có khoảng body
  const ranges = Array.isArray(series.episodes) ? defaultRanges(series) : { bodyRange: null, hookRange: null };
  const ratio = defaultRatio(count);
  return { count, bodies: bodiesFor(ratio), ratio, ...ranges };
}

// Nháp từ yêu cầu của job trước ("Dùng lại cài đặt BatchNN"): giữ khoảng tập, tỉ lệ, sub…; bắt đầu ở bước Chọn tập
const REUSE = ['mode', 'bodyRange', 'hookRange', 'count', 'ratio', 'bodies', 'aiHookLen', 'timer', 'sub', 'intensityMax', 'formats', 'notes', 'claude'];
export function draftFromRequest(base, request) {
  const next = { ...base, step: 'episodes' };
  for (const k of REUSE) if (request?.[k] !== undefined) next[k] = structuredClone(request[k]);
  return migrateBodies(next);
}
