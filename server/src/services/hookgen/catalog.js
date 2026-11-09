// Danh mục model Higgsfield cho Hook Lab (F16): đủ model tạo ảnh + video của Higgsfield (catalog-data.json, dựng bằng
// scripts/hookgen-catalog.mjs từ models_explore list thật). Hàm thuần: web dựng menu + kiểm tham số, server kiểm lại
// trước khi gen. Tham số mỗi model khác nhau: res (độ phân giải, có nhãn 720p/2K…), quality, durations, tỉ lệ.
import DATA from './catalog-data.json' with { type: 'json' };

export const CATALOG = DATA.models;
export const KINDS = ['image', 'video'];
export const DEFAULT_MODEL = { image: 'gpt_image_2_6', video: 'seedance_2_5' };
export const MAX_COUNT = 4;
// Hook AI mặc định ~10s (khoảng trống đầu timeline); độ phân giải ưu tiên cho hook dọc
const HOOK_SEC = 10;
const PREFERRED_RES = { image: ['2k', '2K', '1.5k'], video: ['1080p', 'pro', '1080', '2K'] };

export const modelOf = (id) => CATALOG.find((m) => m.id === id) ?? null;
export const modelsOf = (kind) => CATALOG.filter((m) => m.kind === kind);
export const resLabelOf = (model, value) => model?.res?.options.find((o) => o.value === value)?.label ?? value;

// Thời lượng hợp lệ gần nhất (khoảng min–max hoặc danh sách cố định); model không nhận thời lượng → null
export function clampDuration(model, sec) {
  const d = model.durations;
  if (!d) return null;
  const n = Number.isFinite(sec) ? Math.round(sec) : d.default;
  if (d.options) return d.options.reduce((best, o) => (Math.abs(o - n) < Math.abs(best - n) ? o : best), d.options[0]);
  return Math.min(d.max, Math.max(d.min, n));
}

export function defaultParams(model) {
  const res = model.res ? (PREFERRED_RES[model.kind].find((v) => model.res.options.some((o) => o.value === v)) ?? model.res.default) : null;
  return {
    ratio: model.ratios[0] ?? null,
    res,
    quality: model.quality?.default ?? null,
    count: model.kind === 'image' ? 2 : 1,
    duration: model.kind === 'video' ? clampDuration(model, HOOK_SEC) : null,
  };
}

const pick = (spec, v, def) => (spec?.options.some((o) => o.value === v) ? v : def);

// Tham số user gửi → bản đã kiểm (giá trị lạ lấy mặc định của model, không bao giờ gửi giá trị model không nhận)
export function normalizeParams(kind, modelId, raw = {}) {
  const model = modelOf(modelId);
  if (!model || model.kind !== kind) return null;
  const def = defaultParams(model);
  return {
    model: model.id,
    ratio: model.ratios.includes(raw.ratio) ? raw.ratio : def.ratio,
    res: pick(model.res, raw.res, def.res),
    quality: pick(model.quality, raw.quality, def.quality),
    count: Math.min(MAX_COUNT, Math.max(1, Math.round(Number(raw.count) || def.count))),
    duration: kind === 'video' ? (raw.duration == null ? def.duration : clampDuration(model, Number(raw.duration))) : null,
  };
}

// → params của generate_image / generate_video (đúng tên tham số Higgsfield của model đó)
export function toHiggsfield(norm, { prompt, medias = [] }) {
  const model = modelOf(norm.model);
  return {
    model: norm.model,
    prompt,
    ...(norm.ratio ? { aspect_ratio: norm.ratio } : {}),
    ...(model.res && norm.res != null ? { [model.res.key]: norm.res } : {}),
    ...(model.quality && norm.quality != null ? { [model.quality.key]: norm.quality } : {}),
    count: norm.count,
    ...(norm.duration != null ? { duration: norm.duration } : {}),
    ...(medias.length ? { medias } : {}),
  };
}
