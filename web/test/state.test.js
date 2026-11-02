import { describe, it, expect, vi } from 'vitest';
import { createStore } from '../src/state/store.js';
import { createPrefs, sanitizePrefs, DEFAULT_PREFS } from '../src/state/prefs.js';
import { resolveTheme, resolveDisplay, blurForTransparency } from '../src/lib/theme.js';

const memoryStorage = (initial = {}) => {
  const data = { ...initial };
  return { getItem: (k) => data[k] ?? null, setItem: (k, v) => { data[k] = v; }, data };
};

describe('store', () => {
  it('set gộp nông và báo state mới + cũ', () => {
    const store = createStore({ a: 1, b: 2 });
    const fn = vi.fn();
    const off = store.subscribe(fn);
    store.set({ b: 3 });
    expect(store.get()).toEqual({ a: 1, b: 3 });
    expect(fn).toHaveBeenCalledWith({ a: 1, b: 3 }, { a: 1, b: 2 });
    off();
    store.set({ a: 9 });
    expect(fn).toHaveBeenCalledTimes(1);
  });
});

describe('prefs', () => {
  it('giá trị lạ bị thay bằng mặc định', () => {
    expect(sanitizePrefs({ theme: 'neon', lang: 'ko', display: 'solid', inspectorOpen: 'yes' }))
      .toEqual({ ...DEFAULT_PREFS, lang: 'ko', display: 'solid' });
    expect(sanitizePrefs(null)).toEqual(DEFAULT_PREFS);
  });

  it('định dạng xuất: mặc định XML + SRT, bỏ giá trị lạ hoặc thiếu timeline', () => {
    expect(DEFAULT_PREFS.exportFormats).toEqual(['xml', 'srt']);
    expect(sanitizePrefs({ exportFormats: ['edl', 'srt'], outputRoot: '/Users/t/out' })).toMatchObject({ exportFormats: ['edl', 'srt'], outputRoot: '/Users/t/out' });
    for (const bad of [['srt'], ['mov'], 'xml']) expect(sanitizePrefs({ exportFormats: bad }).exportFormats).toEqual(['xml', 'srt']);
  });

  it('đọc từ storage, ghi lại khi đổi', () => {
    const storage = memoryStorage({ 'dramacut.prefs': JSON.stringify({ theme: 'dark' }) });
    const prefs = createPrefs(storage);
    expect(prefs.get().theme).toBe('dark');
    prefs.set({ lang: 'en' });
    expect(JSON.parse(storage.data['dramacut.prefs']).lang).toBe('en');
  });

  it('JSON hỏng hoặc storage ném lỗi không làm vỡ app', () => {
    expect(createPrefs(memoryStorage({ 'dramacut.prefs': '{oops' })).get()).toEqual(DEFAULT_PREFS);
    const broken = { getItem: () => { throw new Error('denied'); }, setItem: () => { throw new Error('denied'); } };
    const prefs = createPrefs(broken);
    expect(() => prefs.set({ theme: 'light' })).not.toThrow();
  });
});

describe('theme', () => {
  it('system theo hệ thống, light/dark cố định', () => {
    expect(resolveTheme('system', true)).toBe('dark');
    expect(resolveTheme('system', false)).toBe('light');
    expect(resolveTheme('light', true)).toBe('light');
  });

  it('giảm độ trong suốt luôn ép solid', () => {
    expect(resolveDisplay('glass', true)).toBe('solid');
    expect(resolveDisplay('clean', false)).toBe('clean');
  });

  it('độ trong suốt 0–100% → blur 32–12px, mặc định 20% giữ 28px như F01', () => {
    expect(blurForTransparency(0)).toBe('32px');
    expect(blurForTransparency(20)).toBe('28px');
    expect(blurForTransparency(100)).toBe('12px');
  });
});
