// File của Xưởng hook AI (F16): tải kết quả Higgsfield về máy, đẩy ảnh ref lên URL ký sẵn (presigned PUT),
// chép kết quả sang batch khi Xuất. Chỉ https, kiểm loại + dung lượng, không bao giờ ghi đè file có sẵn.
import fs from 'node:fs/promises';
import { createWriteStream } from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { HttpError } from '../../http-error.js';

export const LIMITS = { image: 60 * 1024 * 1024, video: 800 * 1024 * 1024 };
const TIMEOUT_MS = { image: 120_000, video: 600_000 };
const EXT = { 'image/png': '.png', 'image/jpeg': '.jpg', 'image/webp': '.webp', 'image/gif': '.gif', 'video/mp4': '.mp4', 'video/quicktime': '.mov', 'video/webm': '.webm' };
const MIME = Object.fromEntries(Object.entries(EXT).map(([k, v]) => [v, k]));
MIME['.jpeg'] = 'image/jpeg';

export const mimeOf = (file) => MIME[path.extname(file).toLowerCase()] ?? null;

export function checkUrl(url) {
  let u;
  try {
    u = new URL(url);
  } catch {
    throw new HttpError(400, 'BAD_URL', 'Invalid result URL');
  }
  if (u.protocol !== 'https:') throw new HttpError(400, 'BAD_URL', 'Only https result URLs are accepted');
  return u;
}

// url → file trong dir (tên base + đuôi theo content-type). → { file, bytes, mime }
export async function download(url, dir, base, { kind, fetchImpl = fetch } = {}) {
  checkUrl(url);
  const res = await fetchImpl(url, { signal: AbortSignal.timeout(TIMEOUT_MS[kind]), redirect: 'follow' });
  if (!res.ok || !res.body) throw new HttpError(502, 'DOWNLOAD_FAILED', `Download failed (${res.status})`);
  const mime = String(res.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase();
  if (!EXT[mime] || !mime.startsWith(`${kind}/`)) throw new HttpError(502, 'DOWNLOAD_TYPE', `Unexpected content type ${mime || 'none'}`);
  const declared = Number(res.headers.get('content-length'));
  if (declared > LIMITS[kind]) throw new HttpError(502, 'DOWNLOAD_TOO_BIG', 'Result file is too large');
  await fs.mkdir(dir, { recursive: true });
  const file = `${base}${EXT[mime]}`;
  const full = path.join(dir, file);
  const tmp = `${full}.part`;
  let bytes = 0;
  const counter = new TransformStream({
    transform(chunk, ctl) {
      bytes += chunk.byteLength;
      if (bytes > LIMITS[kind]) ctl.error(new HttpError(502, 'DOWNLOAD_TOO_BIG', 'Result file is too large'));
      else ctl.enqueue(chunk);
    },
  });
  try {
    await pipeline(Readable.fromWeb(res.body.pipeThrough(counter)), createWriteStream(tmp));
    await fs.rename(tmp, full);
  } catch (err) {
    await fs.rm(tmp, { force: true });
    throw err;
  }
  return { file, bytes, mime };
}

// PUT ảnh ref lên URL ký sẵn của media_upload (Higgsfield chỉ ký content-type + host)
export async function putUpload(uploadUrl, file, { contentType, fetchImpl = fetch } = {}) {
  checkUrl(uploadUrl);
  const body = await fs.readFile(file);
  const res = await fetchImpl(uploadUrl, { method: 'PUT', body, headers: { 'Content-Type': contentType ?? mimeOf(file) ?? 'application/octet-stream' }, signal: AbortSignal.timeout(120_000) });
  if (!res.ok) throw new HttpError(502, 'UPLOAD_FAILED', `Upload failed (${res.status})`);
}

// Tên chưa có trong dir: GD_V11_AI_Hook.mp4 → GD_V11_AI_Hook_2.mp4 …
export async function freeName(dir, name) {
  const ext = path.extname(name);
  const stem = name.slice(0, name.length - ext.length);
  for (let i = 1; i < 1000; i++) {
    const candidate = i === 1 ? name : `${stem}_${i}${ext}`;
    try {
      await fs.access(path.join(dir, candidate));
    } catch {
      return candidate;
    }
  }
  throw new HttpError(409, 'NAME_TAKEN', 'Too many files with the same name');
}

// [{ src, name }] → chép vào dir, không ghi đè (COPYFILE_EXCL). → tên đã ghi
export async function exportFiles(dir, items) {
  await fs.mkdir(dir, { recursive: true });
  const out = [];
  for (const it of items) {
    const name = await freeName(dir, it.name);
    await fs.copyFile(it.src, path.join(dir, name), fs.constants.COPYFILE_EXCL);
    out.push(name);
  }
  return out;
}
