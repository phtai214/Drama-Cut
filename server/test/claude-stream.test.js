// F07: đọc stream-json của Claude Code thành sự kiện (mẫu thật 2.1.316 + ca dựng tay).
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { parseLine, eventsOf, planMarker, isAuthError } from '../src/services/claude-stream.js';

const FIX = path.resolve(import.meta.dirname, '../../fixtures/claude');
const assistant = (...content) => ({ type: 'assistant', message: { content } });
const read = (file) => assistant({ type: 'tool_use', name: 'Read', input: { file_path: file } });

describe('eventsOf', () => {
  it('mẫu thật: init, Read, result error_max_turns', () => {
    const lines = fs.readFileSync(path.join(FIX, 'real-max-turns.ndjson'), 'utf8').split('\n').filter(Boolean);
    const events = lines.flatMap((l) => eventsOf(parseLine(l)));
    expect(events.map((e) => e.kind)).toEqual(['init', 'read', 'result']);
    expect(events[0]).toMatchObject({ version: '2.1.316' });
    expect(events[2]).toMatchObject({ ok: false, subtype: 'error_max_turns', turns: 2, auth: false, marker: null, denials: [] });
    expect(events[2].text).toContain('Reached maximum number of turns');
  });

  it('nhận ra tập Claude đang đọc chữ / xem ảnh', () => {
    const dir = '/Users/trace/4. 🟢[실사]GD/Video(영상)/.dramacut';
    expect(eventsOf(read(`${dir}/episodes/E5.json`))).toEqual([{ kind: 'read', ep: 'E5', file: `${dir}/episodes/E5.json` }]);
    expect(eventsOf(read(`${dir}/transcripts/E2.1.srt`))[0]).toMatchObject({ kind: 'read', ep: 'E2.1' });
    expect(eventsOf(read(`${dir}/sheets/E12_3.jpg`))[0]).toMatchObject({ kind: 'view', ep: 'E12' });
    expect(eventsOf(read(`${dir}/sheets/E12_h_1.jpg`))[0]).toMatchObject({ kind: 'view', ep: 'E12' });
    expect(eventsOf(read(`${dir}/series.json`))[0]).toMatchObject({ kind: 'read', ep: null });
  });

  it('ghi file, câu nói (dòng đầu, cắt ngắn), tool khác', () => {
    const msg = assistant(
      { type: 'text', text: `\nĐang xem E5.\n${'x'.repeat(10)}` },
      { type: 'tool_use', name: 'Write', input: { file_path: '/a/plan.json' } },
      { type: 'tool_use', name: 'Glob', input: { pattern: '*' } },
    );
    expect(eventsOf(msg)).toEqual([{ kind: 'say', text: 'Đang xem E5.' }, { kind: 'write', file: '/a/plan.json' }, { kind: 'tool', name: 'Glob' }]);
    expect(eventsOf(assistant({ type: 'text', text: 'y'.repeat(300) }))[0].text).toHaveLength(160);
  });

  it('dòng hỏng / message lạ: bỏ qua', () => {
    expect(parseLine('không phải json')).toBeNull();
    expect(eventsOf(parseLine('{"type":"rate_limit_event"}'))).toEqual([]);
    expect(eventsOf(null)).toEqual([]);
  });

  it('result chưa đăng nhập', () => {
    const [ev] = eventsOf({ type: 'result', is_error: true, result: 'Not logged in · Please run /login' });
    expect(ev).toMatchObject({ ok: false, auth: true });
  });
});

describe('planMarker', () => {
  it('PLAN_OK / PLAN_FAIL ở dòng cuối, có hoặc không có backtick', () => {
    expect(planMarker('Xong.\nPLAN_OK /a/jobs/x/plan.json')).toEqual({ ok: true, path: '/a/jobs/x/plan.json' });
    expect(planMarker('`PLAN_OK /a b/plan.json`\n')).toEqual({ ok: true, path: '/a b/plan.json' });
    expect(planMarker('PLAN_FAIL thiếu tập body')).toEqual({ ok: false, reason: 'thiếu tập body' });
    expect(planMarker('PLAN_OK /old.json\n…\nPLAN_FAIL hết giờ')).toEqual({ ok: false, reason: 'hết giờ' });
    expect(planMarker('Nói PLAN_OK giữa câu không tính')).toBeNull();
  });

  it('isAuthError', () => {
    expect(isAuthError('Invalid API key · Please run /login')).toBe(true);
    expect(isAuthError('OAuth token has expired')).toBe(true);
    expect(isAuthError('Body B1 quá dài')).toBe(false);
  });
});
