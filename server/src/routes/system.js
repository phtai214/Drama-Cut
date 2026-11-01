import { Router } from 'express';
import { HttpError } from '../http-error.js';

export function systemRoutes({ settings, envCheck, pickFolder }) {
  const r = Router();

  r.get('/env', async (req, res) => {
    const { whisperModel } = await settings.get();
    res.json(await envCheck.check({ whisperModel, refresh: req.query.refresh === '1' }));
  });

  r.post('/pick-folder', async (req, res) => {
    const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.slice(0, 200) : undefined;
    try {
      res.json(await pickFolder(prompt));
    } catch {
      throw new HttpError(500, 'PICKER_FAILED', 'Folder dialog failed');
    }
  });

  return r;
}
