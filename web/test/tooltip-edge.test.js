// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { placeTip } from '../src/lib/tooltip-edge.js';

const at = (rect, attrs = {}) => {
  const el = document.createElement('button');
  el.dataset.tip = 'Đóng hoặc mở bảng chi tiết';
  Object.assign(el.dataset, attrs);
  el.getBoundingClientRect = () => ({ ...rect, width: rect.right - rect.left, height: rect.bottom - rect.top });
  return el;
};

describe('tooltip tự lật', () => {
  it('sát mép phải → canh phải; sát đáy → lên trên', () => {
    const el = at({ left: 1390, right: 1420, top: 860, bottom: 890 });
    placeTip(el, { width: 1440, height: 900 });
    expect(el.dataset.tipAuto).toBe('top end');
  });
  it('sát mép trái → canh trái; giữa màn → không đổi', () => {
    const left = at({ left: 4, right: 34, top: 10, bottom: 40 });
    placeTip(left, { width: 1440, height: 900 });
    expect(left.dataset.tipAuto).toBe('start');
    const mid = at({ left: 700, right: 730, top: 10, bottom: 40 });
    placeTip(mid, { width: 1440, height: 900 });
    expect(mid.dataset.tipAuto).toBeUndefined();
  });
  it('data-tip-side đặt tay giữ chiều ngang', () => {
    const el = at({ left: 1390, right: 1420, top: 10, bottom: 40 }, { tipSide: 'left' });
    placeTip(el, { width: 1440, height: 900 });
    expect(el.dataset.tipAuto).toBeUndefined();
  });
});
