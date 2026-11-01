import { Router } from 'express';

export function settingsRoutes({ settings, hub }) {
  const r = Router();
  r.get('/', async (_req, res) => res.json(await settings.get()));
  r.put('/', async (req, res) => {
    const next = await settings.update(req.body);
    // Báo các tab khác đang mở để áp ngay (đổi theme ở tab này, tab kia đổi theo)
    hub.broadcast('settings', next);
    res.json(next);
  });
  return r;
}
