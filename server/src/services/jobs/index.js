// Tạo job từ Wizard (F05): kiểm yêu cầu, giữ số Batch/Hooks + số V trong series.json, ghi
// .dramacut/jobs/<jobId>/job.json. Chưa chạy gì (F06 đọc job này để phân tích).
import fs from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';
import Ajv from 'ajv';
import { writeJsonAtomic } from '../../store.js';
import { HttpError } from '../../http-error.js';
import { cacheDir } from '../series-store.js';
import { hasNonAscii } from '../path-ascii.js';
import { normalizeRequest, requestErrors } from './request.js';
import { jobEpisodes, usableEpisodes } from './episodes.js';
import { estimateJob } from './estimate.js';
import { HOOK_SHEET } from './hook-sheet.js';

const schema = createRequire(import.meta.url)('../../schemas/job.schema.json');
const validateJob = new Ajv({ allErrors: true }).compile(schema);


const pad2 = (n) => String(n).padStart(2, '0');
const localDate = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;

// Số lớn nhất của folder <SHOW>_BatchNN / <SHOW>_HooksNN đã có: không bao giờ ghi đè batch cũ
async function highestExisting(outRoot, prefix) {
  const re = new RegExp(`^${prefix}(\\d+)$`);
  const names = await fs.readdir(outRoot).catch(() => []);
  return names.reduce((max, n) => Math.max(max, Number(re.exec(n)?.[1] ?? 0)), 0);
}

export function createJobService({ settings, series, now = () => new Date() }) {
  async function prepare(body, current) {
    const s = current ?? (await series.get(body?.seriesId));
    const errors = requestErrors(body ?? {}, s);
    if (errors.length) throw new HttpError(400, 'VALIDATION', 'Invalid job request', { fields: errors });
    const request = normalizeRequest(body);
    // F20: phim sub cứng: sub đã in trong hình → không xuất SRT, không dịch sub (bản dịch sẽ đè lên sub cứng)
    const burned = s.subSource === 'burned';
    if (burned) {
      request.formats = request.formats.filter((f) => f !== 'srt');
      if (request.subLangs) request.subLangs = [];
    }
    const hooks = request.mode === 'hooks';
    const outRoot = body.outRoot || (await settings.get()).outputRoot;
    if (!path.isAbsolute(outRoot)) throw new HttpError(400, 'VALIDATION', 'outRoot must be absolute', { fields: [{ step: 'review', field: 'outRoot', code: 'outRoot' }] });

    const kind = hooks ? 'Hooks' : 'Batch';
    const counter = hooks ? 'nextHooks' : 'nextBatch';
    const n = Math.max(s[counter] ?? 1, (await highestExisting(outRoot, `${s.code}_${kind}`)) + 1);
    const batch = `${kind}${pad2(n)}`;
    const date = now();
    const picked = jobEpisodes(s, request);
    const job = {
      version: 1,
      jobId: `${localDate(date)}_${s.code}_${hooks ? 'h' : 'b'}${pad2(n)}`,
      createdAt: date.toISOString(),
      seriesId: s.id,
      seriesDir: s.videoDir,
      cacheDir: cacheDir(s.videoDir),
      outDir: path.join(outRoot, `${s.code}_${batch}`),
      show: s.code,
      batch,
      nextV: s.nextV ?? 1,
      seqFps: s.seqFps ?? [24, 1],
      request,
      episodesToRead: picked.episodesToRead,
      episodesToView: picked.episodesToView,
      hookScan: { episodes: picked.hookScan, sheet: HOOK_SHEET },
      ...(burned ? { subSource: 'burned' } : {}),
    };
    const byLabel = new Map(usableEpisodes(s).map((e) => [e.label, e]));
    const pick = (list) => list.map((l) => byLabel.get(l));
    const estimate = estimateJob({ read: pick(job.episodesToRead), view: pick(job.episodesToView), burned });
    return { job, estimate, counter, n, nonAsciiOut: hasNonAscii(job.outDir) };
  }

  return {
    // Bước 4 hiện batch, thư mục, ước tính: không ghi gì
    async preview(body) {
      const { job, estimate, nonAsciiOut } = await prepare(body);
      return { job, estimate, warnings: nonAsciiOut ? ['non-ascii-path'] : [] };
    },
    // Tính lại trong hàng đợi của folder phim để hai job tạo cùng lúc không trùng số
    async create(body) {
      let result;
      await series.update(body?.seriesId, async (s) => {
        result = await prepare(body, s);
        const { job, counter, n } = result;
        if (!validateJob(job)) {
          console.error('[jobs] job sai schema', validateJob.errors);
          throw new HttpError(500, 'JOB_INVALID', 'Job data failed validation');
        }
        const dir = path.join(job.cacheDir, 'jobs', job.jobId);
        if (await fs.stat(dir).then(() => true, () => false)) throw new HttpError(409, 'JOB_EXISTS', 'Job already exists');
        await writeJsonAtomic(path.join(dir, 'job.json'), job);
        const reserved = { ...s, [counter]: n + 1 };
        if (job.request.mode === 'full') reserved.nextV = job.nextV + job.request.count;
        return reserved;
      });
      return { job: result.job, estimate: result.estimate };
    },
  };
}
