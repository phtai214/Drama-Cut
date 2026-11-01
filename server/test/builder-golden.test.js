// Golden: builder JS phải cho ra đúng từng byte như engine-reference/build_cuts.py trên mọi plan mẫu.
// Sinh lại đáp án: npm run golden:update (cần python3).
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildPlan } from '../src/services/builder/index.js';

const ROOT = path.resolve(import.meta.dirname, '../..');
const PLANS = path.join(ROOT, 'fixtures/plans');

function listFiles(dir, base = dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? listFiles(p, base) : [path.relative(base, p)];
  });
}

// Báo dòng đầu tiên khác thay vì dump cả file
function firstDiff(actual, expected) {
  const a = actual.toString('utf8').split('\n');
  const e = expected.toString('utf8').split('\n');
  const i = a.findIndex((line, k) => line !== e[k]);
  const at = i < 0 ? a.length : i;
  return `line ${at + 1}:\n  got      ${JSON.stringify(a[at])}\n  expected ${JSON.stringify(e[at])}`;
}

describe('builder golden', () => {
  for (const file of fs.readdirSync(PLANS).filter((f) => f.endsWith('.json'))) {
    it(file, () => {
      const plan = JSON.parse(fs.readFileSync(path.join(PLANS, file), 'utf8'));
      const expectedDir = path.join(ROOT, plan.outdir);
      const { files } = buildPlan(plan, { baseDir: ROOT });
      expect(files.map((f) => f.rel).sort()).toEqual(listFiles(expectedDir).sort());
      for (const f of files) {
        const actual = Buffer.from(f.data, 'utf8');
        const expected = fs.readFileSync(path.join(expectedDir, f.rel));
        if (!actual.equals(expected)) expect.fail(`${f.rel} differs at ${firstDiff(actual, expected)}`);
      }
    });
  }
});
