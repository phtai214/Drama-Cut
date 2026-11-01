import { describe, it, expect } from 'vitest';
import { connectEvents } from '../src/lib/sse.js';

// EventSource giả: test tự gọi open/error/emit
class FakeES {
  static all = [];
  constructor(url) {
    this.url = url;
    this.readyState = 0;
    this.listeners = {};
    FakeES.all.push(this);
  }
  addEventListener(type, fn) { (this.listeners[type] ||= []).push(fn); }
  emit(type, data) { (this.listeners[type] || []).forEach((fn) => fn({ data: JSON.stringify(data) })); }
  close() { this.readyState = 2; }
}

describe('sse', () => {
  it('nhận sự kiện theo type, báo open', () => {
    FakeES.all = [];
    const ev = connectEvents({ EventSourceImpl: FakeES, schedule: () => {} });
    const got = [];
    ev.on('settings', (d) => got.push(d.theme));
    ev.on('open', () => got.push('open'));
    const es = FakeES.all[0];
    es.onopen();
    es.emit('settings', { theme: 'dark' });
    expect(got).toEqual(['open', 'dark']);
  });

  it('server tắt (CLOSED) → mở lại với độ trễ tăng dần, tối đa 30s, reset khi nối được', () => {
    FakeES.all = [];
    const delays = [];
    let pending = null;
    const ev = connectEvents({ EventSourceImpl: FakeES, schedule: (fn, ms) => { delays.push(ms); pending = fn; } });
    const handler = [];
    ev.on('settings', (d) => handler.push(d));
    for (let i = 0; i < 7; i++) {
      const es = FakeES.all.at(-1);
      es.readyState = 2;
      es.onerror();
      pending();
    }
    expect(delays).toEqual([1000, 2000, 4000, 8000, 16000, 30000, 30000]);
    // Kết nối mới vẫn có listener cũ
    FakeES.all.at(-1).emit('settings', { a: 1 });
    expect(handler).toEqual([{ a: 1 }]);
    FakeES.all.at(-1).onopen();
    FakeES.all.at(-1).readyState = 2;
    FakeES.all.at(-1).onerror();
    expect(delays.at(-1)).toBe(1000);
  });

  it('lỗi tạm (EventSource tự nối lại) thì không mở thêm kết nối', () => {
    FakeES.all = [];
    let scheduled = 0;
    connectEvents({ EventSourceImpl: FakeES, schedule: () => scheduled++ });
    FakeES.all[0].readyState = 0;
    FakeES.all[0].onerror();
    expect(scheduled).toBe(0);
  });
});
