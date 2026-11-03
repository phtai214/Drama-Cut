import { Router } from 'express';

export function jobRoutes({ jobs }) {
  const r = Router();
  r.post('/preview', async (req, res) => res.json(await jobs.preview(req.body)));
  r.post('/', async (req, res) => res.status(201).json(await jobs.create(req.body)));
  return r;
}
