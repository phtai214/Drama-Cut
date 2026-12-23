import express from 'express';
import path from 'node:path';
import fs from 'node:fs/promises';
import hf from '../services/hook-ai/higgs.cjs';
import film from '../services/hook-ai/film.cjs';
import editor from '../services/hook-ai/hook-writer.cjs';
import usage from '../services/hook-ai/usage.cjs';
import usageLog from '../services/hook-ai/usage-log.cjs';
import catalog from '../services/hook-ai/catalog.json' with { type: 'json' };
import { resolveAllowed } from '../services/media-guard.js';
import { download } from '../services/hookgen/assets.js';

export function hookAiRoutes({ settingsDir, series, connectors = { hf, film, editor, usage, download } }) {
  const route = express.Router();
  const dir = path.join(settingsDir, 'hook-ai');
  const bridge = connectors.hf.createBridge({ catalog, dir, download: connectors.download });
  let cache, reading;
  // A finished AI run changes the quota, so the next reading must be a new one.
  usageLog.configure(dir, () => (cache = null));
  route.use((req, res, next) => {
    res.set({
      'Cache-Control': 'no-store',
      'Cross-Origin-Resource-Policy': 'same-origin',
      'X-Content-Type-Options': 'nosniff',
    });
    if (req.headers.origin && req.headers.origin !== 'http://' + req.headers.host) return res.sendStatus(403);
    if (req.get('sec-fetch-site') === 'cross-site') return res.sendStatus(403);
    if (req.method === 'GET' && req.path.startsWith('/assets/')) return next();
    if (
      req.get('x-hook-lab') !== 'studio' ||
      (req.method === 'POST' &&
        (!req.headers.origin ||
          !(req.is('json') || (['/hf/prepare', '/hf/generate'].includes(req.path) && req.is('multipart/form-data')))))
    )
      return res.sendStatus(403);
    next();
  });
  route.get('/assets/:file', (req, res) => {
    const { file } = req.params;
    if (!/^[0-9a-f-]{36}\.(?:jpg|png|webp|gif|mp4|mov|webm)$/i.test(file)) return res.sendStatus(404);
    res.sendFile(file, { root: dir, dotfiles: 'deny' });
  });
  route.get('/usage', async (_req, res) => {
    if (!cache || Date.now() - cache.at > 10000) {
      reading ??= connectors.usage
        .usage()
        .then((data) => ({ data, at: Date.now() }))
        .finally(() => {
          reading = null;
        });
      cache = await reading;
    }
    res.json(cache.data);
  });
  // Answers at once from this machine. The page asks again with ?fresh=1 for the latest results and refunds.
  route.get('/usage-log', async (req, res) => {
    const media = await bridge.history?.(req.query.fresh === '1').catch(() => null);
    res.json({ text: usageLog.read(), media: media?.rows || [], fresh: media?.fresh ?? true });
  });
  route.get('/catalog', async (_req, res) => res.json({ ...(await bridge.models()), skills: film.installedSkills() }));
  route.get('/catalog/:type/:id', async (req, res) => {
    try {
      res.json(await bridge.describe(req.params.type, req.params.id));
    } catch {
      res.sendStatus(422);
    }
  });
  route.get('/quote', async (req, res) => {
    try {
      res.json(await bridge.price(new URLSearchParams(req.query)));
    } catch {
      res.json(null);
    }
  });
  route.get('/library/:id', async (req, res) => {
    const s = await series.get(req.params.id);
    const files = [];
    for (const ep of s.episodes) {
      const video = path.resolve(s.videoDir, ep.file);
      const entry = { name: ep.file, url: '/api/media?path=' + encodeURIComponent(video) };
      try {
        const stat = await fs.stat(await resolveAllowed(video, [s.videoDir]));
        Object.assign(entry, { size: stat.size, lastModified: stat.mtimeMs });
      } catch {
        // Leave unavailable sources in the coverage list, without a reusable cache key.
      }
      files.push(entry);
      if (ep.srt && /\.srt$/i.test(ep.srt)) {
        const base = s.srtDir || s.videoDir;
        try {
          const file = await resolveAllowed(path.resolve(base, ep.srt), [base]);
          if ((await fs.stat(file)).size < 2 * 1024 * 1024)
            files.push({ name: ep.srt, text: await fs.readFile(file, 'utf8') });
        } catch {
          /* Missing subtitle. Still let the user review the video. */
        }
      }
    }
    res.json({ files, name: s.title, id: s.id });
  });
  route.post('/analyze', connectors.film.analyze);
  route.get('/analyze/:id', connectors.film.status || film.status);
  route.post('/analyze/:id/stop', connectors.film.stop || film.stop);
  route.post('/script', express.json({ limit: '4mb' }), (req, res) => {
    try {
      res.json(film.readScript(req.body));
    } catch {
      res.status(422).json({ error: 'format' });
    }
  });
  route.post('/rewrite-hook', connectors.editor.writeHook);
  route.post(['/hf/prepare', '/hf/run', '/hf/generate', '/hf/status'], (req, res) => {
    if (['/hf/run', '/hf/generate'].includes(req.path))
      res.once('finish', () => {
        cache = null;
      });
    return bridge.handle(req, res);
  });
  return route;
}
