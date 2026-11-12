// Studio F09: tập chèn được (khoảng body, tập chỉ đi tới), beats làm hook, hook 15–20s bám shot không cắt câu.
import { describe, expect, it } from 'vitest';
import { hookChoices, hookFromBeat, insertChoices, insertTarget } from '../src/screens/studio/insert-model.js';

const model = {
  plan: { fps: [24, 1], clips: { 'EP1.mp4': { label: 'E1' }, 'EP3.mp4': { label: 'E3' }, 'EP8.mp4': { label: 'E8' } } },
  episodes: {
    E1: { label: 'E1', file: 'EP1.mp4', dur: 130, beats: [{ t: 1, end: 46, kind: 'payoff', score: 8, desc: 'Nhà cây' }] },
    E2: { label: 'E2', file: 'EP2.mp4', dur: 110, edges: { headIn: 0.6 }, beats: [{ t: 97, end: 110, kind: 'cliff', score: 9, desc: 'x' }] },
    E3: { label: 'E3', file: 'EP3.mp4', dur: 90, beats: [] },
    E8: { label: 'E8', file: 'EP8.mp4', dur: 120, scenes: [41.4, 71.0], cues: [{ s: 70.2, e: 73.0, t: 'The red wolves' }], beats: [{ t: 41.0, end: 72.0, kind: 'hook', score: 9, desc: 'Jared hóa sói bạc VFX' }] },
    E24: { label: 'E24', file: 'EP24.mp4', dur: 80, beats: [{ t: 10, end: 30, kind: 'payoff', score: 7, desc: 'Vả mặt' }] },
  },
};
const edit = () => ({
  bodies: { B1: [['EP1.mp4', 1.43, 58.65], ['EP3.mp4', 31.47, 76.9]] },
  outputs: [{ name: 'JEM_V1_E1-3', type: 'A', body: 'B1', hook: { segments: [['EP8.mp4', 41.76, 72.1]] } }, { name: 'JEM_V2_E1-3', type: 'B', body: 'B1', hook: { segments: [] } }],
  request: { bodyRange: ['E1', 'E8'], hookRange: ['E20', 'E25'] },
});
const tl = { name: 'JEM_B1', kind: 'body', body: 'B1' };

describe('insert', () => {
  it('chèn sau đoạn body đang chọn; chưa chọn thì cuối body', () => {
    expect(insertTarget(edit(), tl, ['bodies', 'B1', 0]).index).toBe(0);
    expect(insertTarget(edit(), tl, null).index).toBe(1);
    expect(insertTarget(edit(), { name: 'JEM_V1_E1-3', kind: 'output' }, ['outputs', 0, 'hook', 'segments', 0]).index).toBe(1);
  });
  it('tập giữa đoạn trước và sau mới được chèn; cùng tập thì bắt đầu sau OUT đoạn trước', () => {
    const c = insertChoices(model, edit(), tl, ['bodies', 'B1', 0]);
    expect(c.map((x) => [x.label, x.allowed])).toEqual([['E1', true], ['E2', true], ['E3', true], ['E8', false]]);
    expect(c[0].start).toBe(58.65);
    expect(c[1].start).toBe(0.6);
  });
});

describe('hook', () => {
  it('A lấy beats payoff/hook trong khoảng body, B trong khoảng trả phí; điểm cao trước; đánh dấu hook đang dùng', () => {
    const a = hookChoices(model, edit(), { name: 'JEM_V1_E1-3' });
    expect(a.map((x) => [x.label, x.current])).toEqual([['E8', true], ['E1', false]]);
    expect(hookChoices(model, edit(), { name: 'JEM_V2_E1-3' }).map((x) => x.label)).toEqual(['E24']);
  });
  it('hook từ beat: bám shot, không cắt câu, không quá 30s', () => {
    const { seg, desc } = hookFromBeat(model, model.episodes.E8.beats.map((b) => ({ ...b, label: 'E8' }))[0]);
    expect(seg[0]).toBe('EP8.mp4');
    expect(seg[1]).toBeCloseTo(41.45, 1);
    expect(seg[2] - seg[1]).toBeLessThanOrEqual(30.01);
    expect(seg[2]).toBeLessThanOrEqual(70.25); // mép frame gần đầu câu (lẹm < 0.05s không tính cắt câu)
    expect(desc).toBe('Hook E8: Jared hóa sói bạc VFX');
  });
});
