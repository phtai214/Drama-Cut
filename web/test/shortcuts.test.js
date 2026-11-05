// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { comboOf, defineShortcut, startShortcuts } from '../src/lib/shortcuts.js';

const press = (target, init) => target.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init }));

describe('shortcuts', () => {
  it('khớp theo phím vật lý, không theo ký tự bộ gõ trả về', () => {
    // Telex: phím [ cho ra "ư", phím ] cho ra "ơ"
    expect(comboOf({ code: 'BracketLeft', key: 'ư' })).toBe('[');
    expect(comboOf({ code: 'BracketRight', key: 'ơ' })).toBe(']');
    // Bộ gõ đang soạn chữ (Hàn, Telex) báo key = "Process"
    expect(comboOf({ code: 'BracketLeft', key: 'Process' })).toBe('[');
    expect(comboOf({ code: 'Digit2', key: '2', metaKey: true })).toBe('mod+2');
    expect(comboOf({ code: 'KeyK', key: 'ㅏ', ctrlKey: true })).toBe('mod+k');
  });

  it('bấm một lần là chạy, bỏ qua khi đang gõ trong ô nhập', () => {
    const target = document.createElement('div');
    const input = document.createElement('input');
    target.append(input);
    document.body.append(target);
    const handler = vi.fn();
    defineShortcut({ combo: '[', run: handler });
    startShortcuts(target);

    press(target, { code: 'BracketLeft', key: 'ư' });
    expect(handler).toHaveBeenCalledTimes(1);
    press(input, { code: 'BracketLeft', key: '[' });
    expect(handler).toHaveBeenCalledTimes(1);
  });
});

describe('sổ phím tắt', async () => {
  const { listShortcuts, comboKeys } = await import('../src/lib/shortcuts.js');

  it('`?` là shift+/ và hiện đúng ký hiệu', () => {
    expect(comboOf({ code: 'Slash', shiftKey: true })).toBe('shift+/');
    expect(comboKeys('shift+/')).toEqual(['?']);
    expect(comboKeys('mod+shift+z')).toEqual(['⌘', '⇧', 'Z']);
  });

  it('anywhere chạy cả khi đang gõ; when() false thì bỏ qua; mục chỉ liệt kê hiện trong bảng', () => {
    const target = document.createElement('div');
    const input = document.createElement('input');
    target.append(input);
    document.body.append(target);
    startShortcuts(target);
    const palette = vi.fn();
    let allowed = true;
    const off = defineShortcut({ id: 'p', combo: 'mod+k', group: 'general', labelKey: 'x', anywhere: true, when: () => allowed, run: palette });
    defineShortcut({ id: 'studio-x', combo: 'studio:x', keys: ['B'], group: 'studio', labelKey: 'y' });
    press(input, { code: 'KeyK', metaKey: true });
    expect(palette).toHaveBeenCalledTimes(1);
    allowed = false;
    press(input, { code: 'KeyK', metaKey: true });
    expect(palette).toHaveBeenCalledTimes(1);
    expect(listShortcuts().map((d) => d.id)).toEqual(expect.arrayContaining(['p', 'studio-x']));
    off();
    expect(listShortcuts().map((d) => d.id)).not.toContain('p');
  });
});
