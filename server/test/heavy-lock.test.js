import { describe, it, expect } from 'vitest';
import { createHeavyLock } from '../src/heavy-lock.js';

const defer = () => {
  let resolve;
  const promise = new Promise((r) => { resolve = r; });
  return { promise, resolve };
};

describe('khe việc nặng', () => {
  it('lần lượt theo thứ tự đến, không chạy chồng', async () => {
    const lock = createHeavyLock();
    const order = [];
    const gate = defer();
    const a = lock.run(async () => { order.push('a+'); await gate.promise; order.push('a-'); });
    const b = lock.run(async () => { order.push('b'); });
    await Promise.resolve();
    expect(order).toEqual(['a+']);
    expect(lock.busy).toBe(true);
    gate.resolve();
    await Promise.all([a, b]);
    expect(order).toEqual(['a+', 'a-', 'b']);
    expect(lock.busy).toBe(false);
  });

  it('hủy lúc đang chờ thì rời hàng, việc sau vẫn chạy', async () => {
    const lock = createHeavyLock();
    const gate = defer();
    const a = lock.run(() => gate.promise);
    const ctrl = new AbortController();
    const b = lock.run(async () => 'b', { signal: ctrl.signal });
    const c = lock.run(async () => 'c');
    ctrl.abort();
    await expect(b).rejects.toBeDefined();
    gate.resolve();
    await a;
    expect(await c).toBe('c');
  });

  it('việc lỗi vẫn nhả khe', async () => {
    const lock = createHeavyLock();
    await expect(lock.run(async () => { throw new Error('ffmpeg'); })).rejects.toThrow('ffmpeg');
    expect(await lock.run(async () => 1)).toBe(1);
  });
});
