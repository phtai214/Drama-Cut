import { describe, it, expect, vi, afterEach } from 'vitest';
import { EventEmitter } from 'node:events';
import { createSseHub } from '../src/sse-hub.js';

// res giả đủ cho hub: writeHead, write; req phát 'close'
function fakeClient() {
  const req = new EventEmitter();
  const res = { chunks: [], headers: null, writeHead(_s, h) { this.headers = h; }, write(c) { this.chunks.push(c); } };
  return { req, res };
}

afterEach(() => vi.useRealTimers());

describe('sse-hub', () => {
  it('header SSE và broadcast đúng định dạng', () => {
    const hub = createSseHub();
    const { req, res } = fakeClient();
    hub.handler(req, res);
    expect(res.headers['Content-Type']).toMatch(/text\/event-stream/);
    hub.broadcast('settings', { theme: 'dark' });
    expect(res.chunks.at(-1)).toBe('event: settings\ndata: {"theme":"dark"}\n\n');
    req.emit('close');
    expect(hub.size()).toBe(0);
  });

  it('heartbeat mỗi 15s, dừng khi không còn client', () => {
    vi.useFakeTimers();
    const hub = createSseHub();
    const { req, res } = fakeClient();
    hub.handler(req, res);
    vi.advanceTimersByTime(15_000);
    expect(res.chunks.filter((c) => c.startsWith(': ping'))).toHaveLength(1);
    req.emit('close');
    vi.advanceTimersByTime(60_000);
    expect(res.chunks.filter((c) => c.startsWith(': ping'))).toHaveLength(1);
  });

  it('client ghi lỗi bị loại, không làm hỏng client khác', () => {
    const hub = createSseHub();
    const bad = fakeClient();
    const good = fakeClient();
    hub.handler(bad.req, bad.res);
    hub.handler(good.req, good.res);
    bad.res.write = () => { throw new Error('closed'); };
    hub.broadcast('x');
    expect(hub.size()).toBe(1);
    expect(good.res.chunks.at(-1)).toContain('event: x');
  });
});
