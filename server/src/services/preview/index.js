// Preview 540p có sub burn-in cho từng timeline (Studio F08). Cache theo hash của đoạn + sub + video nguồn:
// plan đổi thì tên file đổi, không bao giờ phát nhầm bản cũ. Mỗi lần render một timeline (ffmpeg 2 luồng),
// chạy riêng với hàng đợi phân tích để editor không phải chờ job khác (ghi nợ ở STATUS).
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { HttpError } from '../../http-error.js';
import { runTool } from '../tool-run.js';
import { fmtSrt } from '../builder/timecode.js';
import { previewArgs, SUB_STYLE } from './graph.js';
import { findSubtitleFfmpeg } from './ffmpeg-full.js';

// Đổi cách render (graph, kiểu chữ) thì tăng để cache cũ tự bỏ
const PREVIEW_VERSION = 1;

export const previewDir = (job) => path.join(job.cacheDir, 'previews');
const srtText = (cues) => cues.map((c, k) => `${k + 1}\n${fmtSrt(c.s)} --> ${fmtSrt(c.e)}\n${c.t}\n\n`).join('');

// Loại C: ô chữ ở giữa màn đen chỗ hook AI để editor biết khoảng trống là cố ý
const leadCue = (leadIn) => ({ s: 0, e: leadIn, t: `AI HOOK ${Math.round(leadIn)}s` });

export function createPreviews({ results, hub, ffmpeg = findSubtitleFfmpeg, run = runTool, heavy = null }) {
  const jobsRunning = new Map(); // key → { pct, promise }
  let tail = Promise.resolve();

  // Mọi thứ quyết định nội dung video; size:mtime của video nguồn để video đổi thì render lại
  async function plan(jobId, name) {
    const model = await results.load(jobId);
    const tl = model.timelines.find((t) => t.name === name);
    if (!tl?.segments) throw new HttpError(404, 'TIMELINE_NOT_FOUND', 'Timeline not found');
    const { job, plan: raw } = await results.source(jobId);
    const files = {};
    const stamps = {};
    for (const s of tl.segments) {
      if (files[s.clip]) continue;
      ({ file: files[s.clip] } = await results.clipPath(jobId, s.clip));
      const st = await fs.stat(files[s.clip]);
      stamps[s.clip] = `${st.size}:${st.mtimeMs}`;
    }
    const fps = raw.fps[0] / raw.fps[1];
    const segments = tl.segments.map((s) => ({ file: files[s.clip], clip: s.clip, fa: s.fa, fb: s.fb, cfps: s.cfps, realtime: s.realtime }));
    const cues = tl.leadIn > 0 ? [leadCue(tl.leadIn), ...tl.cues] : tl.cues;
    const key = crypto.createHash('sha1').update(JSON.stringify({
      v: PREVIEW_VERSION, style: SUB_STYLE, fps, leadIn: tl.leadIn, stamps,
      segs: segments.map((s) => [s.clip, s.fa, s.fb, s.cfps, s.realtime]), cues: cues.map((c) => [c.s, c.e, c.t]),
    })).digest('hex').slice(0, 12);
    const out = path.join(previewDir(job), `${name}.${key}.mp4`);
    return { job, name, key, out, fps, segments, cues, leadIn: tl.leadIn, len: tl.len };
  }

  const exists = (f) => fs.access(f).then(() => true, () => false);

  async function render(p) {
    const bin = await ffmpeg();
    const tmpDir = await fs.mkdtemp(path.join(await fs.realpath(os.tmpdir()), 'dramacut-preview-'));
    const srtFile = path.join(tmpDir, 'sub.srt');
    const tmpOut = path.join(previewDir(p.job), `${p.name}.${p.key}.part.mp4`);
    try {
      await fs.mkdir(previewDir(p.job), { recursive: true });
      await fs.writeFile(srtFile, srtText(p.cues), 'utf8');
      const args = previewArgs({ segments: p.segments, leadIn: p.leadIn, fps: p.fps, srtFile, out: tmpOut });
      let last = 0;
      await run(bin, args, {
        dur: p.len,
        onPct: (pct) => {
          const entry = jobsRunning.get(p.key);
          if (entry) entry.pct = pct;
          if (pct - last < 0.02 && pct < 1) return;
          last = pct;
          hub.broadcast('preview-progress', { jobId: p.job.jobId, name: p.name, pct, key: p.key });
        },
      });
      await fs.rename(tmpOut, p.out);
      // Bản cũ của cùng timeline là cache của tool trong .dramacut/previews, bỏ đi cho khỏi đầy ổ
      for (const f of await fs.readdir(previewDir(p.job))) {
        if (f.startsWith(`${p.name}.`) && f.endsWith('.mp4') && path.join(previewDir(p.job), f) !== p.out) await fs.rm(path.join(previewDir(p.job), f), { force: true });
      }
    } finally {
      await fs.rm(tmpOut, { force: true });
      await fs.rm(tmpDir, { recursive: true, force: true });
    }
  }

  // Trạng thái hiện tại: ready (có file) | rendering (pct) | none
  async function status(jobId, name) {
    const p = await plan(jobId, name);
    if (await exists(p.out)) return { status: 'ready', file: p.out, key: p.key };
    const r = jobsRunning.get(p.key);
    return r ? { status: 'rendering', pct: r.pct, key: p.key } : { status: 'none', key: p.key };
  }

  // Bắt đầu render nếu chưa có; trả ngay, xong thì SSE preview-done
  async function request(jobId, name) {
    const p = await plan(jobId, name);
    if (await exists(p.out)) return { status: 'ready', file: p.out, key: p.key };
    if (!jobsRunning.has(p.key)) {
      // Studio sửa liên tục (F09): bản cũ của cùng timeline còn chờ trong hàng thì bỏ, chỉ dựng bản mới nhất
      for (const [k, e] of jobsRunning) {
        if (e.jobId === jobId && e.name === name && !e.started) {
          e.dropped = true;
          jobsRunning.delete(k);
        }
      }
      const entry = { pct: 0, jobId, name, started: false, dropped: false };
      jobsRunning.set(p.key, entry);
      // Xếp hàng: một render một lúc
      // Chờ khe việc nặng (nợ F08) rồi mới đánh dấu started: bản sửa mới hơn vẫn bỏ được bản đang chờ khe
      const go = () => {
        if (entry.dropped) return null;
        entry.started = true;
        return render(p).then(
          () => hub.broadcast('preview-done', { jobId, name, status: 'ready', file: p.out, key: p.key }),
          (err) => hub.broadcast('preview-done', { jobId, name, status: 'error', code: err.code ?? 'PREVIEW_FAILED', error: err.message, key: p.key }),
        ).finally(() => jobsRunning.delete(p.key));
      };
      const step = () => (entry.dropped ? null : heavy ? heavy.run(go) : go());
      entry.promise = tail = tail.then(step);
    }
    return { status: 'rendering', pct: jobsRunning.get(p.key).pct, key: p.key };
  }

  return { status, request, whenIdle: () => tail };
}
