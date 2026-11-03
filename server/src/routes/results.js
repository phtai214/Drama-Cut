import { Router } from 'express';
import { HttpError } from '../http-error.js';

// Studio (F08): đọc kết quả job, sóng âm/ảnh frame theo clip trong plan, render preview từng timeline
export function resultRoutes({ results, previews, peaks, frames }) {
  const r = Router();

  r.get('/:jobId', async (req, res) => {
    const model = await results.load(req.params.jobId);
    // Trạng thái preview mỗi timeline để web biết bản nào đã có sẵn
    const status = await Promise.all(model.timelines.map((t) => (t.segments ? previews.status(req.params.jobId, t.name).catch(() => ({ status: 'none' })) : { status: 'none' })));
    model.timelines.forEach((t, i) => { t.preview = status[i]; });
    res.json(model);
  });

  r.get('/:jobId/peaks/:clip', async (req, res) => {
    const { job, plan, file } = await results.clipPath(req.params.jobId, req.params.clip);
    const label = plan.clips[req.params.clip].label ?? req.params.clip;
    res.json(await peaks.get(job.cacheDir, label, file));
  });

  r.get('/:jobId/frame', async (req, res, next) => {
    const f = Number(req.query.f);
    if (!Number.isInteger(f) || f < 0) throw new HttpError(400, 'BAD_FRAME', 'Frame must be a non-negative integer');
    const { job, plan, file } = await results.clipPath(req.params.jobId, String(req.query.clip ?? ''));
    const c = plan.clips[req.query.clip];
    const fps = c.fps ?? plan.fps;
    const out = await frames.get(job.cacheDir, c.label ?? req.query.clip, file, f, fps[0] / fps[1]);
    res.sendFile(out, { dotfiles: 'allow', maxAge: '1d' }, (err) => err && !res.headersSent && next(err));
  });

  r.post('/:jobId/preview/:name', async (req, res) => res.json(await previews.request(req.params.jobId, req.params.name)));

  return r;
}
