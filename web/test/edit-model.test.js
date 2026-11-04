// Studio F09: sửa plan (kéo mép bám shot, không cắt câu, cắt đôi, xóa, chèn, đổi hook/body) + undo/redo 20 thao tác.
import { describe, expect, it } from 'vitest';
import { affectedOutputs, cueAcross, insertAfter, pieceSourceTime, removeAt, replaceHook, segAt, setBody, setEdge, setSingleLine, snapEdge, splitAt, toFrameSec } from '../src/screens/studio/edit-model.js';
import { createHistory } from '../src/state/undo-redo.js';

// Dữ liệu thật Gold Digger Batch03 (rút gọn): B1 E9 → E11, GD_V7 hook E8
const edit = () => ({
  bodies: { B1: [['9.mp4', 0.0, 21.37], ['9.mp4', 23.21, 59.12], ['10.mp4', 4.5, 40.0]] },
  outputs: [
    { name: 'GD_V7_E9-11', type: 'A', body: 'B1', hook: { segments: [['8.mp4', 9.09, 24.74]], desc: 'Pay Off E8' } },
    { name: 'GD_V8_E9-11', type: 'C', body: 'B1', hook: { ai_len: 10, desc: 'AI' } },
  ],
  sub: { max_chars: 32 },
});
const SCENES = [5.01, 21.42, 30.0];
const CUES = [{ s: 18.2, e: 20.9, t: 'Someone please help me' }];

describe('snapEdge', () => {
  const base = { scenes: SCENES, cues: [], cfps: 24, dur: 84.5 };
  it('OUT bám scene − 0.1, IN bám scene + 0.05 trong ±0.5s, đúng mép frame', () => {
    expect(snapEdge(21.2, { ...base, edge: 'out', other: 0 })).toMatchObject({ t: toFrameSec(21.32, 24), snap: 21.42 });
    expect(snapEdge(29.7, { ...base, edge: 'in', other: 59 })).toMatchObject({ t: toFrameSec(30.05, 24), snap: 30.0 });
    expect(snapEdge(26, { ...base, edge: 'out', other: 0 })).toMatchObject({ t: 26, snap: null });
  });
  it('không cho mép rơi giữa câu: dừng ở mép câu gần hơn; Option bỏ qua và báo đang cắt câu', () => {
    const r = snapEdge(19, { ...base, scenes: [], cues: CUES, edge: 'out', other: 0 });
    expect(r.t).toBe(toFrameSec(18.2, 24));
    expect(r.blocked).toEqual(CUES[0]);
    const alt = snapEdge(19, { ...base, scenes: [], cues: CUES, edge: 'out', other: 0, alt: true });
    expect(alt.t).toBe(19);
    expect(alt.crossing).toEqual(CUES[0]);
  });
  it('bám shot nhưng điểm bám rơi vào câu thì vẫn chặn theo câu', () => {
    const r = snapEdge(20.0, { ...base, scenes: [20.3], cues: CUES, edge: 'out', other: 0 });
    expect(r.snap).toBeNull();
    expect(r.t).toBe(toFrameSec(20.9, 24));
  });
  it('kẹp trong thời lượng và cách mép kia ≥ 1 frame', () => {
    expect(snapEdge(90, { ...base, edge: 'out', other: 0 }).t).toBe(84.5);
    expect(snapEdge(10, { ...base, scenes: [], edge: 'in', other: 10 }).t).toBe(toFrameSec(10 - 1 / 24, 24));
    expect(snapEdge(-3, { ...base, scenes: [], edge: 'in', other: 10 }).t).toBe(0);
  });
  it('cueAcross bỏ qua mép lẹm < 0.05s', () => {
    expect(cueAcross(CUES, 18.22)).toBeNull();
    expect(cueAcross(CUES, 19)).toEqual(CUES[0]);
  });
});

describe('sửa plan', () => {
  it('setEdge / splitAt / removeAt / insertAfter không sửa bản cũ', () => {
    const e = edit();
    const a = setEdge(e, ['bodies', 'B1', 0], 'out', 21.32);
    expect(a.bodies.B1[0]).toEqual(['9.mp4', 0, 21.32]);
    expect(e.bodies.B1[0][2]).toBe(21.37);
    const s = splitAt(e, ['bodies', 'B1', 1], 40, 24);
    expect(s.bodies.B1.slice(1, 3)).toEqual([['9.mp4', 23.21, 40], ['9.mp4', 40, 59.12]]);
    expect(splitAt(e, ['bodies', 'B1', 1], 23.22, 24)).toBeNull();
    const r = removeAt(e, ['bodies', 'B1', 1]);
    expect(r.bodies.B1.map((x) => x[0])).toEqual(['9.mp4', '10.mp4']);
    const i = insertAfter(e, ['bodies', 'B1', 0], ['9.mp4', 21.5, 22.9]);
    expect(i.bodies.B1[1]).toEqual(['9.mp4', 21.5, 22.9]);
    expect(insertAfter(e, null, ['11.mp4', 0, 5], 'B1').bodies.B1.at(-1)).toEqual(['11.mp4', 0, 5]);
  });
  it('hook: cắt trong hook, đổi hook, đổi body, sub 1 dòng', () => {
    const e = edit();
    expect(segAt(e, ['outputs', 0, 'hook', 'segments', 0])).toEqual(['8.mp4', 9.09, 24.74]);
    const h = replaceHook(e, 0, ['8.mp4', 100.2, 118.4], 'Payoff E8: cứu người');
    expect(h.outputs[0].hook).toEqual({ segments: [['8.mp4', 100.2, 118.4]], desc: 'Payoff E8: cứu người' });
    expect(setBody(e, 1, 'B2').outputs[1].body).toBe('B2');
    expect(setSingleLine(e, true).sub).toEqual({ max_chars: 32, single_line: true });
  });
  it('affectedOutputs: body dùng chung → mọi creative dùng nó; hook → không', () => {
    expect(affectedOutputs(edit(), ['bodies', 'B1', 0])).toEqual(['GD_V7_E9-11', 'GD_V8_E9-11']);
    expect(affectedOutputs(edit(), ['outputs', 0, 'hook', 'segments', 0])).toEqual([]);
  });
  it('pieceSourceTime: Interpret co giãn, realtime giữ nguyên', () => {
    const p = { a: 10, recIn: 2 };
    expect(pieceSourceTime(p, 4, { fps: 24, cfps: 24000 / 1001, realtime: false })).toBeCloseTo(10 + 2 * 1.001, 6);
    expect(pieceSourceTime(p, 4, { fps: 24, cfps: 50, realtime: true })).toBe(12);
  });
});

describe('undo/redo', () => {
  it('đúng qua 20 thao tác: lùi hết về bản đầu, tới hết về bản cuối', () => {
    const h = createHistory();
    const states = [edit()];
    let cur = states[0];
    for (let k = 0; k < 20; k++) {
      h.record(cur);
      const ops = [
        () => setEdge(cur, ['bodies', 'B1', 0], 'out', 21.37 - (k + 1) * 0.1),
        () => splitAt(cur, ['bodies', 'B1', cur.bodies.B1.length - 1], cur.bodies.B1.at(-1)[1] + 1, 24),
        () => removeAt(cur, ['bodies', 'B1', 1]) ?? cur,
        () => setSingleLine(cur, k % 2 === 0),
      ];
      cur = ops[k % ops.length]() ?? cur;
      states.push(cur);
    }
    for (let k = 19; k >= 0; k--) {
      cur = h.undo(cur);
      expect(cur).toEqual(states[k]);
    }
    expect(h.undo(cur)).toBeNull();
    for (let k = 1; k <= 20; k++) {
      cur = h.redo(cur);
      expect(cur).toEqual(states[k]);
    }
    expect(h.canRedo()).toBe(false);
  });
  it('thao tác mới sau undo xóa nhánh redo; giới hạn số bước', () => {
    const h = createHistory({ limit: 3 });
    for (let k = 0; k < 5; k++) h.record({ k });
    let cur = { k: 5 };
    cur = h.undo(cur);
    expect(cur).toEqual({ k: 4 });
    h.record(cur);
    expect(h.canRedo()).toBe(false);
    let n = 0;
    while (h.undo(cur)) n++;
    expect(n).toBe(3);
  });
});
