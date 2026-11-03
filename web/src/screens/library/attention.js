// Gom cảnh báo của một phim thành danh sách "Cần chú ý": fps lệch liền nhau gộp một dòng (E1–E5),
// các lỗi khác mỗi tập một dòng, nhánh phụ và SRT thừa ở cuối. Dùng ở Inspector Thư viện và Alert Wizard.
import { formatFps, fpsKey } from '../../lib/format.js';

const PER_EPISODE = ['dup-number', 'unlabeled', 'probe-failed', 'srt-too-long', 'name-mismatch', 'no-srt'];

function fpsRuns(episodes) {
  const runs = [];
  for (const ep of episodes) {
    const last = runs.at(-1);
    const realtime = ep.warn.includes('fps-realtime');
    if (!realtime && !ep.warn.includes('fps-differs')) {
      if (last) last.closed = true;
      continue;
    }
    if (last && !last.closed && fpsKey(last.fps) === fpsKey(ep.fps)) last.to = ep.label;
    else runs.push({ kind: 'fps', from: ep.label, to: ep.label, fps: ep.fps, realtime });
  }
  return runs;
}

// → [{ kind, key (i18n), vars, file? }]
export function attentionItems(series) {
  const eps = series.episodes ?? [];
  const seq = formatFps(series.seqFps);
  const items = fpsRuns(eps).map((r) => ({
    kind: 'fps',
    key: `series.attn.${r.realtime ? 'fpsRealtime' : 'fps'}${r.from === r.to ? 'One' : 'Range'}`,
    vars: { from: r.from, to: r.to, fps: formatFps(r.fps), seq },
  }));
  for (const w of PER_EPISODE) {
    for (const ep of eps.filter((e) => e.warn.includes(w))) {
      items.push({ kind: w, key: `series.attn.${w}`, vars: { label: ep.label ?? '?', file: ep.file, srt: ep.srt ?? '' }, file: ep.file });
    }
  }
  for (const ep of eps.filter((e) => e.branch)) items.push({ kind: 'branch', key: 'series.attn.branch', vars: { label: ep.label ?? '?', file: ep.file }, file: ep.file });
  if (series.orphanSrts?.length) items.push({ kind: 'orphan', key: 'series.attn.orphan', vars: { n: series.orphanSrts.length, files: series.orphanSrts.join(', ') } });
  return items;
}

// Đếm theo loại cho câu tóm tắt ("3 tên SRT lệch, 1 thiếu SRT")
export function attentionCounts(items) {
  const out = {};
  for (const it of items) out[it.kind] = (out[it.kind] ?? 0) + 1;
  return out;
}
