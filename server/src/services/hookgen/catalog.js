// Danh mục model Higgsfield cho Hook Lab (F16). Số liệu chép từ models_explore thật ngày 09/11/2026
// (docs/features/F16-hook-studio.md). Hàm thuần: web dùng để dựng menu, server dùng để kiểm tham số trước khi gen.
// res = tham số độ phân giải của model (tên khác nhau theo model: resolution / quality / mode).
// fixed: tham số model cần nhưng không hiện trên UI (gửi kèm mọi lượt)
const img = (id, name, ratios, res, refRole, fixed = {}) => ({ id, name, kind: 'image', ratios, res, refRole, fixed });
const vid = (id, name, ratios, durations, res, startRole = 'start_image') => ({ id, name, kind: 'video', ratios, durations, res, startRole, fixed: {} });

export const CATALOG = [
  img('gpt_image_2_6', 'GPT Image 2.6', ['9:16', '3:4', '4:5', '1:1', '16:9'], { key: 'resolution', options: ['1k', '2k', '4k'], default: '2k' }, 'image_references'),
  // Grok Image 2.0 (xAI, mới nhất trên Higgsfield 09/11/2026): quality medium = mức cao nhất model cho
  img('grok_image_2_0', 'Grok Image 2.0', ['9:16', '3:4', '2:3', '1:1', '16:9'], { key: 'resolution', options: ['1k', '2k'], default: '2k' }, 'image_references', { quality: 'medium' }),
  img('nano_banana_pro', 'Nano Banana Pro', ['9:16', '3:4', '4:5', '1:1', '16:9'], { key: 'resolution', options: ['1k', '2k', '4k'], default: '2k' }, 'image_references'),
  img('soul_2', 'Higgsfield Soul 2.0', ['9:16', '3:4', '1:1', '16:9'], { key: 'quality', options: ['1.5k', '2k'], default: '2k' }, 'image'),
  img('seedream_v4_5', 'Seedream 4.5', ['9:16', '3:4', '1:1', '16:9'], { key: 'quality', options: ['basic', 'high'], default: 'high' }, 'image_references'),
  vid('seedance_2_5', 'Seedance 2.5', ['9:16', '3:4', '1:1', '16:9'], { min: 4, max: 30, default: 10 }, { key: 'resolution', options: ['480p', '720p', '1080p'], default: '1080p' }),
  vid('kling3_0', 'Kling v3.0', ['9:16', '1:1', '16:9'], { min: 3, max: 15, default: 10 }, { key: 'mode', options: ['std', 'pro', '4k'], default: 'pro' }),
  vid('minimax_h3', 'MiniMax H3', ['9:16', '3:4', '1:1', '16:9'], { min: 4, max: 15, default: 10 }, { key: 'resolution', options: ['2K'], default: '2K' }),
  vid('veo3_1', 'Google Veo 3.1', ['9:16', '16:9'], { options: [4, 6, 8], default: 8 }, { key: 'quality', options: ['basic', 'high', 'ultra'], default: 'basic' }),
];

export const KINDS = ['image', 'video'];
export const DEFAULT_MODEL = { image: 'gpt_image_2_6', video: 'seedance_2_5' };
export const MAX_COUNT = 4;

export const modelOf = (id) => CATALOG.find((m) => m.id === id) ?? null;
export const modelsOf = (kind) => CATALOG.filter((m) => m.kind === kind);

// Thời lượng hợp lệ gần nhất (khoảng min–max hoặc danh sách cố định)
export function clampDuration(model, sec) {
  const d = model.durations;
  const n = Number.isFinite(sec) ? Math.round(sec) : d.default;
  if (d.options) return d.options.reduce((best, o) => (Math.abs(o - n) < Math.abs(best - n) ? o : best), d.options[0]);
  return Math.min(d.max, Math.max(d.min, n));
}

// Tham số mặc định của một model (hook 9:16, video ~10s như luật hook AI 10s)
export function defaultParams(model) {
  return {
    ratio: model.ratios[0],
    res: model.res.default,
    count: model.kind === 'image' ? 2 : 1,
    ...(model.kind === 'video' ? { duration: model.durations.default } : {}),
  };
}

// Tham số user gửi → bản đã kiểm (giá trị lạ lấy mặc định của model, không bao giờ gửi giá trị model không nhận)
export function normalizeParams(kind, modelId, raw = {}) {
  const model = modelOf(modelId);
  if (!model || model.kind !== kind) return null;
  const def = defaultParams(model);
  const count = Math.min(MAX_COUNT, Math.max(1, Math.round(Number(raw.count) || def.count)));
  return {
    model: model.id,
    ratio: model.ratios.includes(raw.ratio) ? raw.ratio : def.ratio,
    res: model.res.options.includes(raw.res) ? raw.res : def.res,
    count,
    ...(kind === 'video' ? { duration: clampDuration(model, Number(raw.duration)) } : {}),
  };
}

// → params của generate_image / generate_video (đúng tên tham số Higgsfield)
export function toHiggsfield(norm, { prompt, medias = [] }) {
  const model = modelOf(norm.model);
  return {
    ...model.fixed,
    model: norm.model,
    prompt,
    aspect_ratio: norm.ratio,
    [model.res.key]: norm.res,
    count: norm.count,
    ...(model.kind === 'video' ? { duration: norm.duration } : {}),
    ...(medias.length ? { medias } : {}),
  };
}
