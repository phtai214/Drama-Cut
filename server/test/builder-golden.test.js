// Golden: builder JS phải cho ra đúng từng byte như engine-reference/build_cuts.py trên mọi plan mẫu.
// XML so sau khi bỏ <uuid> (Python sinh ngẫu nhiên mỗi lần).
// Sinh lại đáp án: npm run golden:update (cần python3).
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { BuildError, buildPlan, writeBuild } from '../src/services/builder/index.js';
import { tempDir } from './helpers.js';

const ROOT = path.resolve(import.meta.dirname, '../..');
const PLANS = path.join(ROOT, 'fixtures/plans');

function listFiles(dir, base = dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? listFiles(p, base) : [path.relative(base, p)];
  });
}

const noUuid = (rel, buf) => (rel.endsWith('.xml') ? Buffer.from(buf.toString('utf8').replace(/<uuid>[^<]*<\/uuid>/g, '<uuid></uuid>')) : buf);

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
        const actual = noUuid(f.rel, Buffer.from(f.data, 'utf8'));
        const expected = noUuid(f.rel, fs.readFileSync(path.join(expectedDir, f.rel)));
        if (!actual.equals(expected)) expect.fail(`${f.rel} differs at ${firstDiff(actual, expected)}`);
      }
    });
  }
});

describe('buildPlan errors and writing', () => {
  const plan = () => JSON.parse(fs.readFileSync(path.join(PLANS, 'abc_b1_b2_single.json'), 'utf8'));

  it('throws before writing anything when OUT is past the clip duration', () => {
    const p = plan();
    p.bodies.B2[0][2] = 200;
    expect(() => buildPlan(p, { baseDir: ROOT })).toThrow(BuildError);
    expect(() => buildPlan(p, { baseDir: ROOT })).toThrow('GD_B2: 6.mp4 out 200.0 > dur 108.04');
  });

  it('writeBuild writes every file byte for byte', async () => {
    const dir = await tempDir();
    const { files } = buildPlan(plan(), { baseDir: ROOT });
    await writeBuild(dir, files);
    expect(listFiles(dir).sort()).toEqual(files.map((f) => f.rel).sort());
    const csv = files.find((f) => f.rel.endsWith('.csv'));
    expect(fs.readFileSync(path.join(dir, csv.rel)).equals(Buffer.from(csv.data, 'utf8'))).toBe(true);
  });
});
