// Chuyển một model trong models_explore list của Higgsfield thành mục danh mục gọn của tool (F16). Hàm thuần.
// Mục: { id, name, provider, kind, ratios, res, quality, durations, refRole, startRole, maxRefs, unlim }
//  - res: tham số độ phân giải { key, options: [{ value, label }], default } (resolution / quality "720p" / mode Kling…)
//  - quality: tham số chất lượng không phải độ phân giải (low/medium/high, basic/high/ultra, std/quality)
const UTILITY = /(background|remover|upscale|topaz|outpaint|decompose|command|vector|dubbing|voice|sync_so|deflicker|depth|sam_3|fps_boost|edit|reframe|draw_to|motion_control|replace_object|genjutsu|marketing_studio|ms_image|ad_multiplier|preset|autosprite|soul_cast|soul_location|intone|image_auto)/i;
const RES_PARAMS = ['resolution'];
const QUALITY_RES = /^(\d+(\.\d+)?k|\d{3,4}p?|2K|768sq)$/i;
// Kling mode std/pro/4k = 720p/1080p/4K (theo trang Higgsfield)
const KLING_MODE = { std: '720p', pro: '1080p', '4k': '4K' };

export function resLabel(v) {
  const s = String(v);
  if (/^\d+(\.\d+)?k$/i.test(s)) return s.toUpperCase();
  if (s === '2160p') return '4K';
  if (/^\d{3,4}$/.test(s)) return `${s}p`;
  if (s === '768sq') return '768²';
  return s;
}

const opt = (p, label = resLabel) => ({ key: p.name, options: p.options.map((v) => ({ value: v, label: label(v) })), default: p.default ?? p.options[0] });

function pickRes(params, id) {
  const r = params.find((p) => RES_PARAMS.includes(p.name) && p.options?.length);
  if (r) return opt(r);
  const q = params.find((p) => p.name === 'quality' && p.options?.every((v) => QUALITY_RES.test(String(v))));
  if (q) return opt(q);
  const m = params.find((p) => p.name === 'mode' && p.options?.every((v) => v in KLING_MODE) && /kling/i.test(id));
  if (m) return opt(m, (v) => KLING_MODE[v]);
  return null;
}

function pickQuality(params, res) {
  const q = params.find((p) => p.name === 'quality' && p.options?.length && p.name !== res?.key && !p.options.every((v) => QUALITY_RES.test(String(v))));
  if (q) return { key: 'quality', options: q.options.map((v) => ({ value: v })), default: q.default ?? q.options[0] };
  // Grok Image: mode std/quality là chất lượng
  const m = params.find((p) => p.name === 'mode' && p.options?.join() === 'std,quality');
  return m ? { key: 'mode', options: m.options.map((v) => ({ value: v })), default: m.default ?? 'std' } : null;
}

function pickDurations(params, top) {
  const d = params.find((p) => p.name === 'duration') ?? (Array.isArray(top) && top.length ? { options: top } : null);
  if (!d) return null;
  if (Array.isArray(d.options) && d.options.length) return { options: d.options.map(Number), default: Number(d.default ?? d.options[0]) };
  if (Number.isFinite(d.min) && Number.isFinite(d.max)) {
    const min = Math.max(1, d.min);
    return { min, max: d.max, default: Math.max(min, Number(d.default ?? min)) };
  }
  return null;
}

export function buildModel(m) {
  const kind = m.output_type;
  if ((kind !== 'image' && kind !== 'video') || UTILITY.test(m.id) || UTILITY.test(m.name)) return null;
  const roles = (m.medias ?? []).flatMap((x) => x.roles ?? []);
  const params = m.parameters ?? [];
  const res = pickRes(params, m.id);
  // 9:16 lên đầu (hook dọc), "auto" cuối; video không có danh sách tỉ lệ thì model theo ảnh khởi đầu
  const all = (m.aspect_ratios ?? []).filter(Boolean);
  const ratios = [...all.filter((r) => r === '9:16'), ...all.filter((r) => r !== '9:16' && r !== 'auto'), ...all.filter((r) => r === 'auto')];
  if (!ratios.length && kind === 'image') return null;
  const base = { id: m.id, name: m.name, provider: m.provider_name ?? '', kind, ratios, res, quality: pickQuality(params, res), unlim: Boolean(m.supports_unlim) };
  if (kind === 'image') {
    const refRole = roles.includes('image_references') ? 'image_references' : roles.includes('image') ? 'image' : null;
    const max = (m.medias ?? []).find((x) => (x.roles ?? []).includes(refRole))?.max ?? null;
    return { ...base, refRole, maxRefs: refRole ? Math.min(max ?? 4, 4) : 0 };
  }
  // Video: cần nhận ảnh khởi đầu (start_image / image) hoặc ảnh tham chiếu
  const startRole = roles.includes('start_image') ? 'start_image' : roles.includes('image') ? 'image' : roles.includes('image_references') ? 'image_references' : null;
  if (!startRole) return null;
  const refRole = roles.includes('image_references') && startRole !== 'image_references' ? 'image_references' : null;
  // durations null = model tự quyết thời lượng (không gửi duration)
  return { ...base, startRole, refRole, maxRefs: refRole ? 3 : 0, durations: pickDurations(params, m.durations) };
}

// Model hợp làm hook phim dọc (đứng đầu menu, nhóm "Đề xuất cho hook")
export const RECOMMENDED = {
  image: ['gpt_image_2_6', 'nano_banana_pro', 'grok_image_2_0', 'seedream_v5_pro', 'soul_2', 'flux_3_image'],
  video: ['seedance_2_5', 'kling3_0', 'kling4_0', 'veo3_1', 'minimax_h3', 'wan3_0', 'seedance_2_0', 'gemini_omni_flash_1_2'],
};

export function buildCatalog(raw) {
  const seen = new Set();
  const list = raw.map(buildModel).filter((m) => m && !seen.has(m.id) && seen.add(m.id));
  const rank = (m) => {
    const i = RECOMMENDED[m.kind].indexOf(m.id);
    return i < 0 ? 100 : i;
  };
  return list.map((m) => ({ ...m, recommended: rank(m) < 100 })).sort((a, b) => a.kind.localeCompare(b.kind) || rank(a) - rank(b));
}
