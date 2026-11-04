// buildPlan().timelines (Studio F08) phải khớp đúng file builder ghi ra: câu sub = SRT, đoạn = record TC của EDL.
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildPlan } from '../src/services/builder/index.js';
import { fmtSrt, roundHalfEven, tc } from '../src/services/builder/timecode.js';

const ROOT = path.resolve(import.meta.dirname, '../..');
const PLANS = path.join(ROOT, 'fixtures/plans');
const load = (f) => JSON.parse(fs.readFileSync(path.join(PLANS, f), 'utf8'));

// Dòng event CMX3600: "001  3        B     C        SRC_IN SRC_OUT REC_IN REC_OUT"
const edlRecords = (text) => text.split('\n').filter((l) => /^\d{3}\s/.test(l)).map((l) => l.trim().split(/\s+/).slice(-2));

describe('buildPlan timelines', () => {
  for (const file of fs.readdirSync(PLANS).filter((f) => f.endsWith('.json'))) {
    it(file, () => {
      const plan = load(file);
      const { files, timelines } = buildPlan(plan, { baseDir: ROOT, formats: ['edl', 'srt'] });
      const FPS = plan.fps[0] / plan.fps[1];
      const NB = roundHalfEven(FPS);
      for (const [name, tl] of Object.entries(timelines)) {
        const srt = files.find((f) => f.rel === `${name}/${name}.srt`).data;
        const fromModel = tl.cues.map((c, k) => `${k + 1}\n${fmtSrt(c.s)} --> ${fmtSrt(c.e)}\n${c.t}\n\n`).join('');
        expect(fromModel).toBe(srt);
        const edl = files.find((f) => f.rel === `${name}/${name}.edl`).data;
        const recs = tl.segments.map((s) => [tc(roundHalfEven(s.recIn * FPS), NB), tc(roundHalfEven(s.recOut * FPS), NB)]);
        expect(recs).toEqual(edlRecords(edl));
        expect(tl.len).toBeCloseTo(tl.segments.at(-1).recOut, 6);
      }
    });
  }

  it('marks hook segments, AI lead-in and CLIPPED cues', () => {
    const plan = load('gd_batch03.json');
    const { timelines, summary } = buildPlan(plan, { baseDir: ROOT, formats: ['srt'] });
    for (const o of plan.outputs) {
      const tl = timelines[o.name];
      const hooks = tl.segments.filter((s) => s.part === 'hook');
      if (o.type === 'C') {
        expect(hooks).toHaveLength(0);
        expect(tl.leadIn).toBe(Number(o.hook.ai_len));
        expect(tl.segments[0].recIn).toBeCloseTo(tl.leadIn, 1);
      } else expect(hooks.length).toBeGreaterThan(0);
      const clippedWarn = summary.find((s) => s.name === o.name).warnings.filter((w) => w.startsWith('CLIPPED')).length;
      expect(new Set(tl.cues.filter((c) => c.clipped).map((c) => `${c.clip}@${c.at}`)).size).toBe(clippedWarn);
    }
  });

  // F09: pieces = đoạn chưa gộp của plan, trỏ đúng chỗ trong plan, nối liền và phủ đúng đoạn đã gộp
  it('pieces point back into the plan and tile the merged segments', () => {
    for (const file of fs.readdirSync(PLANS).filter((f) => f.endsWith('.json'))) {
      const plan = load(file);
      const { timelines } = buildPlan(plan, { baseDir: ROOT, formats: [] });
      for (const tl of Object.values(timelines)) {
        tl.pieces.forEach((p, i) => {
          const seg = p.path.reduce((o, k) => o[k], plan);
          expect(seg).toEqual([p.clip, p.a, p.b]);
          if (i) expect(p.recIn).toBeCloseTo(tl.pieces[i - 1].recOut, 6);
        });
        expect(tl.pieces[0].recIn).toBeCloseTo(tl.leadIn, 1);
        expect(tl.pieces.at(-1).recOut).toBeCloseTo(tl.len, 1);
        for (const s of tl.segments) expect(tl.pieces.some((p) => Math.abs(p.recIn - s.recIn) < 1e-6)).toBe(true);
      }
    }
  });
});
