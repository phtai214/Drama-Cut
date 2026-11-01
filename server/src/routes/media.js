import { Router } from 'express';
import { resolveAllowed } from '../services/media-guard.js';

export function mediaRoutes({ settings }) {
  const r = Router();
  r.get('/', async (req, res, next) => {
    const { knownSeries } = await settings.get();
    const file = await resolveAllowed(req.query.path, knownSeries);
    // sendFile lo Range/206, ETag, Content-Type; dotfiles 'allow' vì cache nằm trong .dramacut/
    res.sendFile(file, { dotfiles: 'allow', acceptRanges: true }, (err) => err && !res.headersSent && next(err));
  });
  return r;
}
