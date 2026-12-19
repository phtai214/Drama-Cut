// Chạy một bước của một tập (hàng đợi gọi từng bước một). Bước nào đã có kết quả với video không đổi thì bỏ qua.
// Kết quả ghi vào .dramacut/episodes/<nhãn>.json; trạng thái tóm tắt + thumbnail/poster ghi vào series.json.
import fs from 'node:fs/promises';
import path from 'node:path';
import { countFrames } from '../probe.js';
import { runTool } from '../tool-run.js';
import { detectScenes } from '../analyze/scenes.js';
import { detectEdges } from '../analyze/edges.js';
import { makeSheets, SHEET } from '../analyze/contact-sheet.js';
import { pickFrame } from '../analyze/frame-score.js';
import { grab, defaultRun as ffmpegOnce, posterEpisode, THUMB, POSTER } from '../analyze/sheets.js';
import { readCues, transcribe } from '../analyze/transcript.js';
import { readBurnedSubs } from '../analyze/burned-subs.js';
import { createOcr } from '../analyze/ocr.js';
import { readEpisode, writeEpisode, fingerprint, isFresh } from '../analyze/episode-file.js';
import { stem } from '../scan/labels.js';
import { smoothPct } from './smooth-pct.js';
import { createFaceDetector } from '../analyze/faces.js';

// Phần tiến độ của từng đoạn trong một bước
const span = (onPct, a, b) => (p) => onPct(a + p * (b - a));

// planStep: bước Claude (plan-step.js); không truyền thì bước Claude báo lỗi. subsStep: bước Dịch sub (F18)
// faces: nhận diện mặt cho thumbnail (Vision, analyze/faces.js); null = chỉ chấm nét/sáng
// ocr: đọc sub in sẵn trong video (F20, analyze/ocr.js)
export function createPipeline({ series, settings, planStep = null, subsStep = null, run = runTool, grabRun = ffmpegOnce, frames = countFrames, faces = createFaceDetector(), ocr = createOcr() }) {
  async function context(job, label) {
    const s = await series.get(job.seriesId);
    const ep = s.episodes.find((e) => e.label === label);
    if (!ep) throw Object.assign(new Error(`Không còn tập ${label} trong series.json`), { code: 'EPISODE_GONE' });
    return { s, ep, input: path.join(s.videoDir, ep.file), cacheDir: job.cacheDir };
  }

  const markSeries = (job, file, fn) => series.update(job.seriesId, (s) => {
    const ep = s.episodes.find((e) => e.file === file);
    if (ep) fn(ep, s);
    return s;
  });

  async function measure(job, { s, ep, input, cacheDir }, { signal, onPct }) {
    const key = await fingerprint(input);
    const prev = await readEpisode(cacheDir, ep.label);
    if (await isFresh(cacheDir, prev, 'measure', key)) return { cached: true };
    const frameCount = await frames(input, { signal });
    const scenes = await detectScenes(input, ep.dur, { run, signal, onPct: span(onPct, 0, 0.8) });
    const edges = await detectEdges(input, ep.dur, { run, signal, onPct: span(onPct, 0.8, 1), cues: prev?.cues });
    await writeEpisode(cacheDir, ep.label, { file: ep.file, dur: ep.dur, fps: ep.fps ?? s.seqFps, frames: frameCount, scenes, edges }, { step: 'measure', key });
    await markSeries(job, ep.file, (e) => Object.assign(e.status, { scenes: true, edges: true }));
    return { cached: false, note: `${scenes.length} shots · in ${edges.headIn}s · out ${edges.tailOut}s` };
  }

  async function frame(job, { s, ep, input, cacheDir }, { signal, onPct }) {
    const key = await fingerprint(input);
    const cur = await readEpisode(cacheDir, ep.label);
    const hookSpec = job.hookScan?.episodes?.includes(ep.label) ? job.hookScan.sheet : null;
    const hookKey = hookSpec ? `${key}|${JSON.stringify(hookSpec)}` : null;
    const sheetFresh = await isFresh(cacheDir, cur, 'frame', key, [...(cur?.sheets ?? []), cur?.thumb].filter(Boolean));
    const hookFresh = !hookSpec || (cur?.hookSheets?.key === hookKey && (await isFresh(cacheDir, cur, 'hook', hookKey, cur.hookSheets.files)));
    if (sheetFresh && hookFresh) return { cached: true };

    const notes = [];
    if (!sheetFresh) {
      const { files, scores } = await makeSheets(input, ep.dur, { cacheDir, prefix: ep.label, spec: SHEET, score: true, faces, run, signal, onPct: span(onPct, 0, hookSpec ? 0.6 : 0.95) });
      // F20: thumbnail phim sub cứng chọn giây không có chữ (cues OCR có trước vì bước đọc sub chạy trước)
      const at = pickFrame(scores, ep.dur, cur?.scenes, cur?.transcript === 'ocr' ? cur.cues : []);
      const thumb = `thumbs/${stem(ep.file)}.jpg`;
      await fs.mkdir(path.join(cacheDir, 'thumbs'), { recursive: true });
      await grab(grabRun, input, at, path.join(cacheDir, thumb), THUMB);
      const isPoster = posterEpisode(s.episodes)?.file === ep.file && (await grab(grabRun, input, at, path.join(cacheDir, 'thumbs/poster.jpg'), POSTER));
      await writeEpisode(cacheDir, ep.label, { sheets: files, thumb, thumbAt: at }, { step: 'frame', key });
      await markSeries(job, ep.file, (e, ser) => {
        Object.assign(e, { thumb });
        e.status.sheets = true;
        if (isPoster) ser.poster = 'thumbs/poster.jpg';
      });
      notes.push(`${files.length} sheets · thumb @${at}s`);
    }
    if (!hookFresh) {
      const { files } = await makeSheets(input, ep.dur, { cacheDir, prefix: `${ep.label}_h`, spec: hookSpec, tag: ep.label, run, signal, onPct: span(onPct, 0.6, 1) });
      await writeEpisode(cacheDir, ep.label, { hookSheets: { key: hookKey, files } }, { step: 'hook', key: hookKey });
      notes.push(`${files.length} hook sheets`);
    }
    return { cached: false, note: notes.join(' · ') };
  }

  // F20: phim sub cứng: thoại đọc từ chữ trên hình (OCR), không Whisper; SRT ghép được cũng không dùng.
  // srtFile ghi đường dẫn tuyệt đối như SRT gốc (plan.clips[*].srt), builder dùng để báo CLIPPED khi cắt ngang câu
  async function burnedSpeech(job, { ep, input, cacheDir }, prev, { signal, onPct }) {
    const key = `ocr:${await fingerprint(input)}`;
    const rel = `transcripts/${ep.label}.ocr.srt`;
    if (await isFresh(cacheDir, prev, 'cues', key, [rel])) return { cached: true };
    const { cues } = await readBurnedSubs(input, ep.dur, { cacheDir, label: ep.label, ocr, run, signal, onPct });
    await writeEpisode(cacheDir, ep.label, { cues, transcript: 'ocr', srtFile: path.join(cacheDir, rel) }, { step: 'cues', key });
    await markSeries(job, ep.file, (e) => { e.status.transcript = 'ocr'; });
    return { cached: false, note: `${cues.length} cues · ocr` };
  }

  async function speech(job, ctx, opts) {
    const { s, ep, input, cacheDir } = ctx;
    const { signal, onPct } = opts;
    const prev = await readEpisode(cacheDir, ep.label);
    if (s.subSource === 'burned') return burnedSpeech(job, ctx, prev, opts);
    if (ep.srt && s.srtDir) {
      const srtPath = path.join(s.srtDir, ep.srt);
      const key = `srt:${await fingerprint(srtPath)}`;
      if (await isFresh(cacheDir, prev, 'cues', key)) return { cached: true };
      const cues = await readCues(srtPath);
      await writeEpisode(cacheDir, ep.label, { cues, transcript: 'srt', srtFile: srtPath }, { step: 'cues', key });
      return { cached: false, note: `${cues.length} cues · srt` };
    }
    const key = `whisper:${await fingerprint(input)}`;
    const rel = `transcripts/${ep.label}.srt`;
    if (await isFresh(cacheDir, prev, 'cues', key, [rel])) return { cached: true };
    const { whisperModel, whisperThreads } = await settings.get();
    await transcribe(input, ep.dur, { cacheDir, label: ep.label, model: whisperModel, threads: whisperThreads, run, signal, onPct });
    const cues = await readCues(path.join(cacheDir, rel));
    await writeEpisode(cacheDir, ep.label, { cues, transcript: 'whisper', srtFile: rel }, { step: 'cues', key });
    await markSeries(job, ep.file, (e) => { e.status.transcript = 'whisper'; });
    return { cached: false, note: `${cues.length} cues · whisper` };
  }

  const STEP_FN = { measure, frame, speech };
  const SMOOTH = ['frame', 'speech'];

  return {
    // → { cached, note? }
    async runTask(job, task, { signal, onPct = () => {}, onEvent } = {}) {
      if (task.step === 'claude') {
        if (!planStep) throw new Error('Bước Claude chưa được nối');
        return planStep.run(job, { signal, onPct, onEvent });
      }
      if (task.step === 'subs') {
        if (!subsStep) throw new Error('Bước Dịch sub chưa được nối');
        return subsStep.run(job, { signal, onPct });
      }
      const fn = STEP_FN[task.step];
      if (!fn) throw new Error(`Bước không chạy được: ${task.step}`);
      // Frame / Whisper báo % theo từng nấc lớn: nội suy giữa các nấc cho thanh tiến độ chạy đều
      const smooth = SMOOTH.includes(task.step) ? smoothPct(onPct) : null;
      try {
        return await fn(job, await context(job, task.ep), { signal, onPct: smooth ? smooth.onPct : onPct });
      } finally {
        smooth?.stop();
      }
    },
  };
}
