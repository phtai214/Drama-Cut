// Studio F09: phiên lưu plan khi server từ chối giữa chừng, gom nhiều thao tác, flush chờ lưu xong (theo review).
import { describe, expect, it } from 'vitest';
import { createEditSession } from '../src/screens/studio/edit-session.js';

const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
// api giả: mỗi PUT treo tới khi test trả lời
function fakeApi() {
  const calls = [];
  const api = (url, { body }) => new Promise((resolve, reject) => calls.push({ url, body, resolve, reject }));
  return { api, calls };
}
const model = (b) => ({ job: { jobId: 'j' }, rev: 'r0', edit: { bodies: { B1: b }, outputs: [], sub: {} } });
const reply = (body) => ({ rev: `r-${body.bodies.B1.length}`, edit: body });
const reject = (code) => Object.assign(new Error(code), { code });

describe('edit session', () => {
  it('server từ chối khi đã có thao tác sau: về bản server nhận gần nhất, không gửi lại bản hỏng', async () => {
    const { api, calls } = fakeApi();
    const models = [];
    const statuses = [];
    const s = createEditSession({ api, jobId: 'j', model: model(['a']), onModel: (m) => models.push(m), onStatus: (st) => statuses.push(st) });
    expect(s.apply({ bodies: { B1: ['a', 'X'] }, outputs: [], sub: {} })).toBe(true);
    await tick(320);
    expect(calls).toHaveLength(1);
    // Đang chờ lưu: thao tác theo vị trí đoạn bị từ chối
    expect(s.apply({ bodies: { B1: ['a', 'X', 'Y'] }, outputs: [], sub: {} })).toBe(false);
    calls[0].reject(reject('VALIDATION'));
    await tick(10);
    expect(s.edit.bodies.B1).toEqual(['a']);
    expect(s.status).toBe('invalid');
    expect(s.canUndo()).toBe(false);
    await tick(350);
    expect(calls).toHaveLength(1);
  });

  it('gom hai thao tác thành một PUT; bị từ chối thì cả hai lùi, không còn phần chờ gửi treo', async () => {
    const { api, calls } = fakeApi();
    const s = createEditSession({ api, jobId: 'j', model: model(['a']), onModel: () => {}, onStatus: () => {} });
    s.apply({ bodies: { B1: ['a', 'T'] }, outputs: [], sub: {} });
    s.undo();
    s.redo();
    await tick(320);
    expect(calls).toHaveLength(1);
    calls[0].reject(reject('VALIDATION'));
    await tick(10);
    expect(s.hasPending()).toBe(false);
    expect(s.edit.bodies.B1).toEqual(['a']);
  });

  it('flush chờ PUT đang chạy + phần còn chờ; undo trong lúc chờ vẫn được gửi', async () => {
    const { api, calls } = fakeApi();
    const models = [];
    const s = createEditSession({ api, jobId: 'j', model: model(['a']), onModel: (m) => models.push(m), onStatus: () => {} });
    s.apply({ bodies: { B1: ['a', 'b'] }, outputs: [], sub: {} });
    await tick(320);
    s.undo();
    let done = false;
    const f = s.flush().then((st) => { done = st; });
    await tick(10);
    expect(done).toBe(false);
    calls[0].resolve(reply(calls[0].body));
    await tick(10);
    expect(calls).toHaveLength(2);
    expect(calls[1].body.rev).toBe('r-2');
    expect(done).toBe(false);
    calls[1].resolve(reply(calls[1].body));
    await f;
    expect(done).toBe('saved');
    expect(models).toHaveLength(1);
    expect(models[0].edit.bodies.B1).toEqual(['a']);
  });

  it('mất kết nối: giữ phần chưa lưu, flush trả offline ngay', async () => {
    const { api, calls } = fakeApi();
    const s = createEditSession({ api, jobId: 'j', model: model(['a']), onModel: () => {}, onStatus: () => {} });
    s.apply({ bodies: { B1: ['a', 'b'] }, outputs: [], sub: {} });
    await tick(320);
    calls[0].reject(reject('OFFLINE'));
    await tick(10);
    expect(await s.flush()).toBe('offline');
    expect(s.edit.bodies.B1).toEqual(['a', 'b']);
    expect(s.hasPending()).toBe(true);
  });
});
