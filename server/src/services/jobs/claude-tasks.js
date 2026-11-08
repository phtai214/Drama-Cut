// F15: model + effort Claude cho từng việc của job (chọn hook A/B · dựng body · brief hook AI). Hàm thuần: web dùng cho
// khối Claude ở Wizard + Cài đặt, server dùng để chia lượt chạy. Việc liền nhau cùng model + effort gộp thành một lượt
// (cả 3 giống nhau = 1 lượt như F14, rẻ nhất); khác nhau mới tách, mỗi lượt chỉ làm phần của nó.

// Alias của `claude --model` (bản đang cài nhận fable/opus/sonnet/haiku), mạnh → nhẹ
export const MODELS = ['fable', 'opus', 'sonnet', 'haiku'];
// Đúng các mức `claude --effort` nhận
export const EFFORTS = ['low', 'medium', 'high', 'xhigh', 'max'];
export const TASKS = ['hooks', 'body', 'ai'];

const cfg = (model, effort) => ({ model, effort });
// Mặc định = cách chạy của F14 (Sonnet, effort medium, một lượt)
export const DEFAULT_TASKS = { hooks: cfg('sonnet', 'medium'), body: cfg('sonnet', 'medium'), ai: cfg('sonnet', 'medium') };

export const PRESETS = {
  // Tiết kiệm: chọn hook vẫn cần mắt tốt; body làm theo luật nên effort thấp; brief hook AI là viết chữ, Haiku đủ
  save: { hooks: cfg('sonnet', 'medium'), body: cfg('sonnet', 'low'), ai: cfg('haiku', 'medium') },
  balanced: DEFAULT_TASKS,
  quality: { hooks: cfg('opus', 'high'), body: cfg('opus', 'high'), ai: cfg('opus', 'high') },
};

const okCfg = (c) => c && MODELS.includes(c.model) && EFFORTS.includes(c.effort);

// Giá trị lạ → lấy từ fallback từng việc (không bao giờ làm job vỡ)
export function normalizeTasks(raw, fallback = DEFAULT_TASKS) {
  const out = {};
  for (const t of TASKS) {
    const c = raw?.[t];
    out[t] = okCfg(c) ? cfg(c.model, c.effort) : cfg(fallback[t].model, fallback[t].effort);
  }
  return out;
}

export const isValidTasks = (raw) => Boolean(raw) && typeof raw === 'object' && TASKS.every((t) => okCfg(raw[t]));

// Việc thật sự chạy theo yêu cầu: chế độ chỉ hook chỉ có chọn hook; không có A/B thì bỏ chọn hook; C = 0 thì bỏ hook AI
export function activeTasks(request) {
  if (request.mode === 'hooks') return ['hooks'];
  const r = request.ratio ?? {};
  return TASKS.filter((t) => (t === 'hooks' ? (r.A ?? 0) + (r.B ?? 0) > 0 : t === 'ai' ? (r.C ?? 0) > 0 : true));
}

// → [{ tasks: ['hooks','body'], model, effort }] theo thứ tự hooks → body → ai
export function passesFor(request, tasks) {
  const passes = [];
  for (const t of activeTasks(request)) {
    const c = tasks[t];
    const last = passes.at(-1);
    if (last && last.model === c.model && last.effort === c.effort) last.tasks.push(t);
    else passes.push({ tasks: [t], model: c.model, effort: c.effort });
  }
  return passes;
}

// Mức tốn tương đối 1–5 cho dòng gợi ý ở UI (không phải giá thật): model nặng × effort cao
const MODEL_WEIGHT = { fable: 4, opus: 3, sonnet: 1.5, haiku: 0.6 };
const EFFORT_WEIGHT = { low: 0.6, medium: 1, high: 1.5, xhigh: 2.2, max: 3 };
export function costLevel({ model, effort }) {
  const w = (MODEL_WEIGHT[model] ?? 1) * (EFFORT_WEIGHT[effort] ?? 1);
  return w < 0.8 ? 1 : w < 1.8 ? 2 : w < 3.5 ? 3 : w < 7 ? 4 : 5;
}

// Bộ đặt sẵn đang khớp (hoặc null = tùy chỉnh)
export function presetOf(tasks) {
  const same = (a, b) => TASKS.every((t) => a[t].model === b[t].model && a[t].effort === b[t].effort);
  return Object.keys(PRESETS).find((k) => same(PRESETS[k], tasks)) ?? null;
}
