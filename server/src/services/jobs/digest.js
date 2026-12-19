// Bản tóm gọn cho Claude (F14): server gom sẵn dữ liệu đúng các tập của job vào một file markdown
// (<jobDir>/digest.md), để Claude đọc 1 file thay vì Read/Grep từng episodes/<E>.json (JSON thô, có sheets/cache…).
// Đo thật JEM Batch02 trước F14: đọc 40 file tập + 24 lần grep, context ~250k token mỗi lượt.
// Tóm tắt tập: chỉ yêu cầu tập chưa có `summary`; Claude ghi một file summaries.json, server gộp vào episodes/*.json.
import fs from 'node:fs/promises';
import path from 'node:path';
import { readJson, writeJsonAtomic } from '../../store.js';
import { readEpisode, writeEpisode } from '../analyze/episode-file.js';
import { quietGaps } from '../cuts/segments.js';

const r1 = (x) => (Math.round(x * 10) / 10).toFixed(1);
const r2 = (x) => (Math.round(x * 100) / 100).toFixed(2);
const fps = (pair) => (pair ? (pair[0] / pair[1]).toFixed(3).replace(/\.?0+$/, '') : '?');
const range = (r) => (r ? `${r[0]}–${r[1]}` : '–');

// Điểm đổi shot cách điểm trước < 1 frame (24fps) là cùng một lần đổi: giữ điểm đầu
const SHOT_DUP = 0.04;
export const distinctShots = (scenes) => [...scenes].sort((a, b) => a - b).filter((s, i, arr) => !i || s - arr[i - 1] >= SHOT_DUP);

export const digestFile = (dir) => path.join(dir, 'digest.md');
// F15: lượt chỉ viết brief hook AI không cần shot/cue/cửa sổ lặng, chỉ cần mạch truyện → bản gọn, ít token hơn
export const slimDigestFile = (dir) => path.join(dir, 'digest.slim.md');
export const summariesFile = (dir) => path.join(dir, 'summaries.json');

// Một tập: dòng đầu đủ để điền plan.clips (file, srt tuyệt đối, frames, fps, realtime), rồi tóm tắt, điểm đổi shot,
// cửa sổ đứng hình/đen/lặng, câu thoại một dòng "s–e text" (giây nguồn, 2 số lẻ).
export function episodeBlock(ep, meta = {}, { slim = false } = {}) {
  const e = ep.edges ?? {};
  const head = [
    `## ${ep.label} · file=${ep.file} · ${r2(ep.dur ?? 0)}s · ${fps(ep.fps)}fps · frames=${ep.frames ?? '?'}`,
    meta.realtime ? ' · realtime' : '',
    ` · headIn=${r2(e.headIn ?? 0)} tailOut=${r2(e.tailOut ?? ep.dur ?? 0)}`,
  ].join('');
  // F20: sub cứng: cues đọc từ chữ trên hình; srt= vẫn là file OCR (điền plan.clips[*].srt), tool không xuất SRT
  const lines = [head, ep.transcript === 'ocr' ? `srt=${ep.srtFile} · sub cứng (OCR), không xuất SRT` : `srt=${ep.srtFile ?? '–'}`];
  lines.push(`summary: ${ep.summary || 'CHƯA CÓ (ghi vào summaries.json)'}`);
  if (ep.beats?.length) lines.push(`beats: ${ep.beats.map((b) => `${b.kind}@${r1(b.t)}–${r1(b.end ?? b.t)} (${b.score}) ${b.desc}`).join(' | ')}`);
  if (slim) return lines.join('\n');
  // F17: 2 số lẻ (0,1s lệch tới 2 frame, IN/OUT dính shot bên cạnh); bỏ trùng điểm sát nhau ở đoạn chớp sáng
  if (ep.scenes?.length) lines.push(`shots: ${distinctShots(ep.scenes).map(r2).join(' ')}`);
  for (const k of ['freeze', 'black', 'silence']) {
    if (e[k]?.length) lines.push(`${k}: ${e[k].map((w) => `${r1(w.s ?? w[0])}–${r1(w.e ?? w[1])}`).join(' ')}`);
  }
  // F17: khoảng không thoại ≥ 2s giữa tập (nhịp cảm xúc, giữ trong body)
  const quiet = quietGaps(ep);
  if (quiet.length) lines.push(`quiet: ${quiet.map(([a, b]) => `${r1(a)}–${r1(b)}`).join(' ')}`);
  const sheets = [...(ep.sheets ?? []), ...(ep.hookSheets?.files ?? [])];
  if (sheets.length) lines.push(`sheets: ${sheets.join(' ')}`);
  lines.push('cues:');
  for (const c of ep.cues ?? []) lines.push(`${r2(c.s)}–${r2(c.e)} ${String(c.t).replace(/\s*\n\s*/g, ' / ')}`);
  return lines.join('\n');
}

export function digestText(job, episodes, { realtime = new Set(), slim = false } = {}) {
  const q = job.request;
  // Body theo loại: "B1 [A] E1–E5 225–255s (4 video)"; tập tự động thì ghi "tập tự chọn trong bodyRange"
  const bodies = (q.bodies ?? []).map((b) => `${b.name}${b.type ? ` [${b.type}]` : ''}${b.type ? ` ${b.range ? range(b.range) : 'tập tự chọn'}` : ''} ${b.min}–${b.max}s (${b.outputs} video)`).join(', ');
  const missing = episodes.filter((ep) => !ep.summary).map((ep) => ep.label);
  return [
    `# DIGEST ${job.show} ${job.batch} · jobId ${job.jobId}`,
    'Dữ liệu tool đã đo sẵn cho đúng các tập của job. Dùng file này thay cho episodes/*.json (không Read/Grep file tập).',
    '',
    `request: mode=${q.mode} · count=${q.count} · A:B:C=${q.ratio.A}:${q.ratio.B}:${q.ratio.C} · bodies: ${bodies || '–'}`,
    `bodyRange=${range(q.bodyRange)} · hookRange=${range(q.hookRange)} · aiHookLen=${q.aiHookLen} · intensityMax=${q.intensityMax} · timer=${q.timer} · sub=${JSON.stringify(q.sub)}`,
    `nextV=${job.nextV} · seqFps=${fps(job.seqFps)} · outDir=${job.outDir}`,
    `hookScan (xem sheet chọn hook): ${(Array.isArray(job.hookScan) ? job.hookScan : job.hookScan?.episodes ?? []).join(' ') || '–'}`,
    `cần tóm tắt (summaries.json): ${missing.join(' ') || 'không'}`,
    q.notes ? `notes: ${q.notes}` : '',
    // F20: Claude không phải tự xem lại video để biết sub nằm đâu: mốc câu đã theo đúng lúc chữ hiện trên hình
    job.subSource === 'burned' ? 'subs: SUB CỨNG in sẵn trong video. cues đọc bằng OCR (có thể sai chính tả nhỏ, mốc đúng lúc chữ hiện/tắt trên hình). Không cắt ngang câu như SRT. Tool không xuất SRT.' : '',
    '',
    ...episodes.map((ep) => episodeBlock(ep, { realtime: realtime.has(ep.label) }, { slim })),
    '',
  ].filter((l) => l !== null).join('\n');
}

// Ghi digest.md cho job; trả về số tập + số tập cần tóm tắt (để log)
export async function writeDigest(job, dir, series, { slim = false } = {}) {
  const eps = (await Promise.all(job.episodesToRead.map((l) => readEpisode(job.cacheDir, l)))).filter(Boolean);
  const realtime = new Set((series?.episodes ?? []).filter((e) => e.realtime).map((e) => e.label));
  const text = digestText(job, eps, { realtime, slim });
  await fs.writeFile(slim ? slimDigestFile(dir) : digestFile(dir), text, 'utf8');
  return { episodes: eps.length, missing: eps.filter((e) => !e.summary).length, chars: text.length };
}

// Gộp summaries.json (Claude ghi { "E3": "…" }) vào episodes/<E>.json; chỉ tập của job, chỉ chuỗi không rỗng
export async function mergeSummaries(job, dir) {
  const { data } = await readJson(summariesFile(dir)).catch(() => ({ data: null }));
  if (!data || typeof data !== 'object') return 0;
  const allowed = new Set(job.episodesToRead);
  let n = 0;
  for (const [label, text] of Object.entries(data)) {
    if (!allowed.has(label) || typeof text !== 'string' || !text.trim()) continue;
    await writeEpisode(job.cacheDir, label, { summary: text.trim() });
    n += 1;
  }
  await writeJsonAtomic(path.join(dir, 'summaries.merged.json'), { at: new Date().toISOString(), n });
  return n;
}
