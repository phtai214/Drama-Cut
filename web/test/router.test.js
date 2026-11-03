import { describe, it, expect } from 'vitest';
import { parseHash, toHash, SCREENS } from '../src/router.js';

describe('router', () => {
  it('hash rỗng về Thư viện', () => {
    expect(parseHash('')).toEqual({ name: 'library', params: {} });
    expect(parseHash('#/')).toEqual({ name: 'library', params: {} });
  });

  it('nhận đủ 7 màn hình', () => {
    for (const name of SCREENS) expect(parseHash(`#/${name}`).name).toBe(name);
  });

  it('studio có hoặc không có id', () => {
    expect(parseHash('#/studio/GD_Batch03')).toEqual({ name: 'studio', params: { id: 'GD_Batch03' } });
    expect(parseHash('#/studio')).toEqual({ name: 'studio', params: {} });
  });

  it('wizard có id phim (F04)', () => {
    expect(parseHash('#/wizard/gd')).toEqual({ name: 'wizard', params: { id: 'gd' } });
    expect(parseHash('#/wizard/gd/x').name).toBe('not-found');
    expect(parseHash('#/queue/2026-11-03_GD_b04')).toEqual({ name: 'queue', params: { id: '2026-11-03_GD_b04' } });
    expect(toHash('queue', { id: '2026-11-03_GD_b04' })).toBe('#/queue/2026-11-03_GD_b04');
    expect(toHash('wizard', { id: 'gd-2' })).toBe('#/wizard/gd-2');
  });

  it('trang dev components và đường dẫn lạ', () => {
    expect(parseHash('#/dev/components').name).toBe('dev-components');
    expect(parseHash('#/library/extra')).toEqual({ name: 'not-found', params: { path: 'library/extra' } });
  });

  it('toHash ngược với parseHash', () => {
    expect(parseHash(toHash('studio', { id: 'GD Batch 03' }))).toEqual({ name: 'studio', params: { id: 'GD Batch 03' } });
    expect(toHash('dev-components')).toBe('#/dev/components');
  });
});
