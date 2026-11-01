// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { comboOf, onShortcut, startShortcuts } from '../src/lib/shortcuts.js';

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
    onShortcut('[', handler);
    startShortcuts(target);

    press(target, { code: 'BracketLeft', key: 'ư' });
    expect(handler).toHaveBeenCalledTimes(1);
    press(input, { code: 'BracketLeft', key: '[' });
    expect(handler).toHaveBeenCalledTimes(1);
  });
});
