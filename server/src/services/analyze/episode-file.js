// .dramacut/episodes/<nhãn>.json: kết quả đo từng tập (docs/02). Mỗi bước ghi phần của mình, giữ nguyên phần khác
// (summary/beats do Claude ghi ở F07). Mỗi file một hàng đợi ghi để hai bước không đè nhau.
import fs from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';
import Ajv from 'ajv';
import { readJson, writeJsonAtomic, createQueue } from '../../store.js';

const validate = new Ajv({ allErrors: true }).compile(createRequire(import.meta.url)('../../schemas/episode.schema.json'));

// Đổi tham số thuật toán của bước nào thì tăng số ở đây để cache cũ tự làm lại
export const STEP_VERSION = { measure: 1, frame: 1, hook: 1, cues: 1 };

export const episodeFile = (cacheDir, label) => path.join(cacheDir, 'episodes', `${label}.json`);

const queues = new Map();
const inQueue = (file, task) => {
  if (!queues.has(file)) queues.set(file, createQueue());
  return queues.get(file)(task);
};

export async function readEpisode(cacheDir, label) {
  const { data } = await readJson(episodeFile(cacheDir, label)).catch(() => ({ data: null }));
  return data && validate(data) ? data : null;
}

// patch: trường cần ghi; cacheEntry: { step, key } đánh dấu bước đã xong với dấu vân tay nào
export function writeEpisode(cacheDir, label, patch, cacheEntry) {
  const file = episodeFile(cacheDir, label);
  return inQueue(file, async () => {
    const prev = (await readEpisode(cacheDir, label)) ?? { label };
    const next = { ...prev, ...patch, label };
    if (cacheEntry) next.cache = { ...prev.cache, [cacheEntry.step]: { v: STEP_VERSION[cacheEntry.step], key: cacheEntry.key } };
    if (!validate(next)) {
      console.error('[episode] sai schema', label, validate.errors);
      throw Object.assign(new Error(`episodes/${label}.json sai schema`), { code: 'EPISODE_INVALID' });
    }
    await writeJsonAtomic(file, next);
    return next;
  });
}

// Dấu vân tay file: đổi nội dung (ghi đè, cắt lại) thì mtime/size đổi
export async function fingerprint(file) {
  const st = await fs.stat(file);
  return `${st.size}:${Math.round(st.mtimeMs)}`;
}

const exists = (p) => fs.access(p).then(() => true, () => false);

// Bước đã có kết quả với đúng dấu vân tay + phiên bản, và file ảnh/SRT nó tạo vẫn còn
export async function isFresh(cacheDir, ep, step, key, files = []) {
  const c = ep?.cache?.[step];
  if (!c || c.v !== STEP_VERSION[step] || c.key !== key) return false;
  for (const rel of files) if (!(await exists(path.join(cacheDir, rel)))) return false;
  return true;
}
