import { describe, expect, it } from 'vitest';
import { fixed, fmtSrt, hms, pyFloat, roundHalfEven, srtTime, tc, toFrames } from '../src/services/builder/timecode.js';

describe('Python rounding', () => {
  it('round() goes to even on exact halves', () => {
    expect([0.5, 1.5, 2.5, 3.5, 2.4, 2.6].map(roundHalfEven)).toEqual([0, 2, 2, 4, 2, 3]);
  });

  it('fixed() matches f"{x:.Nf}"', () => {
    expect(fixed(0.125, 2)).toBe('0.12'); // toFixed → 0.13
    expect(fixed(0.375, 2)).toBe('0.38');
    expect(fixed(6.5, 0)).toBe('6'); // toFixed → 7
    expect(fixed(7.5, 0)).toBe('8');
    expect(fixed(1.005, 2)).toBe('1.00'); // 1.005 thật ra nhỏ hơn 1.005, không phải hòa
    expect(fixed(12.3456, 2)).toBe('12.35');
  });
});

describe('timecode', () => {
  it('frames use the clip fps, TC uses the nominal sequence fps', () => {
    expect(toFrames(25.74, 24000 / 1001)).toBe(617);
    expect(tc(617, 24)).toBe('00:00:25:17');
    expect(tc(24 * 3661 + 5, 24)).toBe('01:01:01:05');
  });

  it('hms pads seconds like :05.2f', () => {
    expect(hms(416.25)).toBe('6:56.25');
    expect(hms(65.5)).toBe('1:05.50');
  });

  it('SRT time round-trips', () => {
    expect(srtTime(' 00:01:02,345 ')).toBe(62.345);
    expect(srtTime('00:00:01.5')).toBe(1.005);
    expect(fmtSrt(62.345)).toBe('00:01:02,345');
    expect(fmtSrt(-1)).toBe('00:00:00,000');
  });

  it('pyFloat prints like repr(float)', () => {
    expect(pyFloat(13)).toBe('13.0');
    expect(pyFloat(12.9)).toBe('12.9');
  });
});
