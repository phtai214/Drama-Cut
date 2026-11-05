import { Router } from 'express';
import { readResult } from '../services/pipeline/plan-step.js';

export function jobRoutes({ jobs, queue }) {
  const r = Router();
  r.get('/', (_req, res) => res.json({ jobs: queue.list() }));
  r.post('/preview', async (req, res) => res.json(await jobs.preview(req.body)));
  // Ghi job.json rồi đưa vào hàng đợi phân tích
  r.post('/', async (req, res) => {
    const created = await jobs.create(req.body);
    const state = await queue.add(created.job);
    res.status(201).json({ ...created, state });
  });
  // result: kết quả bước Claude (result.json: lỗi validator, summary build) khi đã chạy
  r.get('/:id', async (req, res) => {
    const detail = queue.get(req.params.id);
    res.json({ ...detail, result: await readResult(detail.job) });
  });
  for (const action of ['pause', 'resume', 'cancel', 'retry', 'hide']) {
    r.post(`/:id/${action}`, async (req, res) => res.json({ state: await queue[action](req.params.id) }));
  }
  return r;
}
