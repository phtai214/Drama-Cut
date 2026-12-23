import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';

const { quotaState, quotaWarning } = createRequire(import.meta.url)('../hook-ai/quota.js');
const now = 1_000_000,
  later = now + 3_600_000;
const row = (left, resets = later) => ({ left, resets });
const check = (m, opts = {}) => {
  const q = quotaState(m, { now, ...opts });
  return { ...q, text: quotaWarning(q, opts.credit) };
};

describe('Hook AI · quota wording', () => {
  it('says the limit is used up at 0%, never "running low"', () => {
    const q = check({ rows: [row(0), row(19)] });
    expect(q).toMatchObject({ out: true, until: later, text: 'Đã hết hạn mức' });
  });
  it('only warns while some quota is left', () => {
    expect(check({ rows: [row(9), row(60)] })).toMatchObject({ out: false, low: true, text: 'Hạn mức sắp hết' });
    expect(check({ rows: [row(80), row(60)] }).text).toBe('');
  });
  it('opens again once the reset time has passed', () => {
    expect(check({ rows: [row(0, now - 1), row(60)] })).toMatchObject({ out: false, text: '' });
  });
  it('waits for the latest reset when both windows are empty', () => {
    expect(check({ rows: [row(0), row(0, later + 5)] }).until).toBe(later + 5);
  });
  it('keeps working on paid credit after the plan limit', () => {
    expect(check({ rows: [row(0)], credits: 12 })).toMatchObject({ out: false, paid: true });
  });
  it('separates empty, low and healthy Higgsfield credit', () => {
    const text = (credits) => check({ credits }, { credit: true }).text;
    expect([text(0), text(150), text(5000)]).toEqual(['Đã hết credit', 'Sắp hết credit', '']);
  });
  it('does not guess when there is no reading', () => {
    expect(check(null)).toMatchObject({ out: false, low: false, text: '' });
  });
});
