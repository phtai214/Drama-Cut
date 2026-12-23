import { hookAiRoutes } from './routes/hook-ai.js';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { HOST, PORT, appSupportDir, seriesSearchRoot } from './config.js';
import { errorHandler, HttpError } from './http-error.js';
import { hostGuard } from './host-guard.js';
import { createHeavyLock } from './heavy-lock.js';
import { createSseHub } from './sse-hub.js';
import { resultRoutes } from './routes/results.js';
import { createResults } from './services/results/index.js';
import { createPlanEdit } from './services/results/plan-edit.js';
import { createQa } from './services/qa.js';
import { createExporter } from './services/export.js';
import { createAutoExport } from './services/auto-export.js';
import { createPeaks } from './services/results/peaks.js';
import { createFrameGrab } from './services/results/frame-grab.js';
import { createPreviews } from './services/preview/index.js';
import { createSettingsService } from './services/settings.js';
import { createEnvCheck } from './services/env-check.js';
import { createFolderPicker } from './services/folder-picker.js';
import { revealInFinder } from './services/output-dir.js';
import { createProbe } from './services/probe.js';
import { createMediaProxy } from './services/media-proxy.js';
import { createSeriesService } from './services/series-service.js';
import { createFolderSuggest } from './services/folder-suggest.js';
import { settingsRoutes } from './routes/settings.js';
import { systemRoutes } from './routes/system.js';
import { mediaRoutes } from './routes/media.js';
import { seriesRoutes } from './routes/series.js';
import { jobRoutes } from './routes/jobs.js';
import { hookRoutes } from './routes/hooks.js';
import { createHookLab } from './services/hooks/index.js';
import { hookgenRoutes } from './routes/hookgen.js';
import { createHookGen } from './services/hookgen/index.js';
import { createCast } from './services/hookgen/cast.js';
import { createRefs } from './services/hooks/refs.js';
import { createJobService } from './services/jobs/index.js';
import { createPipeline } from './services/pipeline/index.js';
import { createNotifier } from './services/notify.js';
import { createJobQueue } from './queue.js';
import { createPlanStep } from './services/pipeline/plan-step.js';
import { createClaudeRunner } from './services/claude-runner.js';
import { createSubsService } from './services/subs/index.js';
import { createSubsStep } from './services/pipeline/subs-step.js';
import { reportRoutes, exportRoutes } from './routes/reports.js';
import { createReports } from './services/reports/index.js';
import { createExportRename } from './services/export-rename.js';
import { createRenameHistory } from './services/rename-history.js';
import { createMatcher } from './services/match-outputs.js';

export { PORT };

// Log gọn một dòng mỗi request (bỏ SSE và media để không ngập log khi phát video)
function requestLog(req, res, next) {
  if (req.path === '/api/events' || req.path === '/api/media') return next();
  const start = Date.now();
  res.on('finish', () => console.log(`${req.method} ${req.originalUrl} ${res.statusCode} ${Date.now() - start}ms`));
  next();
}

// Mọi phụ thuộc truyền vào được để test thay bằng bản giả (thư mục tạm, env-check giả…)
export function createApp({
  settingsDir = appSupportDir(),
  settings = createSettingsService(settingsDir),
  envCheck = createEnvCheck(),
  pickFolder = createFolderPicker(),
  reveal = revealInFinder,
  hub = createSseHub(),
  probe = createProbe(),
  runFfmpeg,
  suggestFolders = createFolderSuggest({ root: seriesSearchRoot() }),
  pipeline,
  subs,
  previews,
  mediaProxy,
  hookgenDeps = {},
  notifyDone = false,
  log = false,
  webDist = null,
} = {}) {
  const series = createSeriesService({ settings, hub, probe, runFfmpeg });
  // F18: dịch sub dùng chung cho bước Dịch sub của job và hộp Xuất (khóa theo phim, cache theo tập)
  const subService = subs ?? createSubsService({ settings });
  const heavy = createHeavyLock();
  const queue = createJobQueue({
    settings,
    series,
    hub,
    pipeline: pipeline ?? createPipeline({ series, settings, planStep: createPlanStep({ runner: createClaudeRunner(), envCheck, settings }), subsStep: createSubsStep({ subs: subService }) }),
    notify: notifyDone ? createNotifier({ settings }) : undefined,
    heavy,
  });
  const app = express();
  app.disable('x-powered-by');
  if (log) app.use(requestLog);
  app.use(hostGuard);
  // Hook AI streams the bounded media/analysis payload before the standard JSON parser.
  app.use('/api/hook-ai', hookAiRoutes({ settingsDir, series }));
  app.use('/hook-ai', (_req, res, next) => {
    res.set('Content-Security-Policy', "default-src 'self'; style-src 'self' 'unsafe-inline'; media-src 'self' blob: https:; img-src 'self' data: blob: https:; frame-ancestors 'none'; base-uri 'none'; object-src 'none'");
    next();
  }, express.static(fileURLToPath(new URL('../../web/hook-ai/', import.meta.url)), { maxAge: 0 }));
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => res.json({ ok: true, name: 'dramacut-server' }));
  app.use('/api/settings', settingsRoutes({ settings, hub }));
  app.use('/api/system', systemRoutes({ settings, envCheck, pickFolder, reveal }));
  app.use('/api/series', seriesRoutes({ series, suggestFolders, settings, reveal, queue }));
  app.use('/api/jobs', jobRoutes({ jobs: createJobService({ settings, series }), queue }));
  const results = createResults({ queue });
  const frames = createFrameGrab();
  const exporter = createExporter({ results, settings, series, subs: subService, hub });
  queue.onFinished(createAutoExport({ exporter, queue, hub }));
  app.use('/api/results', resultRoutes({
    results,
    planEdit: createPlanEdit({ results, series, hub }),
    qa: createQa({ results, frames }),
    exporter,
    queue,
    reveal,
    previews: previews ?? createPreviews({ results, hub, heavy }),
    peaks: createPeaks(),
    frames,
  }));
  const hookLab = createHookLab({ queue, series, refs: createRefs({ frames }) });
  app.use('/api/hooks', hookRoutes({ hookLab }));
  // Xưởng hook AI (F16); test thay runner / connectors / cast bằng bản giả qua hookgenDeps
  const cast = hookgenDeps.cast ?? createCast({ series });
  app.use('/api/hookgen', hookgenRoutes({ hookgen: createHookGen({ queue, hub, hookLab, cast, reveal, dataDir: settingsDir, prewarm: log && !process.env.DRAMACUT_HOME, ...hookgenDeps }) }));
  app.use('/api/reports', reportRoutes({ reports: createReports({ queue, series, settings }) }));
  app.use('/api/exports', exportRoutes({
    rename: createExportRename({ settings, series, probe, history: createRenameHistory({ dir: settingsDir, series }) }),
    matcher: createMatcher({ dir: settingsDir, series, hub, heavy }),
    reveal,
  }));
  app.use('/api/media', mediaRoutes({ settings, proxy: mediaProxy ?? createMediaProxy({ probe }) }));
  app.get('/api/events', hub.handler);
  app.use('/api', (_req, _res, next) => next(new HttpError(404, 'NOT_FOUND', 'Unknown API route')));
  // Bản đã build (npm run build → dist/web): DramaCut.command chạy một cổng, không cần Vite
  if (webDist && fs.existsSync(path.join(webDist, 'index.html'))) app.use(express.static(webDist, { index: 'index.html' }));
  app.use(errorHandler);

  app.locals.hub = hub;
  app.locals.series = series;
  app.locals.queue = queue;
  return app;
}

// Chỉ listen khi chạy trực tiếp, để test import createApp() không chiếm cổng
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  // Bản e2e (DRAMACUT_HOME tạm) không bắn thông báo macOS
  const webDist = fileURLToPath(new URL('../../dist/web', import.meta.url));
  const app = createApp({ log: true, notifyDone: !process.env.DRAMACUT_HOME, webDist });
  app.listen(PORT, HOST, () => console.log(`DramaCut server: http://${HOST}:${PORT} · settings: ${appSupportDir()}`));
  app.locals.queue.load().catch((err) => console.error('[queue] không đọc được hàng đợi:', err));
}
