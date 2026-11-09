// Đọc kết quả Virality Predictor của Higgsfield (F16 đợt 2) thành điểm gọn cho UI. Hàm thuần.
// Dạng dữ liệu của tool chưa có tài liệu (chỉ mô tả "dashboard"): tìm theo tên trường ở mọi độ sâu, thang 0–1 đổi
// sang 0–100. Trang Higgsfield nêu: Engagement score, virality, hold rate, giây hook mạnh nhất, não 5 vùng.
export const MAX_SCORE_SEC = 15;
// idle = Default Mode Network (Higgsfield ghi "lower better": cao = khán giả lơ đãng)
export const BRAIN = ['vision', 'sound', 'language', 'attention', 'idle'];
const BRAIN_KEYS = {
  vision: /^(vision|visual)/i,
  sound: /^(sound|audio|auditory)/i,
  idle: /^default_?mode/i,
  attention: /^(frontoparietal_?)?attention/i,
  language: /^(language|speech|verbal)/i,
};
const FIELDS = {
  engagement: /^(engagement(_?score)?|engagement_score)$/i,
  virality: /^(virality(_?score)?|viral(_?score|ity_potential)?)$/i,
  holdRate: /^(hold(_?rate)?|retention(_?rate)?|watch_?through)$/i,
  retentionRisk: /^(retention_?risk|drop_?off_?risk)$/i,
  hookStrength: /^hook_?(strength|score)$/i,
  peakSec: /^(peak(_?hook)?(_?(sec|second|time|timestamp|at))?|best_?moment(_?sec)?|hook_?peak(_?sec)?)$/i,
};

function walk(v, fn, path = []) {
  if (Array.isArray(v)) v.forEach((x, i) => walk(x, fn, [...path, i]));
  else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) { fn(k, x, path); walk(x, fn, [...path, k]); }
}

// Số trong trường: số thẳng, hoặc object { score|value } ; "82%" → 82
function num(x) {
  if (typeof x === 'number' && Number.isFinite(x)) return x;
  if (typeof x === 'string' && /^\s*-?\d+(\.\d+)?\s*%?\s*$/.test(x)) return Number.parseFloat(x);
  if (x && typeof x === 'object') return num(x.score ?? x.value ?? x.percent ?? null);
  return null;
}
// 0–1 → 0–100, giữ 0–100, làm tròn 1 chữ số
const pct = (v) => (v == null ? null : Math.round((v <= 1 ? v * 100 : Math.min(v, 100)) * 10) / 10);

// Mảng điểm theo thời gian: [{t|time|second, v|value|score|engagement}] hoặc [số] (mỗi phần tử 1 giây)
function timelineIn(payload) {
  let best = null;
  walk(payload, (k, x) => {
    if (best || !Array.isArray(x) || x.length < 3 || !/(timeline|curve|series|per_?second|engagement_?over|attention_?curve)/i.test(k)) return;
    const pts = x.map((p, i) => (typeof p === 'number' ? { t: i, v: p } : { t: num(p?.t ?? p?.time ?? p?.second ?? p?.timestamp) ?? i, v: num(p?.v ?? p?.value ?? p?.score ?? p?.engagement ?? p?.attention) }))
      .filter((p) => p.v != null);
    if (pts.length >= 3) best = pts.map((p) => ({ t: p.t, v: pct(p.v) }));
  });
  return best;
}

// Dạng thật của job_display (khảo sát 09/11/2026): analysis.scores { brain_engagement, viral_potential, sustain,
// hook_score, peak_second }, regions [{ id, mean_score 0–1 }], global_scores_by_frame (1 giây / phần tử)
function fromAnalysis(payload) {
  let a = null;
  walk(payload, (k, x) => { if (!a && k === 'analysis' && x?.scores && typeof x.scores === 'object') a = x; });
  if (!a) return null;
  const sc = a.scores;
  const brain = {};
  for (const r of a.regions ?? []) {
    const b = Object.entries(BRAIN_KEYS).find(([, re]) => re.test(r.id ?? ''))?.[0];
    if (b && num(r.mean_score) != null) brain[b] = pct(num(r.mean_score));
  }
  const times = a.timeline?.time_seconds ?? [];
  const frames = Array.isArray(a.global_scores_by_frame) ? a.global_scores_by_frame : [];
  const timeline = frames.length >= 3 ? frames.map((v, i) => ({ t: times[i] ?? i, v: pct(v) })) : null;
  const out = {
    engagement: pct(num(sc.brain_engagement ?? sc.overall_score)),
    virality: pct(num(sc.viral_potential ?? sc.overall_score)),
    holdRate: pct(num(sc.sustain)),
    retentionRisk: null,
    hookStrength: pct(num(sc.hook_score)),
    peakSec: num(sc.peak_second),
    brain,
    timeline,
  };
  return out.engagement == null && out.virality == null ? null : out;
}

// payloads: các kết quả thô của tool (mới nhất sau cùng) → { engagement, virality, holdRate, retentionRisk, hookStrength,
// peakSec, brain{…}, timeline } hoặc null khi không thấy điểm chính nào
export function normalizeScore(payloads) {
  for (const p of [].concat(payloads).filter(Boolean).reverse()) {
    const real = fromAnalysis(p);
    if (real) return real;
  }
  const out = { engagement: null, virality: null, holdRate: null, retentionRisk: null, hookStrength: null, peakSec: null, brain: {}, timeline: null };
  for (const p of [].concat(payloads).filter(Boolean)) {
    walk(p, (k, x) => {
      for (const [f, re] of Object.entries(FIELDS)) {
        if (!re.test(k)) continue;
        const v = num(x);
        if (v == null) continue;
        out[f] = f === 'peakSec' ? Math.round(v * 100) / 100 : pct(v);
      }
      for (const [b, re] of Object.entries(BRAIN_KEYS)) {
        const v = re.test(k) ? num(x) : null;
        if (v != null) out.brain[b] = pct(v);
      }
    });
    out.timeline = timelineIn(p) ?? out.timeline;
  }
  // Không có giây đỉnh nhưng có đường điểm: lấy giây cao nhất
  if (out.peakSec == null && out.timeline?.length) out.peakSec = out.timeline.reduce((a, b) => (b.v > a.v ? b : a)).t;
  return out.engagement == null && out.virality == null ? null : out;
}

// Video gợi ý: Engagement cao nhất, hòa thì Virality cao hơn
export function pickBest(items) {
  const scored = items.filter((x) => x.score && (x.score.engagement != null || x.score.virality != null));
  if (!scored.length) return null;
  const key = (x) => [x.score.engagement ?? -1, x.score.virality ?? -1];
  return scored.reduce((a, b) => {
    const [ae, av] = key(a);
    const [be, bv] = key(b);
    return be > ae || (be === ae && bv > av) ? b : a;
  }).file;
}
