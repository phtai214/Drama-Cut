// F17: căn điểm cắt về đúng frame đổi shot, nhắc chớp hình / jump cut / bỏ khoảng lặng, hồi tưởng / hook mở giữa shot,
// khoảng không thoại giữa tập, digest có quiet.
import { describe, expect, it } from 'vitest';
import { snapPlan, snapEdgeToShot } from '../src/services/cuts/snap-plan.js';
import { cutChecks } from '../src/services/cuts/cut-checks.js';
import { quietGaps } from '../src/services/cuts/segments.js';
import { episodeBlock } from '../src/services/jobs/digest.js';
import { toFrames } from '../src/services/builder/timecode.js';

// Hai tập 24fps: E1 có shot ở 10.0, 20.0, 30.0; câu thoại 19.5–20.6 vắt qua điểm đổi shot 20.0
const EPISODES = {
  E1: {
    label: 'E1', file: '1.mp4', dur: 60, scenes: [10, 20, 30, 40.5],
    cues: [{ s: 19.5, e: 20.6, t: 'Over the cut' }, { s: 41, e: 42, t: 'Look at me.' }],
    edges: { headIn: 0.5, tailOut: 58 },
    beats: [{ t: 32, end: 36, kind: 'flashback', score: 7, desc: 'nhớ lại đám cưới' }],
  },
  E2: { label: 'E2', file: '2.mp4', dur: 50, scenes: [5], cues: [], edges: { headIn: 0, tailOut: 50 } },
};
const plan = (bodies, outputs = []) => ({
  show: 'GD', fps: [24, 1],
  clips: { '1.mp4': { label: 'E1', dur: 60 }, '2.mp4': { label: 'E2', dur: 50 } },
  bodies, outputs,
});
const rulesOf = (p) => cutChecks(p, EPISODES).map((e) => `${e.rule} ${e.path}`);

describe('snapPlan', () => {
  it('IN/OUT gần điểm đổi shot về đúng frame (IN = shot + 1 frame, OUT = shot − 1 frame)', () => {
    const { plan: next, moved } = snapPlan(plan({ B1: [['1.mp4', 9.9, 29.93], ['2.mp4', 5.2, 40]] }), EPISODES);
    expect(next.bodies.B1[0]).toEqual(['1.mp4', 10.042, 29.958]);
    expect(toFrames(next.bodies.B1[0][1], 24)).toBe(241);
    expect(toFrames(next.bodies.B1[0][2], 24)).toBe(719);
    expect(next.bodies.B1[1]).toEqual(['2.mp4', 5.042, 40]);
    expect(moved.map((m) => `${m.path} ${m.edge}`)).toEqual(['bodies.B1[0] in', 'bodies.B1[0] out', 'bodies.B1[1] in']);
  });

  it('không dời khi sẽ cắt vào câu thoại, ra ngoài headIn, hoặc đã đúng frame', () => {
    // OUT 20.1 gần shot 20.0 nhưng 19.958 nằm giữa câu 19.5–20.6
    expect(snapEdgeToShot(20.1, 'out', { scenes: [20], cues: EPISODES.E1.cues, cf: 24, other: 10 })).toBeNull();
    expect(snapEdgeToShot(0.2, 'in', { scenes: [0.1], cues: [], cf: 24, headIn: 0.5, other: 9 })).toBeNull();
    expect(snapEdgeToShot(10.042, 'in', { scenes: [10], cues: [], cf: 24, other: 15 })).toBeNull();
  });

  it('đoạn nối liền đoạn kề cùng tập giữ nguyên, hook cũng được căn, plan cũ không đổi', () => {
    const p = plan({ B1: [['1.mp4', 12, 20.1], ['1.mp4', 20.1, 29.9]] }, [{ name: 'GD_V1_E1-1', type: 'A', body: 'B1', hook: { segments: [['1.mp4', 40.3, 55]] } }]);
    const { plan: next, moved } = snapPlan(p, EPISODES);
    expect(next.bodies.B1).toEqual([['1.mp4', 12, 20.1], ['1.mp4', 20.1, 29.958]]);
    expect(next.outputs[0].hook.segments[0][1]).toBeCloseTo(40.542, 3);
    expect(moved.map((m) => m.path)).toEqual(['bodies.B1[1]', 'outputs[0].hook.segments[0]']);
    expect(p.bodies.B1[1][2]).toBe(29.9);
  });

  it('clip 23.976 và clip realtime 50fps: frame theo fps nguồn', () => {
    const p = plan({ B1: [['1.mp4', 9.95, 15]] });
    p.clips['1.mp4'].fps = [24000, 1001];
    const cf = 24000 / 1001;
    const a = snapPlan(p, EPISODES).plan.bodies.B1[0][1];
    expect(toFrames(a, cf)).toBe(toFrames(10, cf) + 1);
    p.clips['1.mp4'] = { ...p.clips['1.mp4'], fps: [50, 1], realtime: true };
    expect(toFrames(snapPlan(p, EPISODES).plan.bodies.B1[0][1], 50)).toBe(501);
  });

  it('tập chưa đo shot / plan không có tập: giữ nguyên', () => {
    const p = plan({ B1: [['9.mp4', 1, 5]] });
    expect(snapPlan(p, EPISODES).moved).toEqual([]);
  });
});

describe('cutChecks', () => {
  it('cut-flash: đoạn mở/đóng bằng vài frame của shot khác', () => {
    expect(rulesOf(plan({ B1: [['1.mp4', 9.9, 19.95]] }))).toContain('cut-flash bodies.B1[0]');
    expect(rulesOf(plan({ B1: [['1.mp4', 10.5, 30.1]] }))).toContain('cut-flash bodies.B1[0]');
    expect(rulesOf(plan({ B1: [['1.mp4', 10.042, 19.958]] }))).not.toContain('cut-flash bodies.B1[0]');
  });

  it('cut-mid-shot: bỏ khúc giữa cùng một shot là jump cut; bỏ qua điểm đổi shot thì đạt', () => {
    expect(rulesOf(plan({ B1: [['1.mp4', 10.042, 12], ['1.mp4', 14, 19.958]] }))).toContain('cut-mid-shot bodies.B1[1]');
    expect(rulesOf(plan({ B1: [['1.mp4', 10.042, 15], ['1.mp4', 20.042, 29.958]] }))).not.toContain('cut-mid-shot bodies.B1[1]');
  });

  it('body-drop-quiet: bỏ khoảng lặng dài hoặc hồi tưởng giữa tập', () => {
    const quiet = cutChecks(plan({ B1: [['1.mp4', 20.042, 23.9], ['1.mp4', 30.042, 31]] }), EPISODES).find((e) => e.rule === 'body-drop-quiet');
    expect(quiet).toMatchObject({ level: 'warning', path: 'bodies.B1[1]', params: { why: 'quiet' } });
    const fb = cutChecks(plan({ B1: [['1.mp4', 30.042, 31], ['1.mp4', 37, 40.458]] }), EPISODES).find((e) => e.rule === 'body-drop-quiet');
    expect(fb).toMatchObject({ params: { why: 'flashback' } });
    expect(fb.message).toMatch(/hồi tưởng/);
  });

  it('hook-in-shot: hook mở giữa shot đã chạy lâu thì nhắc; đầu shot hoặc ngay trước câu thoại thì đạt', () => {
    const hook = (a) => plan({}, [{ name: 'GD_Hook', type: 'A', segments: [['1.mp4', a, a + 18]] }]);
    expect(rulesOf(hook(33))).toContain('hook-in-shot outputs[0].segments[0]');
    expect(rulesOf(hook(30.042))).not.toContain('hook-in-shot outputs[0].segments[0]');
    expect(rulesOf(hook(40.8))).not.toContain('hook-in-shot outputs[0].segments[0]');
  });

  it('mọi mục chỉ là nhắc', () => {
    const all = cutChecks(plan({ B1: [['1.mp4', 9.9, 12], ['1.mp4', 14, 30.1]] }), EPISODES);
    expect(all.length).toBeGreaterThan(0);
    expect(all.every((e) => e.level === 'warning')).toBe(true);
  });
});

describe('khoảng không thoại (quiet)', () => {
  it('khoảng giữa hai câu ≥ 2s, kẹp trong headIn–tailOut, câu chồng nhau không tạo khoảng giả', () => {
    const ep = { dur: 60, edges: { headIn: 0, tailOut: 50 }, cues: [{ s: 1, e: 3 }, { s: 2, e: 6 }, { s: 7, e: 8 }, { s: 11, e: 12 }, { s: 55, e: 56 }] };
    expect(quietGaps(ep)).toEqual([[8, 11], [12, 50]]);
    expect(quietGaps({ cues: [] })).toEqual([]);
  });

  it('digest in dòng quiet', () => {
    expect(episodeBlock({ ...EPISODES.E1, fps: [24, 1] })).toContain('quiet: 20.6–41.0');
  });
});
