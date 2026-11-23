// Kiểm plan.json trước khi build: JSON Schema rồi luật nghiệp vụ (docs/00, docs/01 mục claude-runner).
// Lỗi gồm rule (để web dịch qua i18n) + message tiếng Việt; formatErrors() ra văn bản gửi lại Claude sửa.
// Mục có level 'warning' chỉ nhắc (vd. hook hơi ngắn/dài), không chặn build.
import { createRequire } from 'node:module';
import Ajv from 'ajv';
import { segmentsLength } from './builder/index.js';
import { spreadTypes } from './body-plan.js';
import { hms } from './builder/timecode.js';

const schema = createRequire(import.meta.url)('../schemas/plan.schema.json');
const validateSchema = new Ajv({ allErrors: true }).compile(schema);

// Sai số giống builder (build_cuts.py dừng khi out > dur + 0.01)
const DUR_TOLERANCE = 0.01;
// Luật hook A/B: đích 15–20s (F17, Trace chốt 12/11/2026: hook dài mất hay). Ngắn hơn 12s hoặc 20–21s thì nhắc,
// quá 21s là lỗi chặn (lượt FIX của Claude cắt lại, Studio báo đỏ)
export const HOOK_LEN = { min: 15, max: 20, warnMin: 12, hardMax: 21 };

// "E3", "Ep3", "E2.1" → [3, 0], [3, 0], [2, 1] để so thứ tự tập
export function episodeKey(label) {
  const m = /(\d+)(?:\.(\d+))?$/.exec(label ?? '');
  return m ? [Number(m[1]), Number(m[2] ?? 0)] : null;
}
const cmpKey = (p, q) => p[0] - q[0] || p[1] - q[1];
const inRange = (key, [from, to]) => cmpKey(key, episodeKey(from)) >= 0 && episodeKey(to)[0] >= key[0];

// series (series.json, tùy chọn): biết tập nhánh (bad ending) và thứ tự tập thật theo map, không chỉ số trong label
export function validatePlan(plan, { request, series } = {}) {
  if (!validateSchema(plan)) {
    return validateSchema.errors.map((e) => ({
      rule: 'schema',
      path: e.instancePath || '/',
      params: e.params,
      message: `Sai cấu trúc ở ${e.instancePath || '/'}: ${e.message}`,
    }));
  }
  const errors = [];
  const add = (rule, path, message, params = {}) => errors.push({ rule, path, params, message });
  const warn = (rule, path, message, params = {}) => errors.push({ rule, path, params, message, level: 'warning' });
  // Chế độ CHỈ XUẤT HOOK: không có body, mỗi output là một hook A/B nằm trong outputs[].segments
  const hooksOnly = request?.mode === 'hooks';
  const label = (c) => plan.clips[c]?.label || c;
  const bodies = plan.bodies ?? {};
  const mapped = (series?.episodes ?? []).filter((e) => e.file && e.label);
  const branchFiles = new Set(mapped.filter((e) => e.branch).map((e) => e.file));
  // Thứ tự tập: theo số trong label; tập có trong map của series thì theo thứ tự map (label lạ vẫn so được)
  const order = new Map(mapped.filter((e) => !e.branch).map((e, i) => [e.file, i]));
  const orderKey = (c) => (order.has(c) ? [order.get(c), 0] : episodeKey(label(c)));

  // Tập nhánh phụ (bad ending) không được vào body và hook A (nợ F09): nhánh không thuộc mạch truyện chính
  function checkBranch(segs, path, what) {
    segs.forEach(([c], i) => {
      if (branchFiles.has(c)) add('branch-episode', `${path}[${i}]`, `${path}[${i}]: ${what} dùng ${label(c)} là tập nhánh phụ`, { ep: label(c) });
    });
  }

  // Từng đoạn: clip có thật, IN < OUT, OUT không quá thời lượng tập
  function checkSegments(segs, path) {
    let ok = true;
    segs.forEach(([c, a, b], i) => {
      const p = `${path}[${i}]`;
      const clip = plan.clips[c];
      if (!clip) {
        ok = false;
        return add('clip-unknown', p, `${p}: clip "${c}" không có trong clips`, { clip: c });
      }
      if (!episodeKey(label(c))) add('label-unknown', p, `${p}: không đọc được số tập từ label "${label(c)}"`, { label: label(c) });
      if (a < 0 || a >= b) add('seg-order', p, `${p}: IN ${a} phải ≥ 0 và nhỏ hơn OUT ${b}`, { in: a, out: b });
      if (clip.dur && b > clip.dur + DUR_TOLERANCE) add('seg-over-dur', p, `${p}: OUT ${b} vượt thời lượng ${label(c)} (${clip.dur}s)`, { out: b, dur: clip.dur });
    });
    return ok;
  }

  // Body: tập chỉ đi tới, trong một tập thời gian chỉ tăng
  function checkForward(segs, path) {
    const lastOut = {};
    segs.forEach(([c, a, b], i) => {
      const p = `${path}[${i}]`;
      const [pc] = segs[i - 1] ?? [];
      const both = pc && order.has(c) && order.has(pc);
      const key = both ? orderKey(c) : episodeKey(label(c));
      const prevKey = pc && (both ? orderKey(pc) : episodeKey(label(pc)));
      if (key && prevKey && cmpKey(key, prevKey) < 0) add('ep-backward', p, `${p}: ${label(c)} đứng sau ${label(pc)}, body chỉ được đi tới`, { ep: label(c), prev: label(pc) });
      if (c in lastOut && a < lastOut[c]) add('time-backward', p, `${p}: ${label(c)} IN ${a} lùi về trước OUT ${lastOut[c]} của đoạn trước`, { in: a, prevOut: lastOut[c] });
      lastOut[c] = b;
    });
  }

  function checkRange(segs, path, range, rule, what) {
    if (!range) return;
    segs.forEach(([c], i) => {
      const key = episodeKey(label(c));
      if (key && !inRange(key, range)) add(rule, `${path}[${i}]`, `${path}[${i}]: ${what} dùng ${label(c)}, ngoài khoảng ${range[0]}–${range[1]}`, { ep: label(c), range });
    });
  }

  // Tên <SHOW>_V<n>_E<từ>-<đến> phải khớp tập đầu/cuối của body để báo cáo không ghi sai tập
  function checkName(o, path) {
    const m = /_E(\d+(?:\.\d+)?)-(\d+(?:\.\d+)?)$/.exec(o.name);
    const segs = o.body ? bodies[o.body] : o.segments;
    if (!m || !segs?.length) return;
    const [first, last] = [segs[0][0], segs[segs.length - 1][0]].map((c) => label(c));
    const [kf, kl] = [episodeKey(first), episodeKey(last)];
    if (kf && kl && (cmpKey(kf, episodeKey(m[1])) || cmpKey(kl, episodeKey(m[2])))) {
      add('name-eps', path, `${path}: tên "${o.name}" ghi E${m[1]}-${m[2]} nhưng body đi ${first} → ${last}`, { name: o.name, first, last });
    }
  }

  // Mỗi hook nằm trong đúng 1 tập (luật hook A/B); độ dài theo HOOK_LEN
  function checkHook(segs, path) {
    const files = [...new Set(segs.map(([c]) => c))];
    if (files.length > 1) add('hook-one-episode', path, `${path}: hook dùng ${files.length} tập (${files.map(label).join(', ')}), mỗi hook chỉ lấy trong 1 tập`, { eps: files.map(label) });
    const len = segmentsLength(plan, segs);
    const msg = `${path}: hook dài ${len.toFixed(1)}s, nên ${HOOK_LEN.min}–${HOOK_LEN.max}s (frame đầu vào thẳng khoảnh khắc móc)`;
    if (len > HOOK_LEN.hardMax + 1e-6) add('hook-length', path, msg, { length: len, ...HOOK_LEN });
    else if (len < HOOK_LEN.warnMin || len > HOOK_LEN.max + 1e-6) warn('hook-length', path, msg, { length: len, ...HOOK_LEN });
  }

  // Tên hook rời: <SHOW>_Hook<A|B><n>_E<tập>_<Mo_ta_khong_dau>, tập trong tên khớp tập của hook
  function checkHookName(o, path) {
    const m = new RegExp(`^${plan.show}_Hook([AB])\\d+_E(\\d+(?:\\.\\d+)?)_[A-Za-z0-9_]+$`).exec(o.name);
    const ep = o.segments?.[0] && label(o.segments[0][0]);
    const bad = !m || m[1] !== o.type || (ep && episodeKey(ep) && cmpKey(episodeKey(ep), episodeKey(`E${m[2]}`)));
    if (bad) add('hook-name', path, `${path}: tên "${o.name}" phải là ${plan.show}_Hook${o.type ?? 'A'}<n>_${ep ?? 'E<tập>'}_<Mo_ta>`, { name: o.name, ep });
  }

  // Hai creative dùng cùng một đoạn hook (chồng ≥ 50% hook ngắn hơn) thì nhắc (nợ F09): người xem thấy lặp
  function checkHookDuplicates() {
    const hooks = plan.outputs.map((o, i) => ({ i, name: o.name, segs: hooksOnly ? o.segments : o.hook?.segments })).filter((x) => x.segs?.length);
    const len = (segs) => segs.reduce((s, [, a, b]) => s + Math.max(0, b - a), 0);
    const shared = (p, q) => p.reduce((s, [c, a, b]) => s + q.filter(([d]) => d === c).reduce((t, [, x, y]) => t + Math.max(0, Math.min(b, y) - Math.max(a, x)), 0), 0);
    hooks.forEach((p, k) => hooks.slice(k + 1).forEach((q) => {
      if (shared(p.segs, q.segs) >= 0.5 * Math.min(len(p.segs), len(q.segs))) {
        warn('hook-duplicate', `outputs[${q.i}]`, `outputs[${q.i}]: hook của ${q.name} trùng hook của ${p.name}`, { name: q.name, other: p.name });
      }
    }));
  }

  // Mỗi body đúng số video đã chia. Body gắn loại (09/11/2026): video loại nào dùng body loại đó.
  // Job cũ (body không gắn loại): mỗi loại A/B/C lệch giữa các body tối đa 1
  function checkSpread(want, perBody) {
    for (const b of want) {
      if (b.outputs != null && perBody[b.name].all !== b.outputs) {
        add('body-outputs', `bodies.${b.name}`, `Body ${b.name} cần ${b.outputs} video, đang có ${perBody[b.name].all}`, { body: b.name, want: b.outputs, got: perBody[b.name].all });
      }
    }
    if (want.every((b) => b.type)) {
      const typeOf = new Map(want.map((b) => [b.name, b.type]));
      plan.outputs.forEach((o, i) => {
        const bt = typeOf.get(o.body);
        if (bt && o.type && bt !== o.type) add('body-type', `outputs[${i}]`, `outputs[${i}]: ${o.name} loại ${o.type} phải dùng body loại ${o.type}, đang dùng ${o.body} (loại ${bt})`, { name: o.name, type: o.type, body: o.body, bodyType: bt });
      });
      return;
    }
    if (want.length < 2 || !request?.ratio) return;
    for (const t of ['A', 'B', 'C']) {
      const n = want.map((b) => perBody[b.name][t]);
      if (Math.max(...n) - Math.min(...n) > 1) {
        const hint = Object.entries(spreadTypes(request.ratio, want)).map(([bn, c]) => `${bn} A${c.A} B${c.B} C${c.C}`).join(', ');
        add('body-types', '/outputs', `Loại ${t} chia lệch giữa các body (${want.map((b, i) => `${b.name}: ${n[i]}`).join(', ')}). Gợi ý: ${hint}`, { type: t, counts: n });
      }
    }
  }

  // request.bodies (job.json): [{ name, min, max, outputs }]; không có request thì dùng body_min/max chung của plan
  const wantBodies = request?.bodies;
  const limits = (bn) => {
    const b = wantBodies?.find((x) => x.name === bn);
    return b ? [b.min, b.max] : [plan.body_min, plan.body_max];
  };
  if (wantBodies && !hooksOnly) {
    const want = wantBodies.map((b) => b.name).sort().join(', ');
    const got = Object.keys(bodies).sort().join(', ');
    if (want !== got) add('bodies-match', '/bodies', `Cần body ${want} (đang có: ${got || 'không có'})`, { want, got });
  }
  for (const [bn, segs] of Object.entries(bodies)) {
    const path = `bodies.${bn}`;
    if (!checkSegments(segs, path)) continue;
    checkForward(segs, path);
    checkBranch(segs, path, `body ${bn}`);
    checkRange(segs, path, request?.bodyRange, 'body-range', `body ${bn}`);
    // Body chọn khoảng tập riêng: chỉ dùng tập trong khoảng đó
    const own = wantBodies?.find((x) => x.name === bn)?.range;
    if (own) checkRange(segs, path, own, 'body-eps', `body ${bn} (tập đã chọn)`);
    const len = segmentsLength(plan, segs);
    const [bodyMin, bodyMax] = limits(bn);
    if ((bodyMin && len < bodyMin) || (bodyMax && len > bodyMax)) {
      add('body-length', path, `Body ${bn} dài ${hms(len)}, phải trong ${hms(bodyMin ?? 0)}–${bodyMax ? hms(bodyMax) : '∞'}`, { length: len, min: bodyMin, max: bodyMax });
    }
  }

  const names = new Set(Object.keys(bodies).map((bn) => `${plan.show}_${bn}`));
  const counts = { A: 0, B: 0, C: 0 };
  const perBody = Object.fromEntries(Object.keys(bodies).map((bn) => [bn, { A: 0, B: 0, C: 0, all: 0 }]));
  plan.outputs.forEach((o, i) => {
    const path = `outputs[${i}]`;
    if (names.has(o.name)) add('name-dup', path, `${path}: tên "${o.name}" bị trùng`, { name: o.name });
    names.add(o.name);
    if (o.type) counts[o.type] += 1;
    if (perBody[o.body]) {
      perBody[o.body].all += 1;
      if (o.type) perBody[o.body][o.type] += 1;
    }
    if (hooksOnly) {
      if (o.type !== 'A' && o.type !== 'B') add('hooks-type', path, `${path}: chế độ chỉ xuất hook chỉ có loại A/B`, { type: o.type });
      checkHookName(o, path);
      if (o.segments && checkSegments(o.segments, `${path}.segments`)) {
        checkForward(o.segments, `${path}.segments`);
        checkHook(o.segments, `${path}.segments`);
        const range = o.type === 'B' ? request.hookRange : request.bodyRange;
        checkRange(o.segments, `${path}.segments`, range, o.type === 'B' ? 'hook-b-range' : 'hook-a-range', `hook ${o.type}`);
      }
      return;
    }
    checkName(o, path);
    if (o.body && !bodies[o.body]) add('body-unknown', path, `${path}: body "${o.body}" không có trong bodies`, { body: o.body });
    if (o.segments && checkSegments(o.segments, `${path}.segments`)) checkForward(o.segments, `${path}.segments`);
    const hookSegs = o.hook?.segments;
    if (o.type === 'C' && hookSegs) add('hook-c-segments', `${path}.hook`, `${path}: hook loại C là hook AI, không lấy đoạn từ phim`);
    if ((o.type === 'A' || o.type === 'B') && checkSegments(hookSegs, `${path}.hook.segments`)) {
      checkHook(hookSegs, `${path}.hook.segments`);
      if (o.type === 'A') {
        checkRange(hookSegs, `${path}.hook.segments`, request?.bodyRange, 'hook-a-range', 'hook A');
        checkBranch(hookSegs, `${path}.hook.segments`, 'hook A');
      }
      else checkRange(hookSegs, `${path}.hook.segments`, request?.hookRange, 'hook-b-range', 'hook B (tập trả phí)');
    }
  });

  checkHookDuplicates();

  if (request?.ratio) {
    for (const t of ['A', 'B', 'C']) {
      const want = request.ratio[t] ?? 0;
      // chỉ xuất hook: Claude xuất dư để editor chọn, chỉ tiêu là mức tối thiểu
      if (hooksOnly ? counts[t] < want : counts[t] !== want) add('ratio', '/outputs', `Cần ${want} output loại ${t}, đang có ${counts[t]}`, { type: t, want, got: counts[t] });
    }
  }
  if (wantBodies?.every((b) => perBody[b.name])) checkSpread(wantBodies, perBody);
  if (!hooksOnly && request?.count != null && plan.outputs.length !== request.count) {
    add('count', '/outputs', `Cần ${request.count} output, đang có ${plan.outputs.length}`, { want: request.count, got: plan.outputs.length });
  }
  return errors;
}

// Danh sách lỗi → văn bản gạch đầu dòng để gửi lại Claude
export const formatErrors = (errors) => errors.map((e) => `- [${e.rule}]${e.level === 'warning' ? ' (nhắc)' : ''} ${e.message}`).join('\n');
