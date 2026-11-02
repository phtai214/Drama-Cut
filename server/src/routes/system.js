import { Router } from 'express';
import { HttpError } from '../http-error.js';
import { ensureWritableDir } from '../services/output-dir.js';

export function systemRoutes({ settings, envCheck, pickFolder, reveal }) {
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

  // Chỉ mở thư mục xuất trong settings (không nhận đường dẫn từ web)
  r.post('/reveal', async (_req, res) => {
    const { outputRoot } = await settings.get();
    if (!(await ensureWritableDir(outputRoot))) throw new HttpError(400, 'OUTPUT_NOT_WRITABLE', 'Output folder is not writable');
    try {
      await reveal(outputRoot);
    } catch {
      throw new HttpError(500, 'REVEAL_FAILED', 'Could not open Finder');
    }
    res.json({ path: outputRoot });
  });

  return r;
}
