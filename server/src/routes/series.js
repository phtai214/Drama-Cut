import { Router } from 'express';

export function seriesRoutes({ series, suggestFolders, settings }) {
  const r = Router();
  r.get('/', async (_req, res) => res.json({ series: await series.list() }));
  // Gợi ý folder phim trong ~/Downloads; known = đã có trong Thư viện
  r.get('/folders', async (req, res) => {
    const { knownSeries } = await settings.get();
    const list = await suggestFolders({ refresh: req.query.refresh === '1' });
    res.json({ folders: list.map((f) => ({ ...f, known: knownSeries.includes(f.videoDir) })) });
  });
  r.post('/scan', async (req, res) => res.json(await series.scan(req.body)));
  // Bỏ khỏi thư viện theo folder (folder đang mất thì không đọc được id)
  r.post('/remove', async (req, res) => {
    await series.remove(req.body?.videoDir);
    res.json({ ok: true });
  });
  r.get('/:id', async (req, res) => res.json(await series.get(req.params.id)));
  r.put('/:id', async (req, res) => res.json(await series.updateMeta(req.params.id, req.body)));
  r.put('/:id/mapping', async (req, res) => res.json(await series.updateMapping(req.params.id, req.body)));
  return r;
}
