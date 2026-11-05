import { describe, it, expect } from 'vitest';
import { diagnose } from '../../scripts/doctor.js';
import { tempDir } from './helpers.js';

const settingsAt = async () => ({ get: async () => ({ whisperModel: '/nope/model.bin', outputRoot: await tempDir() }) });
const env = (tools) => ({ check: async () => ({ tools }) });
const OK = { ok: true, version: '9.0' };

describe('doctor (kiểm tra máy)', () => {
  it('đủ công cụ → không thiếu mục bắt buộc', async () => {
    const items = await diagnose({ envCheck: env({ ffmpeg: OK, ffprobe: OK, whisper: OK, whisperModel: OK, claude: { ...OK, loggedIn: true } }), settings: await settingsAt(), nodeVersion: '22.11.0' });
    expect(items.filter((i) => !i.ok)).toEqual([]);
  });

  it('thiếu Whisper chỉ là tùy chọn; thiếu ffmpeg / chưa đăng nhập Claude / Node cũ là bắt buộc, kèm lệnh sửa', async () => {
    const items = await diagnose({
      envCheck: env({ ffmpeg: { ok: false, hint: 'brew install ffmpeg' }, ffprobe: OK, whisper: { ok: false, hint: 'brew install whisper-cpp' }, whisperModel: { ok: false }, claude: { ...OK, loggedIn: false } }),
      settings: await settingsAt(), nodeVersion: '20.1.0',
    });
    const bad = Object.fromEntries(items.filter((i) => !i.ok).map((i) => [i.id, i]));
    expect(Object.keys(bad).sort()).toEqual(['claudeLogin', 'ffmpeg', 'node', 'whisper', 'whisperModel']);
    expect(bad.whisper.required).toBe(false);
    expect(bad.ffmpeg).toMatchObject({ required: true, fix: 'brew install ffmpeg' });
    expect(bad.claudeLogin.fix).toBe('claude auth login');
    expect(bad.node.fix).toBe('brew install node');
  });
});
