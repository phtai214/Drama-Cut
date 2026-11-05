// Đọc/ghi <folder video>/.dramacut/series.json. Mỗi folder một hàng đợi ghi riêng (quét, sửa map, ghi thumbnail
// không đè nhau). File hỏng hoặc sai schema: sao lưu cạnh bên rồi coi như chưa quét, không xóa file của user.
import fs from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';
import Ajv from 'ajv';
import { readJson, writeJsonAtomic, createQueue } from '../store.js';
import { HttpError } from '../http-error.js';

const schema = createRequire(import.meta.url)('../schemas/series.schema.json');
const validate = new Ajv({ allErrors: true }).compile(schema);

export const cacheDir = (videoDir) => path.join(videoDir, '.dramacut');
export const seriesFile = (videoDir) => path.join(cacheDir(videoDir), 'series.json');

// series.json của một job (job.cacheDir = .dramacut): validator cần biết tập nhánh + thứ tự tập. Thiếu/hỏng → null
export const readJobSeries = (job) => readJson(path.join(job.cacheDir, 'series.json')).then((r) => r.data ?? null, () => null);

// Mã phim → id ổn định dùng trong URL ("GD" → "gd", trùng thì "gd-2")
export function uniqueId(code, taken) {
  const base = String(code).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 32) || 'series';
  let id = base;
  for (let i = 2; taken.has(id); i++) id = `${base}-${i}`;
  return id;
}

const isDir = (p) => fs.stat(p).then((st) => st.isDirectory(), () => false);

const NOT_WRITABLE = new Set(['EACCES', 'EPERM', 'EROFS']);

export function createSeriesStore() {
  const queues = new Map();
  const run = (videoDir, task) => {
    if (!queues.has(videoDir)) queues.set(videoDir, createQueue());
    return queues.get(videoDir)(task);
  };

  async function read(videoDir) {
    const file = seriesFile(videoDir);
    const { data, corrupt } = await readJson(file).catch(() => ({ data: null }));
    if (!corrupt && (!data || validate(data))) return data;
    const backup = `${file}.bak-${Date.now()}`;
    await fs.copyFile(file, backup).catch(() => {});
    console.warn(`[series] series.json hỏng hoặc sai schema, đã sao lưu: ${backup}`);
    return null;
  }

  async function write(series) {
    if (!validate(series)) {
      console.error('[series] series sai schema', validate.errors);
      throw new HttpError(500, 'SERIES_INVALID', 'Series data failed validation');
    }
    try {
      await writeJsonAtomic(seriesFile(series.videoDir), series);
    } catch (err) {
      if (NOT_WRITABLE.has(err.code)) throw new HttpError(409, 'CACHE_NOT_WRITABLE', 'Cannot write .dramacut in the video folder');
      throw err;
    }
    return series;
  }

  // Mọi folder đã biết, kể cả folder đang mất (ổ rời đã rút) để web vẫn hiện
  async function list(knownSeries) {
    return Promise.all(knownSeries.map(async (videoDir) => {
      const missing = !(await isDir(videoDir));
      return { videoDir, missing, series: missing ? null : await read(videoDir) };
    }));
  }

  async function findById(knownSeries, id) {
    const hit = (await list(knownSeries)).find((x) => x.series?.id === id);
    if (!hit) throw new HttpError(404, 'SERIES_NOT_FOUND', 'Unknown series');
    return hit.series;
  }

  // Đọc → sửa → ghi trong hàng đợi của folder
  function update(videoDir, fn) {
    return run(videoDir, async () => {
      const current = await read(videoDir);
      if (!current) throw new HttpError(404, 'SERIES_NOT_FOUND', 'Unknown series');
      return write(await fn(current));
    });
  }

  return { read, write, list, findById, update, run };
}
