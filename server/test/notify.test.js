import { describe, it, expect, vi } from 'vitest';
import { createNotifier } from '../src/services/notify.js';

const state = { status: 'done', title: 'Mistaken for a Gold Digger', batch: 'Batch03' };

describe('thông báo macOS', () => {
  it('chữ theo ngôn ngữ, thoát dấu ngoặc kép', async () => {
    const run = vi.fn((_bin, _args, _opts, cb) => cb());
    await createNotifier({ settings: { get: async () => ({ lang: 'vi' }) }, run })({ ...state, title: 'Say "Yes"' });
    const script = run.mock.calls[0][1][1];
    expect(script).toContain('Plan xong, mở Studio');
    expect(script).toContain('Say \\"Yes\\" · Batch03');
  });

  it('tắt trong Cài đặt thì không gọi osascript', async () => {
    const run = vi.fn();
    await createNotifier({ settings: { get: async () => ({ lang: 'en', notifyDone: false }) }, run })(state);
    expect(run).not.toHaveBeenCalled();
  });
});
