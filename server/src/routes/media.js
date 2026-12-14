import { Router } from 'express';
import { resolveAllowed } from '../services/media-guard.js';

export function mediaRoutes({ settings, proxy }) {
  const r = Router();
  // Tập gốc trình duyệt không phát được: xin bản xem H.264 (dựng nền, web hỏi lại tới khi ready)
  r.post('/proxy', async (req, res) => {
    const { knownSeries } = await settings.get();
    res.json(await proxy.request(await resolveAllowed(req.body?.path, knownSeries)));
  });
  r.get('/', async (req, res, next) => {
    const { knownSeries } = await settings.get();
    const file = await resolveAllowed(req.query.path, knownSeries);
    // sendFile lo Range/206, ETag, Content-Type; dotfiles 'allow' vì cache nằm trong .dramacut/
    res.sendFile(file, { dotfiles: 'allow', acceptRanges: true }, (err) => err && !res.headersSent && next(err));
  });
  return r;
}
