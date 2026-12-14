import { Router } from 'express';
import { HttpError } from '../http-error.js';

// Studio (F08): đọc kết quả job, sóng âm/ảnh frame theo clip trong plan, render preview 540p từng timeline
// (Studio phát thẳng video gốc từ 04/11/2026; route render giữ cho bản kiểm cuối)
// F09: lưu plan đã chỉnh, về bản Claude, QA điểm cắt, Xuất (thử trước / ghi / mở Finder)
export function resultRoutes({ results, planEdit, qa, exporter, queue, reveal, previews, peaks, frames }) {
  const r = Router();

  r.get('/:jobId', async (req, res) => res.json(await results.load(req.params.jobId)));
  r.put('/:jobId/plan', async (req, res) => res.json(await planEdit.save(req.params.jobId, req.body)));
  r.post('/:jobId/plan/restore', async (req, res) => res.json(await planEdit.restore(req.params.jobId, req.body)));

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

  r.get('/:jobId/qa/:name', async (req, res) => res.json(await qa.check(req.params.jobId, req.params.name)));
  r.post('/:jobId/export/check', async (req, res) => res.json(await exporter.check(req.params.jobId, req.body)));
  r.post('/:jobId/export', async (req, res) => {
    const out = await exporter.run(req.params.jobId, req.body);
    // Hàng đợi luôn mở đúng thư mục xuất gần nhất (job có thể không còn trong hàng đợi: bỏ qua)
    await queue?.setExported(req.params.jobId, { dir: out.dir, at: out.at }).catch(() => {});
    res.json(out);
  });
  // F18: dịch nốt sub còn thiếu trước khi xuất (lâu: tiến độ qua SSE subs-progress)
  r.post('/:jobId/export/subs', async (req, res) => {
    const { cues, calls, langs, missing, total, source } = await exporter.translate(req.params.jobId, req.body);
    res.json({ cues, calls, langs, missing, total, source });
  });
  r.post('/:jobId/export/reveal', async (req, res) => {
    await reveal(await exporter.exportedDir(req.params.jobId, String(req.body?.dir ?? '')));
    res.json({ ok: true });
  });

  r.post('/:jobId/preview/:name', async (req, res) => res.json(await previews.request(req.params.jobId, req.params.name)));

  return r;
}
