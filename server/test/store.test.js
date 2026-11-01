import { describe, it, expect } from 'vitest';
import fs from 'node:fs/promises';
import path from 'node:path';
import { readJson, writeJsonAtomic, createQueue } from '../src/store.js';
import { tempDir } from './helpers.js';

describe('store', () => {
  it('ghi rồi đọc lại, không để lại file .tmp, tự tạo thư mục', async () => {
    const dir = await tempDir();
    const file = path.join(dir, 'a', 'b.json');
    await writeJsonAtomic(file, { x: 1 });
    expect(await readJson(file)).toEqual({ data: { x: 1 }, exists: true });
    expect(await fs.readdir(path.dirname(file))).toEqual(['b.json']);
  });

  it('phân biệt file thiếu và file hỏng', async () => {
    const dir = await tempDir();
    expect(await readJson(path.join(dir, 'none.json'))).toEqual({ data: null, exists: false });
    await fs.writeFile(path.join(dir, 'bad.json'), '{oops');
    expect(await readJson(path.join(dir, 'bad.json'))).toMatchObject({ exists: true, corrupt: true });
  });

  it('hàng đợi chạy tuần tự và không kẹt khi một việc lỗi', async () => {
    const enqueue = createQueue();
    const order = [];
    const slow = enqueue(async () => { await new Promise((r) => setTimeout(r, 20)); order.push(1); });
    const fail = enqueue(async () => { order.push(2); throw new Error('x'); });
    const last = enqueue(async () => order.push(3));
    await slow;
    await expect(fail).rejects.toThrow('x');
    await last;
    expect(order).toEqual([1, 2, 3]);
  });
});
