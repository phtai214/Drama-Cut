// Bảng giá credit cho Xưởng hook AI (F16): kéo thời lượng / đổi số ảnh thấy credit ngay. Một lượt Claude (Haiku) gọi
// get_cost của Higgsfield cho vài mốc thời lượng (danh sách cố định: mọi mốc; khoảng min–max: hai đầu), cache 24h
// theo model + tỉ lệ + độ phân giải + chất lượng. Giữa hai mốc nội suy tuyến tính; ảnh nhân theo số ảnh.
import fs from 'node:fs/promises';
import path from 'node:path';
import { HttpError } from '../../http-error.js';
import { writeJsonAtomic } from '../../store.js';
import { modelOf, toHiggsfield } from './catalog.js';
import { MCP_ENV, HIGGSFIELD_PREFIX } from './connectors.js';
import { createStreamTracker, costIn } from './higgsfield-stream.js';
import { priceKey, samplesFor } from './pricing-model.js';

export { priceKey, samplesFor, estimate } from './pricing-model.js';

const TTL_MS = 24 * 60 * 60_000;

export function pricingPrompt(kind, list) {
  const tool = `${HIGGSFIELD_PREFIX}${kind === 'image' ? 'generate_image' : 'generate_video'}`;
  return [
    `Dùng ToolSearch với query "select:${tool}".`,
    `Gọi ${tool} lần lượt cho từng params dưới đây (đều có get_cost: true, chỉ báo giá, không tạo job), đúng thứ tự:`,
    ...list.map((p, i) => `${i + 1}. ${JSON.stringify({ ...p, get_cost: true })}`),
    'Không gọi tool nào khác. Kết thúc bằng khối ```json {"credits": [<số credit từng lần, đúng thứ tự>]}.',
  ].join('\n');
}

export function createPricing({ runner, connectors, cwd, file = null, now = Date.now }) {
  let cache = null;
  const pending = new Map();

  async function load() {
    if (cache) return cache;
    try {
      cache = file ? JSON.parse(await fs.readFile(file, 'utf8')) : {};
    } catch {
      cache = {};
    }
    return cache;
  }

  async function fetchTable(model, norm) {
    const samples = samplesFor(model);
    const list = samples.map((duration) => toHiggsfield({ ...norm, count: 1, duration }, { prompt: 'price check' }));
    const tracker = createStreamTracker();
    await runner.run({
      prompt: pricingPrompt(model.kind, list), cacheDir: cwd, useMcp: true, env: MCP_ENV, model: 'haiku', effort: 'low',
      allowTools: ['ToolSearch', `${HIGGSFIELD_PREFIX}${model.kind === 'image' ? 'generate_image' : 'generate_video'}`], maxTurns: 4 + samples.length, timeoutMs: 3 * 60_000, onMessage: tracker.onMessage,
    });
    // Giá thô từ kết quả tool, đúng thứ tự lần gọi
    const costs = tracker.state.payloads.filter((p) => p.tool.startsWith('generate_')).map((p) => costIn(p.payload));
    const points = samples.map((duration, i) => ({ duration, credits: costs[i] ?? null })).filter((p) => p.credits != null);
    if (!points.length) throw new HttpError(502, 'PRICE_FAILED', 'Higgsfield returned no price');
    return points;
  }

  // → { key, points, at } (từ cache nếu còn hạn)
  async function table(norm) {
    const model = modelOf(norm.model);
    if (!model) throw new HttpError(400, 'VALIDATION', 'Unknown model');
    const key = priceKey(norm);
    const c = await load();
    if (c[key] && now() - c[key].at < TTL_MS) return { key, ...c[key] };
    if (!pending.has(key)) {
      pending.set(key, (async () => {
        const hf = await connectors.higgsfield();
        if (!hf.connected) throw new HttpError(409, 'HIGGSFIELD_OFF', 'Higgsfield is not connected in Claude');
        const points = await fetchTable(model, norm);
        c[key] = { points, at: now() };
        if (file) {
          await fs.mkdir(path.dirname(file), { recursive: true });
          await writeJsonAtomic(file, c);
        }
        return { key, ...c[key] };
      })().finally(() => pending.delete(key)));
    }
    return pending.get(key);
  }

  return { table };
}
