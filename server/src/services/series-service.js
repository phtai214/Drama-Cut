// Nghiệp vụ series: quét (đo + ghép + ghi series.json + đăng ký knownSeries), sửa map, sửa tên/mã,
// bỏ khỏi thư viện, làm thumbnail chạy nền. Tiến độ phát qua SSE: series-scan, series-thumbs, series.
import fs from 'node:fs/promises';
import path from 'node:path';
import { HttpError } from '../http-error.js';
import { scanSeries } from './scan/index.js';
import { applyWarnings } from './scan/warnings.js';
import { LABEL_RE, compareEpisodes } from './scan/labels.js';
import { createSeriesStore, uniqueId, cacheDir } from './series-store.js';
import { makeThumbs, defaultRun as ffmpegOnce } from './analyze/sheets.js';
import { detectBurnedSubs } from './analyze/burned-detect.js';
import { createOcr } from './analyze/ocr.js';
import { episodeDir } from './folder-suggest.js';

const MAX_CHANGES = 2000;
const CODE_RE = /^[A-Z0-9]{1,8}$/;
export const SUB_SOURCES = ['srt', 'burned'];

export function absoluteDir(value, code) {
  if (typeof value !== 'string' || !value || value.includes('\0') || !path.isAbsolute(value)) {
    throw new HttpError(400, 'BAD_PATH', 'Absolute folder path required', { field: code });
  }
  return path.resolve(value);
}

const isDir = (p) => fs.stat(p).then((st) => st.isDirectory(), () => false);

// Bản tóm tắt cho bảng Thư viện
export function summarize({ videoDir, missing, series }) {
  if (!series) return { videoDir, missing, unscanned: !missing };
  const eps = series.episodes;
  return {
    id: series.id,
    title: series.title,
    code: series.code,
    kind: series.kind,
    videoDir,
    missing,
    poster: series.poster ?? null,
    episodes: eps.length,
    // Tập đã phân tích = đã đo (shot + đầu/đuôi) và có thoại (SRT hoặc Whisper). Cờ `understood` chưa bước nào ghi
    // (F15: thẻ Thư viện vì thế luôn 0/85), giữ lại để không lệch nếu sau này có
    analyzed: eps.filter((ep) => ep.status?.understood || (ep.status?.scenes && ep.status?.edges && ep.status?.transcript)).length,
    totalDur: Math.round(eps.reduce((s, ep) => s + (ep.dur ?? 0), 0) * 1000) / 1000,
    warnings: eps.filter((ep) => ep.warn.length).length,
    // Số tập đã có kết quả đo/contact sheet (Thư viện hiện "Xóa cache phân tích")
    cached: eps.filter((ep) => ep.status?.scenes || ep.status?.sheets).length,
    seqFps: series.seqFps ?? null,
    // F20: phim sub cứng (Thư viện gắn nhãn "Sub cứng")
    subSource: series.subSource ?? 'srt',
    scannedAt: series.scannedAt ?? null,
    // Batch kế tiếp (trang chọn phim của Tạo output hiện "Bắt đầu BatchNN")
    nextBatch: series.nextBatch ?? 1,
  };
}

function applyChange(series, change) {
  const ep = series.episodes.find((e) => e.file === change?.file);
  if (!ep) return 'file';
  if ('label' in change) {
    if (change.label !== null && !LABEL_RE.test(change.label)) return 'label';
    Object.assign(ep, { label: change.label, labelManual: true });
  }
  if ('srt' in change) {
    if (change.srt !== null && !series.srtFiles.some((s) => s.file === change.srt)) return 'srt';
    Object.assign(ep, { srt: change.srt, srtManual: true });
  }
  if ('branch' in change) {
    if (typeof change.branch !== 'boolean') return 'branch';
    ep.branch = change.branch;
  }
  return null;
}

// ocr: đọc chữ trên hình (F20), dùng để đoán phim sub cứng lúc quét
export function createSeriesService({ settings, hub, probe, runFfmpeg, store = createSeriesStore(), ocr = createOcr() }) {
  const thumbing = new Map();
  const pending = new Set();
  const guessing = new Set();

  // F20: folder không có SRT → đọc thử vài frame; có sub in sẵn thì tự đặt nguồn phụ đề "burned" (editor chưa chọn tay).
  // Đoán một lần mỗi phim (subGuess lưu lại); OCR không chạy được thì thôi, editor vẫn chọn tay được
  function startGuess(series) {
    if (series.srtFiles.length || series.subGuess || series.subSourceManual || guessing.has(series.id)) return;
    guessing.add(series.id);
    const job = detectBurnedSubs(series, { run: runFfmpeg ?? ffmpegOnce, ocr })
      .then((guess) => store.update(series.videoDir, (s) => {
        s.subGuess = guess;
        if (guess.burned && !s.subSourceManual && !s.srtFiles.length) s.subSource = 'burned';
        return applyWarnings(s);
      }))
      .then((s) => hub.broadcast('series', { id: s.id }))
      .catch((err) => console.warn('[series] đoán sub cứng lỗi:', err.message))
      .finally(() => {
        guessing.delete(series.id);
        pending.delete(job);
      });
    pending.add(job);
  }

  const known = async () => (await settings.get()).knownSeries;
  const find = async (id) => store.findById(await known(), id);

  async function register(videoDir) {
    const list = await known();
    if (!list.includes(videoDir)) await settings.update({ knownSeries: [...list, videoDir] });
  }

  // Chạy nền; đang chạy cho phim này thì đánh dấu chạy lại một lần khi xong
  function startThumbs(series) {
    if (thumbing.has(series.id)) {
      thumbing.set(series.id, true);
      return;
    }
    thumbing.set(series.id, false);
    const onProgress = (p) => hub.broadcast('series-thumbs', { id: series.id, ...p });
    const job = makeThumbs(series, { run: runFfmpeg, onProgress })
      .then(({ thumbs, poster }) => store.update(series.videoDir, (s) => {
        s.episodes.forEach((ep) => thumbs[ep.file] && (ep.thumb = thumbs[ep.file]));
        if (poster) s.poster = poster;
        return s;
      }))
      .then((s) => hub.broadcast('series', { id: s.id }))
      .catch((err) => console.warn('[series] thumbnail lỗi:', err.message))
      .finally(async () => {
        const again = thumbing.get(series.id);
        thumbing.delete(series.id);
        // Việc chạy lại vào pending trước khi việc này rời đi, để whenIdle() không trả sớm
        if (again) {
          const s = await store.read(series.videoDir).catch(() => null);
          if (s) startThumbs(s);
        }
        pending.delete(job);
      });
    pending.add(job);
  }

  async function scan(body) {
    const picked = absoluteDir(body?.videoDir, 'videoDir');
    const videoDir = (await isDir(picked)) ? await episodeDir(picked) : picked;
    let srtDir;
    if (body?.srtDir != null) {
      srtDir = absoluteDir(body.srtDir, 'srtDir');
      if (!(await isDir(srtDir))) throw new HttpError(404, 'SRT_FOLDER_NOT_FOUND', 'SRT folder not found');
    }
    const series = await store.run(videoDir, async () => {
      const previous = await store.read(videoDir);
      const onProgress = (p) => hub.broadcast('series-scan', { videoDir, ...p });
      const next = await scanSeries({ videoDir, srtDir, probe, previous, onProgress });
      // Đã đoán "burned" tự động mà giờ folder có SRT (vừa chọn folder SRT) thì quay về SRT
      if (next.srtFiles.length && next.subSource === 'burned' && !next.subSourceManual) applyWarnings(Object.assign(next, { subSource: 'srt' }));
      if (!next.id) {
        const taken = new Set((await store.list(await known())).map((x) => x.series?.id).filter(Boolean));
        next.id = uniqueId(next.code, taken);
      }
      return store.write(next);
    });
    await register(videoDir);
    hub.broadcast('series', { id: series.id });
    startThumbs(series);
    startGuess(series);
    return series;
  }

  async function updateMapping(id, body) {
    const changes = body?.episodes;
    if (!Array.isArray(changes) || !changes.length || changes.length > MAX_CHANGES) throw new HttpError(400, 'VALIDATION', 'episodes[] required', { fields: ['episodes'] });
    const { videoDir } = await find(id);
    const next = await store.update(videoDir, (s) => {
      const fields = [];
      changes.forEach((c, i) => {
        const bad = applyChange(s, c);
        if (bad) fields.push(`episodes.${i}.${bad}`);
      });
      if (fields.length) throw new HttpError(400, 'VALIDATION', 'Invalid mapping', { fields });
      s.episodes.sort(compareEpisodes);
      return applyWarnings(s);
    });
    hub.broadcast('series', { id });
    return next;
  }

  async function updateMeta(id, body) {
    const patch = {};
    const fields = [];
    if (body?.title !== undefined) {
      const t = typeof body.title === 'string' ? body.title.trim() : '';
      if (t && t.length <= 200) patch.title = t;
      else fields.push('title');
    }
    if (body?.code !== undefined) {
      const c = typeof body.code === 'string' ? body.code.trim().toUpperCase() : '';
      if (CODE_RE.test(c)) patch.code = c;
      else fields.push('code');
    }
    if (body?.kind !== undefined) {
      if (['original', 'supplied'].includes(body.kind)) patch.kind = body.kind;
      else fields.push('kind');
    }
    // F20: nguồn phụ đề do editor chọn ở Wizard bước 1 thì không bị quét lại / đoán tự động ghi đè
    if (body?.subSource !== undefined) {
      if (SUB_SOURCES.includes(body.subSource)) Object.assign(patch, { subSource: body.subSource, subSourceManual: true });
      else fields.push('subSource');
    }
    if (fields.length) throw new HttpError(400, 'VALIDATION', 'Invalid series fields', { fields });
    const { videoDir } = await find(id);
    const next = await store.update(videoDir, (s) => applyWarnings({ ...s, ...patch }));
    hub.broadcast('series', { id });
    return next;
  }

  // Chỉ bỏ khỏi danh sách; .dramacut/ và video giữ nguyên
  async function remove(videoDirRaw) {
    const videoDir = absoluteDir(videoDirRaw, 'videoDir');
    const list = await known();
    if (!list.includes(videoDir)) throw new HttpError(404, 'SERIES_NOT_FOUND', 'Folder not in library');
    await settings.update({ knownSeries: list.filter((d) => d !== videoDir) });
    hub.broadcast('series', { videoDir, removed: true });
  }

  // Chỉ xóa episodes/ và sheets/ trong .dramacut; transcripts Whisper (tốn thời gian), thumbs, jobs, story-bible giữ nguyên
  async function clearCache(id) {
    const { videoDir } = await find(id);
    for (const sub of ['episodes', 'sheets']) await fs.rm(path.join(cacheDir(videoDir), sub), { recursive: true, force: true });
    const next = await store.update(videoDir, (s) => {
      s.episodes.forEach((ep) => Object.assign(ep.status, { scenes: false, edges: false, sheets: false }));
      return s;
    });
    hub.broadcast('series', { id });
    return next;
  }

  return {
    clearCache,
    list: async () => (await store.list(await known())).map(summarize),
    get: find,
    // Đọc → sửa → ghi series.json trong hàng đợi của folder (job giữ số Batch/V)
    update: async (id, fn) => store.update((await find(id)).videoDir, fn),
    scan,
    updateMapping,
    updateMeta,
    remove,
    // Chờ mọi việc nền xong (test dọn thư mục tạm, tắt server)
    async whenIdle() {
      while (pending.size) await Promise.allSettled([...pending]);
    },
  };
}
