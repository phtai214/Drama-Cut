// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';

vi.mock('../src/lib/motion.js', () => ({ enter: () => {}, exit: () => Promise.resolve() }));
const { toast } = await import('../src/components/ui/toast.js');

describe('toast', () => {
  it('cùng câu thì gộp (×2), không xếp chồng', () => {
    const a = toast({ message: 'Đã lưu', tone: 'ok' });
    const b = toast({ message: 'Đã lưu', tone: 'ok' });
    expect(b).toBe(a);
    expect(document.querySelectorAll('.toast')).toHaveLength(1);
    expect(a.el.querySelector('.toast__count').textContent).toBe('×2');
    a.dismiss();
  });

  it('tối đa 3 cái, cũ nhất tự đóng', async () => {
    const list = ['1', '2', '3', '4'].map((m) => toast({ message: m }));
    await Promise.resolve();
    await Promise.resolve();
    expect([...document.querySelectorAll('.toast__msg')].map((n) => n.textContent)).toEqual(['2', '3', '4']);
    list.forEach((x) => x.dismiss());
  });

  it('lỗi có nút hành động thì không tự đóng', () => {
    vi.useFakeTimers();
    const x = toast({ message: 'Hỏng', tone: 'err', action: { labelKey: 'queue.openQueue', onClick: () => {} } });
    vi.advanceTimersByTime(60_000);
    expect(x.el.isConnected).toBe(true);
    vi.useRealTimers();
    x.dismiss();
  });
});
