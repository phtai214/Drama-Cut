import { Router } from 'express';

// Xưởng hook AI (F16): trạng thái Higgsfield, danh mục model, session từng hook C, chat Claude, chọn phương án,
// sửa prompt/cài đặt, ảnh ref nhân vật, gen ảnh/video (báo giá hoặc gen thật), hủy, file kết quả, xuất vào batch.
export function hookgenRoutes({ hookgen }) {
  const r = Router();
  r.get('/connectors', async (req, res) => res.json(await hookgen.connectors({ refresh: req.query.refresh === '1' })));
  r.get('/catalog', (_req, res) => res.json(hookgen.catalog()));
  r.post('/pricing', async (req, res) => res.json(await hookgen.pricing(req.body)));

  const base = '/:jobId/:hookId';
  r.get(base, async (req, res) => res.json(await hookgen.get(req.params.jobId, req.params.hookId)));
  r.patch(base, async (req, res) => res.json(await hookgen.patch(req.params.jobId, req.params.hookId, req.body)));
  r.post(`${base}/chat`, async (req, res) => res.status(202).json(await hookgen.chat(req.params.jobId, req.params.hookId, req.body)));
  r.post(`${base}/chat/cancel`, async (req, res) => res.json(await hookgen.cancelChat(req.params.jobId, req.params.hookId)));
  r.post(`${base}/choose`, async (req, res) => res.json(await hookgen.choose(req.params.jobId, req.params.hookId, String(req.body?.optionId ?? ''))));
  r.post(`${base}/cast`, async (req, res) => res.json(await hookgen.recast(req.params.jobId, req.params.hookId, req.body)));
  r.get(`${base}/cast/:file`, async (req, res, next) => {
    const file = await hookgen.castFile(req.params.jobId, req.params.hookId, req.params.file);
    res.sendFile(file, { dotfiles: 'allow', maxAge: 0 }, (err) => err && !res.headersSent && next(err));
  });
  r.post(`${base}/generate`, async (req, res) => res.status(202).json(await hookgen.generate(req.params.jobId, req.params.hookId, req.body)));
  r.post(`${base}/score`, async (req, res) => res.status(202).json(await hookgen.score(req.params.jobId, req.params.hookId, req.body)));
  r.post(`${base}/score/cancel`, async (req, res) => res.json(await hookgen.cancelScore(req.params.jobId, req.params.hookId)));
  r.post(`${base}/generate/cancel`, async (req, res) => res.json(await hookgen.cancelRun(req.params.jobId, req.params.hookId)));
  // sendFile có Range: video phát và tua được
  r.get(`${base}/assets/:file`, async (req, res, next) => {
    const file = await hookgen.assetFile(req.params.jobId, req.params.hookId, req.params.file);
    res.sendFile(file, { dotfiles: 'allow', maxAge: '1d' }, (err) => err && !res.headersSent && next(err));
  });
  r.post(`${base}/export`, async (req, res) => res.json(await hookgen.export(req.params.jobId, req.params.hookId)));
  r.post(`${base}/reveal`, async (req, res) => res.json(await hookgen.reveal(req.params.jobId, req.params.hookId)));
  return r;
}
