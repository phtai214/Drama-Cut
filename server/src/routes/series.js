import { Router } from 'express';
import fs from 'node:fs/promises';
import { HttpError } from '../http-error.js';
import { absoluteDir } from '../services/series-service.js';
import { inspectFolder } from '../services/folder-suggest.js';

export function seriesRoutes({ series, suggestFolders, settings, reveal, queue }) {
  const r = Router();
  r.get('/', async (_req, res) => res.json({ series: await series.list() }));
  // Gợi ý folder phim trong ~/Downloads; known = đã có trong Thư viện
  r.get('/folders', async (req, res) => {
    const { knownSeries } = await settings.get();
    const list = await suggestFolders({ refresh: req.query.refresh === '1' });
    res.json({ folders: list.map((f) => ({ ...f, known: knownSeries.includes(f.videoDir) })) });
  });
  // Folder user vừa chọn bằng hộp thoại: đoán folder tập + folder SRT để hộp thoại báo đúng trước khi quét
  r.post('/folders/inspect', async (req, res) => {
    const dir = absoluteDir(req.body?.videoDir, 'videoDir');
    if (!(await fs.stat(dir).then((st) => st.isDirectory(), () => false))) throw new HttpError(404, 'FOLDER_NOT_FOUND', 'Folder not found');
    const { knownSeries } = await settings.get();
    const f = await inspectFolder(dir);
    res.json({ folder: { ...f, known: knownSeries.includes(f.videoDir) } });
  });
  // Mở folder phim trong Finder: chỉ folder đã có trong Thư viện (không nhận đường dẫn tùy ý từ web)
  r.post('/reveal', async (req, res) => {
    const { knownSeries } = await settings.get();
    const dir = req.body?.videoDir;
    if (!knownSeries.includes(dir)) throw new HttpError(404, 'SERIES_NOT_FOUND', 'Folder not in library');
    try {
      await reveal(dir);
    } catch {
      throw new HttpError(500, 'REVEAL_FAILED', 'Could not open Finder');
    }
    res.json({ ok: true });
  });
  r.post('/scan', async (req, res) => res.json(await series.scan(req.body)));
  // Bỏ khỏi thư viện theo folder (folder đang mất thì không đọc được id)
  r.post('/remove', async (req, res) => {
    await series.remove(req.body?.videoDir);
    res.json({ ok: true });
  });
  r.get('/:id', async (req, res) => res.json(await series.get(req.params.id)));
  r.put('/:id', async (req, res) => res.json(await series.updateMeta(req.params.id, req.body)));
  // Xóa kết quả đo + contact sheet (cache của tool); chặn khi phim đang có job chạy/xếp hàng
  r.post('/:id/clear-cache', async (req, res) => {
    if (queue?.busy(req.params.id)) throw new HttpError(409, 'JOB_RUNNING', 'A job for this series is running');
    res.json(await series.clearCache(req.params.id));
  });
  r.put('/:id/mapping', async (req, res) => res.json(await series.updateMapping(req.params.id, req.body)));
  return r;
}
