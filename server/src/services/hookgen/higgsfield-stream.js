// Đọc stream-json của lượt gen (F16): Claude gọi tool Higgsfield nào, và kết quả thô của tool (upload_url, job id,
// trạng thái job, URL kết quả, giá credit). Server tin số liệu thô của tool hơn lời tóm tắt của Claude.
// Hàm thuần, test bằng message giả. Dạng kết quả theo khảo sát 09/11/2026 (docs/features/F16-hook-studio.md).
import { HIGGSFIELD_PREFIX } from './connectors.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TERMINAL = ['completed', 'failed', 'nsfw', 'canceled', 'cancelled'];
const MEDIA_URL = /^https:\/\/\S+\.(?:png|jpe?g|webp|gif|mp4|mov|webm)(?:\?\S*)?$/i;

export const isTerminal = (status) => TERMINAL.includes(String(status).toLowerCase());
export const shortTool = (name = '') => (name.startsWith(HIGGSFIELD_PREFIX) ? name.slice(HIGGSFIELD_PREFIX.length) : null);

// Nội dung tool_result (chuỗi JSON, hoặc mảng {type:'text', text}) → object/array, không parse được → null
export function resultPayload(content) {
  const text = typeof content === 'string' ? content
    : Array.isArray(content) ? content.filter((c) => c?.type === 'text').map((c) => c.text).join('\n') : '';
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

function walk(v, fn) {
  if (Array.isArray(v)) v.forEach((x) => walk(x, fn));
  else if (v && typeof v === 'object') {
    fn(v);
    Object.values(v).forEach((x) => walk(x, fn));
  }
}

const mediaUrls = (v) => {
  const out = [];
  walk({ v }, (o) => Object.values(o).forEach((x) => { if (typeof x === 'string' && MEDIA_URL.test(x)) out.push(x); }));
  return [...new Set(out)];
};

// Mọi job trong kết quả tool: object có job_id (hoặc id dạng uuid) → { jobId, status, urls }
export function jobsIn(payload) {
  const jobs = new Map();
  walk(payload, (o) => {
    const id = [o.job_id, o.jobId, o.id].find((x) => typeof x === 'string' && UUID.test(x));
    if (!id || (o.status == null && o.job_id == null && o.jobId == null)) return;
    const prev = jobs.get(id) ?? { jobId: id, status: null, urls: [] };
    jobs.set(id, { jobId: id, status: o.status ?? prev.status, urls: [...new Set([...prev.urls, ...mediaUrls(o)])] });
  });
  return [...jobs.values()];
}

// media_upload → [{ media_id, upload_url, content_type }]
export const uploadsIn = (payload) => (Array.isArray(payload?.uploads) ? payload.uploads : [])
  .filter((u) => UUID.test(u.media_id ?? '') && String(u.upload_url ?? '').startsWith('https://'))
  .map((u) => ({ mediaId: u.media_id, uploadUrl: u.upload_url, contentType: u.content_type ?? null }));

// get_cost → số credit (tên trường khác nhau tuỳ model: cost / credits / total_cost)
export function costIn(payload) {
  let cost = null;
  walk(payload, (o) => {
    for (const k of ['cost', 'credits', 'total_cost', 'credit_cost']) if (cost == null && Number.isFinite(o[k])) cost = o[k];
  });
  return cost;
}

// Theo dõi một lượt: ghép tool_use ↔ tool_result theo id; onStep nhận bước gọn cho dòng thời gian
export function createStreamTracker({ onStep = () => {} } = {}) {
  const calls = new Map();
  // payloads: kết quả thô từng tool (Virality Predictor đọc điểm từ đây)
  const state = { uploads: [], jobs: new Map(), cost: null, unlimChoice: false, payloads: [] };

  function onMessage(msg) {
    if (msg?.type === 'assistant') {
      for (const c of msg.message?.content ?? []) {
        if (c.type !== 'tool_use') continue;
        const tool = shortTool(c.name);
        if (!tool) continue;
        calls.set(c.id, tool);
        onStep({ code: `call.${tool}`, model: c.input?.params?.model ?? null });
      }
    }
    if (msg?.type === 'user') {
      for (const c of msg.message?.content ?? []) {
        const tool = c.type === 'tool_result' ? calls.get(c.tool_use_id) : null;
        if (!tool) continue;
        const payload = resultPayload(c.content);
        if (c.is_error || !payload) {
          onStep({ code: 'tool.error', tool, detail: typeof c.content === 'string' ? c.content.slice(0, 200) : null });
          continue;
        }
        state.payloads.push({ tool, payload });
        if (tool === 'media_upload') state.uploads.push(...uploadsIn(payload));
        if (JSON.stringify(payload).includes('unlim_choice')) state.unlimChoice = true;
        const cost = costIn(payload);
        if (cost != null && tool.startsWith('generate_')) state.cost = cost;
        for (const j of jobsIn(payload)) {
          const prev = state.jobs.get(j.jobId);
          state.jobs.set(j.jobId, { ...j, urls: [...new Set([...(prev?.urls ?? []), ...j.urls])], status: j.status ?? prev?.status ?? null });
        }
        const jobs = [...state.jobs.values()];
        onStep({ code: `done.${tool}`, jobs: jobs.map((j) => ({ jobId: j.jobId, status: j.status })), cost: state.cost });
      }
    }
  }

  return { onMessage, state, jobs: () => [...state.jobs.values()] };
}
