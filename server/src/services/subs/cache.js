// Cache bản dịch sub theo phim (F18): .dramacut/subs/<nhãn>.json = { key, source, langs: { ko: [câu…] } }, mảng câu
// cùng thứ tự với cues của tập (episodes/<nhãn>.json). key = băm mốc thời gian + chữ của cues: SRT gốc đổi thì bản
// dịch cũ của tập đó bỏ hết. _meta.json giữ ngôn ngữ gốc + bảng tên riêng dùng chung cho cả phim.
import crypto from 'node:crypto';
import path from 'node:path';
import { readJson, writeJsonAtomic } from '../../store.js';

export const subsDir = (cacheDir) => path.join(cacheDir, 'subs');
const epFile = (cacheDir, label) => path.join(subsDir(cacheDir), `${label}.json`);
const metaFile = (cacheDir) => path.join(subsDir(cacheDir), '_meta.json');

export const cuesKey = (cues) => crypto.createHash('sha1').update(JSON.stringify(cues.map((c) => [c.s, c.e, c.t]))).digest('hex').slice(0, 16);

// Bản dịch còn dùng được của một tập (key khớp), không có thì langs rỗng
export async function readEpisodeSubs(cacheDir, label, key) {
  const { data } = await readJson(epFile(cacheDir, label));
  return data?.key === key && data.langs && typeof data.langs === 'object' ? data : { key, langs: {} };
}

export const writeEpisodeSubs = (cacheDir, label, data) => writeJsonAtomic(epFile(cacheDir, label), data);

export async function readMeta(cacheDir) {
  const { data } = await readJson(metaFile(cacheDir));
  return { source: data?.source ?? null, glossary: data?.glossary && typeof data.glossary === 'object' ? data.glossary : {} };
}

export const writeMeta = (cacheDir, meta) => writeJsonAtomic(metaFile(cacheDir), meta);
