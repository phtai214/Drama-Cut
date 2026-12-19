// Ảnh ref nhân vật cho Xưởng hook AI (F16): mỗi nhân vật (ref.who) 3 ảnh toàn thân · outfit · mặt cận.
// Lấy 9 frame quanh thời điểm Claude chọn (±2s, 2 frame/giây), Vision chọn frame thấy rõ mặt + người nhất, cắt bằng
// ffmpeg (mặt phóng lanczos). Chọn lại frame (t) thì chỉ lấy đúng frame đó. Lưu jobs/<id>/refs/cast/ + cast.json.
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { HttpError } from '../../http-error.js';
import { readJson, writeJsonAtomic, createQueue } from '../../store.js';
import { runTool } from '../tool-run.js';
import { asciiSlug } from '../export-hooks.js';
import { refsDir, episodeSource } from '../hooks/refs.js';
import { createPersonDetector } from '../analyze/person.js';
import { SHOTS, cropBoxes, pickFrame } from './cast-crop.js';
import { readEpisode } from '../analyze/episode-file.js';
import { subAt } from '../analyze/frame-score.js';

const WINDOW = 2;
const FACE_SIZE = 768;

export const castDir = (job) => path.join(refsDir(job), 'cast');
const metaFile = (job) => path.join(castDir(job), 'cast.json');
export const castSlug = (who) => asciiSlug(who, 4, 'Ref');
// Ref bối cảnh ("location: phòng ngủ lâu đài") không cắt người: giữ nguyên khung làm 1 ảnh
export const isPlace = (who) => /^(location|bối cảnh|boi canh|place|setting)\b/i.test(String(who).trim());

// Nhân vật duy nhất của hook (giữ thứ tự refs Claude ghi)
export function castOfHook(hook) {
  const seen = new Map();
  for (const r of hook.refs ?? []) if (r.who && !seen.has(r.who)) seen.set(r.who, r);
  return [...seen.values()];
}

export function createCast({ series, ffmpeg = 'ffmpeg', run = runTool, detect = createPersonDetector() }) {
  const queue = createQueue();

  async function readMeta(job) {
    const { data } = await readJson(metaFile(job));
    return data && typeof data === 'object' ? data : {};
  }

  async function list(job, hook) {
    const meta = await readMeta(job);
    return Promise.all(castOfHook(hook).map(async (r) => {
      const m = meta[castSlug(r.who)];
      const place = isPlace(r.who);
      const shots = await Promise.all((place ? ['full'] : SHOTS).map(async (kind) => {
        const file = m?.shots?.[kind];
        return { kind, file: file && (await fs.access(path.join(castDir(job), file)).then(() => true, () => false)) ? file : null };
      }));
      return { who: r.who, slug: castSlug(r.who), place, ep: m?.ep ?? r.ep, t: m?.t ?? r.t, vision: place ? null : m?.vision ?? null, shots, built: shots.every((s) => s.file) };
    }));
  }

  // Frame PNG gốc: t cố định → 1 frame; không thì 9 frame quanh base
  async function frames(src, tmp, { base, exact }) {
    const ss = exact ? Math.max(0, base) : Math.max(0, base - WINDOW);
    const args = ['-hide_banner', '-v', 'error', '-threads', '2', '-ss', ss.toFixed(3), '-i', src.file];
    if (exact) args.push('-frames:v', '1', '-y', path.join(tmp, 'f_01.png'));
    else args.push('-t', String(WINDOW * 2), '-vf', 'fps=2', '-frames:v', '9', '-y', path.join(tmp, 'f_%02d.png'));
    await run(ffmpeg, args);
    const files = (await fs.readdir(tmp)).filter((f) => f.endsWith('.png')).sort().map((f) => path.join(tmp, f));
    return files.map((file, i) => ({ file, t: exact ? ss : ss + i * 0.5 }));
  }

  async function crop(input, box, out, scale) {
    const vf = `crop=${box.w}:${box.h}:${box.x}:${box.y}${scale ? `,scale=${scale}:${scale}:flags=lanczos` : ''}`;
    const tmp = `${out}.${process.pid}.tmp.png`;
    try {
      await run(ffmpeg, ['-hide_banner', '-v', 'error', '-i', input, '-vf', vf, '-frames:v', '1', '-y', tmp]);
      await fs.rename(tmp, out);
    } finally {
      await fs.rm(tmp, { force: true });
    }
  }

  async function buildOne(job, ref, t) {
    const s = await series.get(job.seriesId);
    const src = episodeSource(s, ref.ep);
    await fs.access(src.file).catch(() => { throw new HttpError(404, 'NOT_FOUND', 'Video file missing'); });
    const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'dc-cast-'));
    try {
      const place = isPlace(ref.who);
      // Bối cảnh: đúng frame Claude chọn, không cần Vision
      const list = await frames(src, tmp, { base: t ?? ref.t0 ?? ref.t, exact: place || t != null });
      const dets = place ? null : await detect(list.map((f) => f.file));
      // F20: ảnh ref hook AI không được dính sub cứng: tránh frame nằm trong câu OCR
      const cues = s.subSource === 'burned' && !place ? (await readEpisode(job.cacheDir, src.label))?.cues : null;
      const idx = Math.max(0, dets ? pickFrame(dets, cues ? list.map((f) => subAt(cues, f.t)) : []) : 0);
      const chosen = list[idx] ?? list[0];
      if (!chosen) throw new HttpError(500, 'CAST_FAILED', 'No frame extracted');
      const det = dets?.[idx] ?? null;
      const boxes = det?.w ? cropBoxes(det) : null;
      const slug = castSlug(ref.who);
      const shots = {};
      await fs.mkdir(castDir(job), { recursive: true });
      for (const kind of place ? ['full'] : SHOTS) {
        const file = `${slug}_${kind}.png`;
        if (boxes) await crop(chosen.file, boxes[kind], path.join(castDir(job), file), kind === 'face' ? FACE_SIZE : null);
        else await fs.copyFile(chosen.file, path.join(castDir(job), file));
        shots[kind] = file;
      }
      return { slug, entry: { who: ref.who, ep: ref.ep, t: Number(chosen.t.toFixed(3)), vision: Boolean(boxes?.vision), shots, at: new Date().toISOString() } };
    } finally {
      await fs.rm(tmp, { recursive: true, force: true });
    }
  }

  // body: {} = dựng mọi nhân vật chưa có ảnh; { who, t? } = dựng lại một nhân vật (t: chọn lại frame)
  function build(job, hook, body = {}) {
    return queue(async () => {
      const meta = await readMeta(job);
      const current = await list(job, hook);
      const targets = body.who
        ? castOfHook(hook).filter((r) => r.who === body.who)
        : castOfHook(hook).filter((r) => !current.find((c) => c.who === r.who)?.built);
      if (body.who && !targets.length) throw new HttpError(404, 'NOT_FOUND', 'Unknown character');
      for (const r of targets) {
        const t = body.who && Number.isFinite(body.t) ? body.t : null;
        const { slug, entry } = await buildOne(job, r, t);
        meta[slug] = entry;
      }
      if (targets.length) await writeJsonAtomic(metaFile(job), meta);
      return list(job, hook);
    });
  }

  return { list, build, filePath: (job, file) => path.join(castDir(job), path.basename(file)) };
}
