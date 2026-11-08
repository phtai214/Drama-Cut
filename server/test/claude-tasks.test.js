// F15: chia lượt Claude theo model + effort từng việc
import { describe, it, expect } from 'vitest';
import { activeTasks, costLevel, DEFAULT_TASKS, normalizeTasks, passesFor, presetOf, PRESETS } from '../src/services/jobs/claude-tasks.js';
import { requestErrors, normalizeRequest } from '../src/services/jobs/request.js';
import { sanitizeSettings, defaultSettings, validatePatch } from '../src/schemas/settings.js';

const full = { mode: 'full', ratio: { A: 2, B: 1, C: 1 } };

describe('claude-tasks', () => {
  it('việc chạy theo yêu cầu', () => {
    expect(activeTasks(full)).toEqual(['hooks', 'body', 'ai']);
    expect(activeTasks({ mode: 'full', ratio: { A: 0, B: 0, C: 4 } })).toEqual(['body', 'ai']);
    expect(activeTasks({ mode: 'full', ratio: { A: 3, B: 1, C: 0 } })).toEqual(['hooks', 'body']);
    expect(activeTasks({ mode: 'hooks', ratio: { A: 3, B: 3, C: 0 } })).toEqual(['hooks']);
  });

  it('gộp việc liền nhau cùng cấu hình', () => {
    expect(passesFor(full, DEFAULT_TASKS)).toEqual([{ tasks: ['hooks', 'body', 'ai'], model: 'sonnet', effort: 'medium' }]);
    expect(passesFor(full, PRESETS.save).map((p) => p.tasks)).toEqual([['hooks'], ['body'], ['ai']]);
    const t = { hooks: { model: 'opus', effort: 'high' }, body: { model: 'sonnet', effort: 'low' }, ai: { model: 'opus', effort: 'high' } };
    expect(passesFor(full, t).map((p) => p.tasks)).toEqual([['hooks'], ['body'], ['ai']]);
    // Việc không chạy thì không tạo lượt dù cấu hình khác
    expect(passesFor({ mode: 'hooks', ratio: { A: 2, B: 2, C: 0 } }, PRESETS.save)).toEqual([{ tasks: ['hooks'], model: 'sonnet', effort: 'medium' }]);
  });

  it('chuẩn hóa: giá trị lạ lấy theo fallback từng việc', () => {
    expect(normalizeTasks({ hooks: { model: 'gpt', effort: 'high' }, body: { model: 'haiku', effort: 'max' } })).toEqual({ ...DEFAULT_TASKS, body: { model: 'haiku', effort: 'max' } });
  });

  it('mức tốn và preset', () => {
    expect(costLevel({ model: 'haiku', effort: 'low' })).toBe(1);
    expect(costLevel({ model: 'fable', effort: 'max' })).toBe(5);
    expect(presetOf(PRESETS.quality)).toBe('quality');
    expect(presetOf({ ...DEFAULT_TASKS, ai: { model: 'fable', effort: 'low' } })).toBeNull();
  });

  it('request.claude: tùy chọn, sai thì báo lỗi, đúng thì giữ', () => {
    const series = { episodes: [] };
    expect(requestErrors({ claude: { hooks: 1 } }, series).some((e) => e.code === 'claude')).toBe(true);
    expect(requestErrors({}, series).some((e) => e.code === 'claude')).toBe(false);
    const req = { mode: 'full', count: 1, ratio: { A: 1, B: 0, C: 0 }, bodies: [{ name: 'B1', min: 1, max: 2, outputs: 1 }], bodyRange: ['E1', 'E2'], aiHookLen: 10, sub: { maxChars: 32, singleLine: false }, intensityMax: 'hot', formats: ['xml'], notes: '' };
    expect(normalizeRequest(req)).not.toHaveProperty('claude');
    expect(normalizeRequest({ ...req, claude: PRESETS.save }).claude).toEqual(PRESETS.save);
  });

  it('settings: claudeModel cũ chuyển thành claudeTasks', () => {
    const s = sanitizeSettings({ claudeModel: 'opus' }, defaultSettings());
    expect(s.claudeTasks.body).toEqual({ model: 'opus', effort: 'medium' });
    expect(validatePatch({ claudeTasks: PRESETS.save }).errors).toEqual([]);
    expect(validatePatch({ claudeTasks: { hooks: 'x' } }).errors).toEqual(['claudeTasks']);
  });
});
