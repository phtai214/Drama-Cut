// F15: số tập đã phân tích của Thư viện (trước đây luôn 0 vì đếm cờ understood chưa bước nào ghi)
import { describe, it, expect } from 'vitest';
import { summarize } from '../src/services/series-service.js';

const ep = (status) => ({ dur: 60, warn: [], status: { probe: true, scenes: false, edges: false, sheets: false, transcript: null, understood: false, ...status } });

describe('summarize', () => {
  it('đã phân tích = đã đo + có thoại', () => {
    const series = { id: 's', title: 'T', episodes: [ep({ scenes: true, edges: true, sheets: true, transcript: 'srt' }), ep({ transcript: 'srt' }), ep({ scenes: true, edges: true }), ep({ understood: true })] };
    expect(summarize({ videoDir: '/v', missing: false, series })).toMatchObject({ episodes: 4, analyzed: 2, cached: 2 });
  });
});
