// plan.json → EDL + SRT mỗi timeline, CutPlan.md, Report.csv. Port 1-1 engine-reference/build_cuts.py (golden test khớp byte).
// buildPlan không ghi đĩa: dựng hết trong bộ nhớ, lỗi thì ném trước khi có file nào bị ghi dở.
import fs from 'node:fs';
import path from 'node:path';
import { writeFileAtomic } from '../../store.js';
import { edlEvent, edlHeader, edlText, stem } from './edl.js';
import { bodySection, outputSection, reportCsv, reportRow, scenario } from './report.js';
import { parseSrt, wrapCue } from './srt.js';
import { fixed, fmtSrt, hms, pyFloat, roundHalfEven, tc, toFrames } from './timecode.js';

export class BuildError extends Error {}

const DEFAULT_SUB = { max_chars: 32, single_line: false };

function cmpCue(p, q) {
  if (p[0] !== q[0]) return p[0] - q[0];
  if (p[1] !== q[1]) return p[1] - q[1];
  return p[2] < q[2] ? -1 : p[2] > q[2] ? 1 : 0;
}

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

// Độ dài (giây) của chuỗi đoạn, tính theo frame như EDL; plan-validate dùng chung để so body min/max
export const segmentsLength = (plan, segs) =>
  segs.reduce((sum, [c, a, b]) => sum + toFrames(b, clipFps(plan, c)) - toFrames(a, clipFps(plan, c)), 0) / (plan.fps[0] / plan.fps[1]);

export function buildPlan(plan, { baseDir = process.cwd(), readFile = (p) => fs.readFileSync(p, 'utf8') } = {}) {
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

  const CUES = {};
  for (const [c, v] of Object.entries(plan.clips)) {
    if (v.srt) CUES[c] = parseSrt(readFile(path.resolve(baseDir, v.srt)));
  }

  const files = [];
  // Một timeline: EDL + SRT; leadIn = số giây trống đầu timeline (chỗ cho hook AI loại C)
  function build(name, segs, leadIn = 0) {
    let rec = roundHalfEven(leadIn * FPS);
    const E = edlHeader(name);
    const S = [];
    const W = [];
    const rows = [];
    merge(segs).forEach(([c, a, b], idx) => {
      const i = idx + 1;
      const d0 = clip(c).dur;
      if (d0 && b > d0 + 0.01) throw new BuildError(`${name}: ${c} out ${pyFloat(b)} > dur ${pyFloat(d0)}`);
      const cf = cfps(c);
      const fa = toFrames(a, cf);
      const fb = toFrames(b, cf);
      const n = fb - fa;
      E.push(...edlEvent(i, c, { fa, fb, rec, n }, NB));
      const sa = fa / cf;
      const sb = fb / cf;
      const ra = rec / FPS;
      for (const [x, y, t] of CUES[c] ?? []) {
        const x2 = Math.max(x, sa);
        const y2 = Math.min(y, sb);
        if (y2 <= x2) continue;
        const head = Array.from(t).slice(0, 30).join('');
        if (y2 - x2 < 0.3 && (x2 > x + 0.01 || y2 < y - 0.01)) {
          W.push(`dropped sliver '${head}' ${c}@${pyFloat(x)}`);
          continue;
        }
        if (x2 > x + 0.05 || y2 < y - 0.05) W.push(`CLIPPED '${head}' ${c}@${pyFloat(x)}`);
        S.push(...wrapCue(ra + ((x2 - sa) * cf) / FPS, ra + ((y2 - sa) * cf) / FPS, t, SUB));
      }
      rows.push(`| ${i} | ${c} | ${lab(c)} | ${tc(fa, NB)} | ${tc(fb, NB)} | ${tc(rec, NB)} | ${tc(rec + n, NB)} | ${fixed(n / FPS, 2)} |`);
      rec += n;
    });
    S.sort(cmpCue);
    files.push({ rel: `${name}/${name}.edl`, data: edlText(E) });
    files.push({ rel: `${name}/${name}.srt`, data: S.map(([x, y, t], k) => `${k + 1}\n${fmtSrt(x)} --> ${fmtSrt(y)}\n${t}\n\n`).join('') });
    return { T: rec / FPS, rows, W, cues: S.length };
  }

  const md = [];
  const report = [];
  const summary = [];
  const { body_min: DMIN, body_max: DMAX } = plan;
  for (const [bn, bs] of Object.entries(plan.bodies ?? {})) {
    const name = `${plan.show}_${bn}`;
    const { T, rows, W, cues } = build(name, bs);
    const warnings = [...W];
    if (DMIN && T < DMIN) warnings.push(`BODY ${hms(T)} < min ${hms(DMIN)}`);
    if (DMAX && T > DMAX) warnings.push(`BODY ${hms(T)} > max ${hms(DMAX)}`);
    summary.push({ name, kind: 'body', eps: eps(bs), edlLen: T, bodyLen: T, cues, warnings });
    md.push(...bodySection(name, T, eps(bs), rows));
  }
  for (const o of plan.outputs) {
    const type = o.type ?? '';
    const hook = o.hook && typeof o.hook === 'object' ? o.hook : { desc: o.hook ?? '' };
    const body = o.body ? plan.bodies?.[o.body] : o.segments;
    if (!body?.length) throw new BuildError(`${o.name}: body ${o.body ?? '(segments)'} missing`);
    const hsegs = type === 'A' || type === 'B' ? (hook.segments ?? []) : [];
    const lead = type === 'C' ? Number(hook.ai_len ?? 0) : 0;
    const { T, rows, W, cues } = build(o.name, [...hsegs, ...body], lead);
    const bodyT = seglen(body);
    const hookEps = eps(hsegs);
    const bodyEps = eps(body);
    const scen = scenario(type, hookEps, bodyEps, plan.timer);
    const used = eps([...hsegs, ...body]);
    summary.push({ name: o.name, kind: 'output', type, scenario: scen, edlLen: T, bodyLen: bodyT, cues, warnings: W });
    report.push(reportRow(o, { type, scen, hook, hookEps, bodyEps, T, bodyT }));
    md.push(...outputSection(o, { type, scen, T, bodyT, hook, lead, used, rows }));
  }
  files.push({ rel: `_Docs/${plan.show}_CutPlan.md`, data: md.join('\n') });
  if (report.length) files.push({ rel: `_Docs/${plan.show}_Report.csv`, data: reportCsv(report) });
  return { files, summary };
}

// Ghi kết quả buildPlan vào outDir (mỗi file ghi tạm rồi rename)
export async function writeBuild(outDir, files) {
  for (const f of files) await writeFileAtomic(path.join(outDir, f.rel), f.data);
}
