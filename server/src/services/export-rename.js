// Đặt tên video export (F11, docs/02 "Tên video export"):
//   video<ID>_hypereels_en_<giây làm tròn>s_<w>x<h>_<editor>_<ddmmyy>.mp4
// Xếp theo số Output trong tên gốc (sort tự nhiên sau khi bỏ "_": Output_6 sau Output5), ID tăng từ
// settings.nextExportId (một bộ đếm chung mọi phim). Xem trước không ghi gì; đổi thật thì "không ghi đè"
// (link rồi mới xóa tên cũ: tên đích có rồi thì link tự lỗi), lưu lịch sử, hoàn tác được.
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { HttpError } from '../http-error.js';
import { createQueue } from '../store.js';
import { mapLimit, PROBE_CONCURRENCY } from './probe.js';
import { renamedSection, undoneSection } from './rename-history.js';

const VIDEO_RE = /\.(mp4|mov|m4v)$/i;
const NAMED_RE = /^video\d+_hypereels_/i;
const EDITOR_RE = /^[a-z0-9._-]+$/i;
const collator = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });
// Cùng trần với settings.nextExportId
export const MAX_ID = 999_999_999;

export const naturalOrder = (a, b) => collator.compare(a.replace(/_/g, ''), b.replace(/_/g, ''));
const pad2 = (n) => String(n).padStart(2, '0');
export const ddmmyy = (d) => `${pad2(d.getDate())}${pad2(d.getMonth() + 1)}${pad2(d.getFullYear() % 100)}`;

export function exportName({ id, secs, w, h, editor, date, ext }) {
  const size = w && h ? `${w}x${h}` : '1080x1920';
  return `video${id}_hypereels_en_${secs}s_${size}_${editor}_${date}${ext.toLowerCase()}`;
}

const exists = (p) => fs.access(p).then(() => true, () => false);
const conflict = (to) => Object.assign(new Error(`${to} exists`), { code: 'EEXIST' });
// Ổ không có hard link (exFAT, SMB): kiểm tra rồi rename. Còn một khe nhỏ giữa hai bước (rename của macOS đè file),
// chỉ xảy ra nếu chương trình khác tạo đúng tên đích trong khe đó
const NO_LINK = new Set(['EPERM', 'ENOTSUP', 'EOPNOTSUPP', 'ENOSYS', 'EXDEV']);

export async function moveNoClobber(from, to) {
  try {
    await fs.link(from, to);
  } catch (err) {
    if (err.code === 'EEXIST') throw conflict(to);
    if (!NO_LINK.has(err.code)) throw err;
    if (await exists(to)) throw conflict(to);
    await fs.rename(from, to);
    return;
  }
  await fs.unlink(from);
}

function absoluteDir(dir) {
  if (typeof dir !== 'string' || !path.isAbsolute(dir) || dir.includes('\0')) throw new HttpError(400, 'BAD_PATH', 'Absolute folder path required');
  return path.resolve(dir);
}

export function createExportRename({ settings, series, probe, history, now = () => new Date() }) {
  // Phim chứa folder Output: folder cha của videoDir là tổ tiên của dir (GD: <phim>/Video(영상) ↔ <phim>/Output)
  async function guessSeries(dir) {
    const list = (await series.list()).filter((s) => s.id && s.videoDir);
    const hits = list.filter((s) => (dir + path.sep).startsWith(path.dirname(s.videoDir) + path.sep));
    return hits.sort((a, b) => b.videoDir.length - a.videoDir.length)[0]?.id ?? null;
  }

  // Chọn "Không gắn phim" (null) thì giữ null; không gửi thì đoán; id lạ thì bỏ
  async function seriesOf(body, dir) {
    if (!('seriesId' in body)) return guessSeries(dir);
    if (body.seriesId == null) return null;
    return (await series.list()).some((x) => x.id === body.seriesId) ? body.seriesId : null;
  }

  async function preview(body = {}) {
    const dir = absoluteDir(body.dir);
    const st = await fs.stat(dir).catch(() => null);
    if (!st?.isDirectory()) throw new HttpError(404, 'DIR_NOT_FOUND', 'Folder not found');
    const s = await settings.get();
    const editor = (s.editor ?? '').trim();
    if (!EDITOR_RE.test(editor)) throw new HttpError(400, 'NO_EDITOR', 'Editor name is missing or not ASCII');
    const startId = body.startId ?? s.nextExportId;
    if (!Number.isInteger(startId) || startId < 1 || startId > MAX_ID) throw new HttpError(400, 'NO_START_ID', 'Starting export ID required');
    // ID nhỏ hơn bộ đếm là ID đã cấp: không cho dùng lại (tên giao đi trùng ID)
    if (s.nextExportId != null && startId < s.nextExportId) throw new HttpError(400, 'START_ID_USED', 'Export ID already used', { next: s.nextExportId });

    const names = (await fs.readdir(dir, { withFileTypes: true }))
      .filter((d) => d.isFile() && !d.name.startsWith('.') && VIDEO_RE.test(d.name)).map((d) => d.name).sort(naturalOrder);
    const date = ddmmyy(now());
    const probed = await mapLimit(names, PROBE_CONCURRENCY, async (file) => {
      if (NAMED_RE.test(file)) return { file, status: 'named' };
      try {
        const p = await probe(path.join(dir, file));
        if (!p.dur) throw new Error('no duration');
        return { file, status: 'ok', dur: p.dur, secs: Math.round(p.dur), w: p.w, h: p.h };
      } catch {
        return { file, status: 'error' };
      }
    });
    let id = startId;
    // APFS mặc định không phân biệt hoa thường: so tên ở dạng chữ thường
    const taken = new Set(names.map((n) => n.toLowerCase()));
    const items = [];
    for (const it of probed) {
      if (it.status !== 'ok') {
        items.push(it);
        continue;
      }
      const to = exportName({ id, secs: it.secs, w: it.w, h: it.h, editor, date, ext: path.extname(it.file) });
      // Tên mới trùng file đang có trong folder (kể cả file đã đặt tên trước đó) → không đổi file này
      if (taken.has(to.toLowerCase())) items.push({ ...it, status: 'conflict', to });
      else {
        taken.add(to.toLowerCase());
        items.push({ ...it, id, to });
        id++;
      }
    }
    if (id - 1 > MAX_ID) throw new HttpError(400, 'NO_START_ID', 'Export IDs out of range');
    const token = crypto.createHash('sha1').update(JSON.stringify([dir, items])).digest('hex').slice(0, 16);
    return { dir, editor, date, startId, nextId: id, seriesId: await seriesOf(body, dir), items, token };
  }

  // Đổi tên và hoàn tác chạy lần lượt: hai cửa sổ cùng bấm không cấp trùng ID, không lùi bộ đếm sai
  const serial = createQueue();

  // Story bible lỗi (folder phim đã dời…) không làm hỏng lần đổi tên đã xong: trả cảnh báo
  async function bibleSafe(seriesId, section) {
    try {
      await history.bible(seriesId, section);
      return [];
    } catch {
      return ['bible-failed'];
    }
  }

  // Tính lại xem trước ở server (không tin danh sách web gửi); folder hoặc bộ đếm đổi từ lúc xem → 409
  const apply = (body = {}) => serial(async () => {
    const p = await preview(body);
    if (body.token !== p.token) throw new HttpError(409, 'PREVIEW_STALE', 'Folder changed since preview', { preview: p });
    const done = [];
    const failed = [];
    for (const it of p.items.filter((i) => i.status === 'ok')) {
      try {
        await moveNoClobber(path.join(p.dir, it.file), path.join(p.dir, it.to));
        done.push({ id: it.id, from: it.file, to: it.to, secs: it.secs });
      } catch (err) {
        failed.push({ file: it.file, to: it.to, code: err.code === 'EEXIST' ? 'conflict' : 'error' });
      }
    }
    if (!done.length) return { entry: null, failed, nextExportId: (await settings.get()).nextExportId, warnings: [] };
    // Lịch sử ghi trước bộ đếm: file đã đổi thì luôn có mục để hoàn tác
    const cur = (await settings.get()).nextExportId ?? 0;
    const nextExportId = Math.max(cur, done.at(-1).id + 1);
    const at = now();
    const entry = { id: `r${at.getTime()}${crypto.randomBytes(3).toString('hex')}`, at: at.toISOString(), dir: p.dir, seriesId: p.seriesId, editor: p.editor, items: done, failed, prevNextId: cur || null, nextId: nextExportId, undoneAt: null };
    await history.save((list) => [entry, ...list]);
    // ID của file lỗi giữa chừng bỏ qua (không cấp lại cho file khác)
    await settings.update({ nextExportId });
    const warnings = await bibleSafe(p.seriesId, renamedSection({ dir: p.dir, at, items: done, nextId: nextExportId }));
    return { entry, failed, nextExportId, warnings };
  });

  // Trả tên cũ (cũng không ghi đè). File chưa trả được (đã dời, tên cũ bị chiếm) giữ lại để bấm Hoàn tác lần nữa.
  // Bộ đếm lùi về chỉ khi trả hết, đây là lần đổi mới nhất và chưa ai dùng ID mới hơn
  const undo = (entryId) => serial(async () => {
    const list = await history.list();
    const entry = list.find((e) => e.id === entryId);
    if (!entry) throw new HttpError(404, 'RENAME_NOT_FOUND', 'Unknown rename');
    if (entry.undoneAt) throw new HttpError(409, 'ALREADY_UNDONE', 'Rename was already undone');
    const restored = [];
    const failed = [];
    for (const it of entry.items) {
      try {
        await moveNoClobber(path.join(entry.dir, it.to), path.join(entry.dir, it.from));
        restored.push(it);
      } catch (err) {
        failed.push({ file: it.to, to: it.from, code: err.code === 'EEXIST' ? 'conflict' : err.code === 'ENOENT' ? 'missing' : 'error' });
      }
    }
    const all = !failed.length;
    const s = await settings.get();
    const newest = list.filter((e) => !e.undoneAt).at(0)?.id === entry.id;
    if (all && newest && s.nextExportId === entry.nextId && entry.prevNextId) await settings.update({ nextExportId: entry.prevNextId });
    const at = now();
    const left = entry.items.filter((it) => !restored.includes(it));
    const saved = await history.save((items) => items.map((e) => (e.id === entry.id
      ? { ...e, items: left.length ? left : e.items, restored: [...(e.restored ?? []), ...restored], undoneAt: all ? at.toISOString() : null, undoFailed: failed }
      : e)));
    const warnings = restored.length ? await bibleSafe(entry.seriesId, undoneSection({ dir: entry.dir, at, items: restored })) : [];
    return { entry: saved.find((e) => e.id === entry.id), restored: restored.length, failed, nextExportId: (await settings.get()).nextExportId, warnings };
  });

  return { preview, apply, undo, history: () => history.list() };
}
