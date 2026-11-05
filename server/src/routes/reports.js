import fs from 'node:fs/promises';
import path from 'node:path';
import { Router } from 'express';
import { HttpError } from '../http-error.js';

const VIDEO_RE = /\.(mp4|mov|m4v)$/i;

// Báo cáo (F11): bảng creative mọi batch + chỉ tiêu + thống kê
export function reportRoutes({ reports }) {
  const r = Router();
  r.get('/', async (_req, res) => res.json(await reports.load()));
  return r;
}

// Video export (F11): đặt tên (xem trước → đổi → hoàn tác, lịch sử), quét ngược (chạy nền, sửa tay kết quả)
export function exportRoutes({ rename, matcher, reveal }) {
  const r = Router();

  // Video trong một folder (chọn video để quét ngược); chỉ đọc tên + kích thước
  r.get('/videos', async (req, res) => {
    const dir = String(req.query.dir ?? '');
    if (!path.isAbsolute(dir) || dir.includes('\0')) throw new HttpError(400, 'BAD_PATH', 'Absolute folder path required');
    const ents = await fs.readdir(dir, { withFileTypes: true }).catch(() => null);
    if (!ents) throw new HttpError(404, 'DIR_NOT_FOUND', 'Folder not found');
    const names = ents.filter((d) => d.isFile() && !d.name.startsWith('.') && VIDEO_RE.test(d.name)).map((d) => d.name);
    // File bị xóa giữa lúc liệt kê thì bỏ qua
    const videos = (await Promise.all(names.map(async (name) => {
      const st = await fs.stat(path.join(dir, name)).catch(() => null);
      return st ? { name, file: path.join(dir, name), size: st.size } : null;
    }))).filter(Boolean);
    res.json({ dir: path.resolve(dir), videos: videos.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true })) });
  });

  r.post('/rename/preview', async (req, res) => res.json(await rename.preview(req.body)));
  r.post('/rename', async (req, res) => res.json(await rename.apply(req.body)));
  r.get('/renames', async (_req, res) => res.json({ renames: await rename.history() }));
  r.post('/renames/:id/undo', async (req, res) => res.json(await rename.undo(req.params.id)));
  // Chỉ mở folder đã đổi tên (có trong lịch sử), không nhận đường dẫn tùy ý
  r.post('/renames/:id/reveal', async (req, res) => {
    const entry = (await rename.history()).find((e) => e.id === req.params.id);
    if (!entry) throw new HttpError(404, 'RENAME_NOT_FOUND', 'Unknown rename');
    try {
      await reveal(entry.dir);
    } catch {
      throw new HttpError(500, 'REVEAL_FAILED', 'Could not open Finder');
    }
    res.json({ dir: entry.dir });
  });

  r.get('/matches', async (_req, res) => res.json({ matches: await matcher.list() }));
  r.post('/match', async (req, res) => res.json(await matcher.start(req.body)));
  r.get('/match/:id', async (req, res) => res.json(await matcher.get(req.params.id)));
  r.post('/match/:id/cancel', async (req, res) => res.json(await matcher.cancel(req.params.id)));
  r.put('/match/:id/videos/:index', async (req, res) => res.json(await matcher.edit(req.params.id, req.params.index, req.body)));
  return r;
}
