// plan.json → Premiere XML (+ EDL tùy chọn) + SRT mỗi timeline, CutPlan.md, Report.csv.
// Port 1-1 engine-reference/build_cuts.py (golden test khớp byte, XML bỏ qua <uuid>).
// buildPlan không ghi đĩa: dựng hết trong bộ nhớ, lỗi thì ném trước khi có file nào bị ghi dở.
import fs from 'node:fs';
import path from 'node:path';
import { writeFileAtomic } from '../../store.js';
import { edlEvent, edlHeader, edlText, stem } from './edl.js';
import { bodySection, outputSection, reportCsv, reportRow, scenario } from './report.js';
import { parseSrt, wrapCue } from './srt.js';
import { wrapLang } from './srt-lang.js';
import { LANGS } from '../subs/langs.js';
import { fixed, fmtSrt, hms, pyFloat, roundHalfEven, tc, toFrames } from './timecode.js';
import { batchXml, timelineXml } from './xml.js';
import { hasNonAscii } from '../path-ascii.js';
import { FORMATS } from './formats.js';

export class BuildError extends Error {}

const DEFAULT_SUB = { max_chars: 32, single_line: false };
export { FORMATS };

// Như bản Python: luôn XML + SRT, EDL khi plan.edl
export const planFormats = (plan) => (plan.edl ? FORMATS : ['xml', 'srt']);

function cmpCue(p, q) {
  if (p[0] !== q[0]) return p[0] - q[0];
  if (p[1] !== q[1]) return p[1] - q[1];
  return p[2] < q[2] ? -1 : p[2] > q[2] ? 1 : 0;
}

const srtText = (cues) => cues.map(([x, y, t], k) => `${k + 1}\n${fmtSrt(x)} --> ${fmtSrt(y)}\n${t}\n\n`).join('');

// Gộp hai đoạn liền nhau cùng clip thành một event
function merge(segs) {
  const m = [];
  for (const [c, a, b] of segs) {
    const last = m[m.length - 1];
    if (last && last[0] === c && Math.abs(last[2] - a) < 1e-6) last[2] = b;
    else m.push([c, a, b]);
  }
  return m;
}

// fps nguồn của clip (mixed fps), mặc định fps sequence
export function clipFps(plan, c) {
  const v = plan.clips[c]?.fps ?? plan.fps;
  return v[0] / v[1];
}

// Clip lệch fps lớn (50/60 trong sequence 24): record theo thời gian thật, user không Interpret
const isRealtime = (plan, c) => Boolean(plan.clips[c]?.realtime);

// Độ dài (giây) của chuỗi đoạn, tính theo frame như EDL; plan-validate dùng chung để so body min/max
export function segmentsLength(plan, segs) {
  const FPS = plan.fps[0] / plan.fps[1];
  return segs.reduce((sum, [c, a, b]) => {
    const cf = clipFps(plan, c);
    return sum + (toFrames(b, cf) - toFrames(a, cf)) * (isRealtime(plan, c) ? FPS / cf : 1);
  }, 0) / FPS;
}

// formats: định dạng timeline cần ghi (Cài đặt / job); CutPlan.md và Report.csv luôn có
// subs (F18): [{ lang, maxChars, cues: { <clip>: [[s, e, text]] } }] — sub dịch cùng mốc thời gian với SRT gốc của tập,
// mỗi ngôn ngữ thêm `<tên>_<EN|JP|KR|CN>.srt`; không truyền thì kết quả giữ nguyên từng byte (golden)
export function buildPlan(plan, { baseDir = process.cwd(), readFile = (p) => fs.readFileSync(p, 'utf8'), formats = planFormats(plan), uuid, subs = [] } = {}) {
  const want = new Set(formats);
  if (want.has('xml') && !plan.srcdir) throw new BuildError('plan.srcdir (absolute video folder on the Mac) is required for XML');
  const FPS = plan.fps[0] / plan.fps[1];
  const NB = roundHalfEven(FPS);
  const SUB = { ...DEFAULT_SUB, ...plan.sub };
  const clip = (c) => {
    if (!plan.clips[c]) throw new BuildError(`unknown clip ${c}`);
    return plan.clips[c];
  };
  const cfps = (c) => clipFps(plan, c);
  const lab = (c) => clip(c).label || stem(c);
  const eps = (segs) => [...new Set(segs.map(([c]) => lab(c)))];
  const seglen = (segs) => segmentsLength(plan, segs);
  const xmlCtx = {
    FPS,
    cfps,
    nframes: (c) => clip(c).frames || roundHalfEven(clip(c).dur * cfps(c)),
    width: plan.width ?? 1080,
    height: plan.height ?? 1920,
    samplerate: plan.samplerate ?? 44100,
    afade: plan.afade ?? 0,
    realtime: (c) => clip(c).realtime,
    srcdir: plan.srcdir,
  };

  const CUES = {};
  for (const [c, v] of Object.entries(plan.clips)) {
    if (v.srt) CUES[c] = parseSrt(readFile(path.resolve(baseDir, v.srt)));
  }

  const files = [];
  // Studio (F08) đọc đoạn + câu sub đã re-time của từng timeline từ đây, không tính lại cho khỏi lệch builder
  const timelines = {};
  // Studio (F09) sửa từng đoạn của plan (chưa gộp): mỗi đoạn biết chỗ của nó trong plan + rec IN/OUT để kéo mép, cắt, xóa
  function pieces(segs, paths, leadIn) {
    let rec = roundHalfEven(leadIn * FPS);
    return segs.map(([c, a, b], i) => {
      const cf = cfps(c);
      const fa = toFrames(a, cf);
      const fb = toFrames(b, cf);
      const n = isRealtime(plan, c) ? roundHalfEven(((fb - fa) * FPS) / cf) : fb - fa;
      const p = { path: paths[i], clip: c, label: lab(c), a, b, recIn: rec / FPS, recOut: (rec + n) / FPS };
      rec += n;
      return p;
    });
  }

  // Một timeline: XML / EDL / SRT; leadIn = số giây trống đầu timeline (chỗ cho hook AI loại C); nHook = số đoạn hook ở đầu
  function build(name, segs, leadIn = 0, nHook = 0, paths = []) {
    let rec = roundHalfEven(leadIn * FPS);
    const E = edlHeader(name);
    const S = [];
    const L = subs.map(() => []);
    const W = [];
    const rows = [];
    const parts = [];
    const merged = merge(segs);
    const hookCount = nHook ? merge(segs.slice(0, nHook)).length : 0;
    merged.forEach(([c, a, b], idx) => {
      const i = idx + 1;
      const d0 = clip(c).dur;
      if (d0 && b > d0 + 0.01) throw new BuildError(`${name}: ${c} out ${pyFloat(b)} > dur ${pyFloat(d0)}`);
      const cf = cfps(c);
      const fa = toFrames(a, cf);
      const fb = toFrames(b, cf);
      const rt = isRealtime(plan, c);
      const n = rt ? roundHalfEven(((fb - fa) * FPS) / cf) : fb - fa;
      // giây nguồn → giây timeline: realtime giữ nguyên, Interpret thì co giãn theo cf/FPS
      const k = rt ? 1 : cf / FPS;
      E.push(...edlEvent(i, c, { fa, fb, rec, n }, NB));
      const sa = fa / cf;
      const sb = fb / cf;
      const ra = rec / FPS;
      // Sub dịch: cắt + căn thời gian y hệt bản gốc, ngắt dòng theo luật ngôn ngữ; cảnh báo chỉ tính trên bản gốc
      for (const [li, sub] of subs.entries()) {
        for (const [x, y, t] of sub.cues[c] ?? []) {
          const x2 = Math.max(x, sa);
          const y2 = Math.min(y, sb);
          if (y2 <= x2 || (y2 - x2 < 0.3 && (x2 > x + 0.01 || y2 < y - 0.01))) continue;
          L[li].push(...wrapLang(ra + (x2 - sa) * k, ra + (y2 - sa) * k, t, sub.lang, sub.maxChars));
        }
      }
      for (const [x, y, t] of CUES[c] ?? []) {
        const x2 = Math.max(x, sa);
        const y2 = Math.min(y, sb);
        if (y2 <= x2) continue;
        const head = Array.from(t).slice(0, 30).join('');
        if (y2 - x2 < 0.3 && (x2 > x + 0.01 || y2 < y - 0.01)) {
          W.push(`dropped sliver '${head}' ${c}@${pyFloat(x)}`);
          continue;
        }
        const clipped = x2 > x + 0.05 || y2 < y - 0.05;
        if (clipped) W.push(`CLIPPED '${head}' ${c}@${pyFloat(x)}`);
        for (const cue of wrapCue(ra + (x2 - sa) * k, ra + (y2 - sa) * k, t, SUB)) S.push(Object.assign(cue, { meta: { clip: c, at: x, clipped } }));
      }
      parts.push({ clip: c, label: lab(c), part: idx < hookCount ? 'hook' : 'body', fa, fb, cfps: cf, srcIn: sa, srcOut: sb, recIn: ra, recOut: (rec + n) / FPS, realtime: rt });
      rows.push(`| ${i} | ${c} | ${lab(c)} | ${tc(fa, NB)} | ${tc(fb, NB)} | ${tc(rec, NB)} | ${tc(rec + n, NB)} | ${fixed(n / FPS, 2)} |`);
      rec += n;
    });
    S.sort(cmpCue);
    timelines[name] = { leadIn, len: rec / FPS, segments: parts, pieces: pieces(segs, paths, leadIn), cues: S.map((q) => ({ s: q[0], e: q[1], t: q[2], ...q.meta })) };
    if (want.has('xml')) files.push({ rel: `${name}/${name}.xml`, data: timelineXml(name, merged, leadIn, xmlCtx, uuid) });
    if (want.has('edl')) files.push({ rel: `${name}/${name}.edl`, data: edlText(E) });
    if (want.has('srt')) files.push({ rel: `${name}/${name}.srt`, data: srtText(S) });
    subs.forEach((sub, li) => files.push({ rel: `${name}/${name}_${LANGS[sub.lang].suffix}.srt`, data: srtText(L[li].sort(cmpCue)) }));
    return { T: rec / FPS, rows, W, cues: S.length };
  }

  const md = [];
  const report = [];
  const summary = [];
  // XML gộp cả batch: bin theo body, creative không có body (plan legacy) để ngoài cùng
  const groups = new Map();
  const { body_min: DMIN, body_max: DMAX } = plan;
  for (const [bn, bs] of Object.entries(plan.bodies ?? {})) {
    const name = `${plan.show}_${bn}`;
    const { T, rows, W, cues } = build(name, bs, 0, 0, bs.map((_, i) => ['bodies', bn, i]));
    const warnings = [...W];
    if (DMIN && T < DMIN) warnings.push(`BODY ${hms(T)} < min ${hms(DMIN)}`);
    if (DMAX && T > DMAX) warnings.push(`BODY ${hms(T)} > max ${hms(DMAX)}`);
    groups.set(bn, { bin: name, timelines: [{ name, segs: merge(bs), leadIn: 0 }] });
    summary.push({ name, kind: 'body', eps: eps(bs), timelineLen: T, bodyLen: T, cues, warnings });
    md.push(...bodySection(name, T, eps(bs), rows));
  }
  plan.outputs.forEach((o, oi) => {
    const type = o.type ?? '';
    const hook = o.hook && typeof o.hook === 'object' ? o.hook : { desc: o.hook ?? '' };
    const body = o.body ? plan.bodies?.[o.body] : o.segments;
    if (!body?.length) throw new BuildError(`${o.name}: body ${o.body ?? '(segments)'} missing`);
    const hsegs = type === 'A' || type === 'B' ? (hook.segments ?? []) : [];
    const lead = type === 'C' ? Number(hook.ai_len ?? 0) : 0;
    const bodyPaths = o.body ? body.map((_, i) => ['bodies', o.body, i]) : body.map((_, i) => ['outputs', oi, 'segments', i]);
    const paths = [...hsegs.map((_, i) => ['outputs', oi, 'hook', 'segments', i]), ...bodyPaths];
    const { T, rows, W, cues } = build(o.name, [...hsegs, ...body], lead, hsegs.length, paths);
    const bodyT = seglen(body);
    const hookEps = eps(hsegs);
    const bodyEps = eps(body);
    const scen = scenario(type, hookEps, bodyEps, plan.timer);
    const used = eps([...hsegs, ...body]);
    if (!groups.has(o.body)) groups.set(o.body, { bin: null, timelines: [] });
    groups.get(o.body).timelines.push({ name: o.name, segs: merge([...hsegs, ...body]), leadIn: lead });
    summary.push({ name: o.name, kind: 'output', type, scenario: scen, timelineLen: T, bodyLen: bodyT, cues, warnings: W });
    report.push(reportRow(o, { type, scen, hook, hookEps, bodyEps, T, bodyT }));
    md.push(...outputSection(o, { type, scen, T, bodyT, hook, lead, used, rows }));
  });
  if (want.has('xml')) files.push({ rel: `${plan.show}_All.xml`, data: batchXml(plan.show, [...groups.values()], xmlCtx, uuid && (() => uuid)) });
  files.push({ rel: `_Docs/${plan.show}_CutPlan.md`, data: md.join('\n') });
  if (report.length) files.push({ rel: `_Docs/${plan.show}_Report.csv`, data: reportCsv(report) });
  const warnings = [plan.srcdir, plan.outdir].some(hasNonAscii) ? ['non-ascii-path'] : [];
  return { files, summary, warnings, timelines };
}

// Ghi kết quả buildPlan vào outDir (mỗi file ghi tạm rồi rename)
export async function writeBuild(outDir, files) {
  const root = path.resolve(outDir);
  for (const f of files) {
    const target = path.resolve(root, f.rel);
    // Tên body/creative lạ ("..", "/") không bao giờ được ghi ra ngoài thư mục xuất
    if (!target.startsWith(`${root}${path.sep}`)) throw new BuildError(`refusing to write outside ${outDir}: ${f.rel}`);
    await writeFileAtomic(target, f.data);
  }
}
