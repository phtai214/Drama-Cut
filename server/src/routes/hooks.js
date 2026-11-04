import { Router } from 'express';

// Hook Lab (F10): danh sách hook của mọi job, sửa trạng thái/tag/đã dùng/loại cảnh, ảnh xem trước + xuất ảnh ref,
// ghi tài liệu hook vào batch đã xuất
export function hookRoutes({ hookLab }) {
  const r = Router();
  r.get('/', async (_req, res) => res.json(await hookLab.list()));
  r.put('/:jobId/:hookId', async (req, res) => res.json(await hookLab.patch(req.params.jobId, req.params.hookId, req.body)));
  r.get('/:jobId/frame', async (req, res, next) => {
    const out = await hookLab.frame(req.params.jobId, String(req.query.ep ?? ''), Number(req.query.t));
    res.sendFile(out, { dotfiles: 'allow', maxAge: '1d' }, (err) => err && !res.headersSent && next(err));
  });
  // { hookId, index?, t? }: index bỏ trống = mọi ref của hook; t = chọn lại frame (±3s)
  r.post('/:jobId/refs', async (req, res) => {
    const { hookId, index, t } = req.body ?? {};
    res.json(await hookLab.exportRefs(req.params.jobId, String(hookId ?? ''), { index, t }));
  });
  r.post('/:jobId/docs', async (req, res) => res.json(await hookLab.writeDocs(req.params.jobId)));
  return r;
}
