import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createFolderPicker, buildScript } from '../src/services/folder-picker.js';
import { createApp } from '../src/index.js';
import { tempDir, fakeEnvCheck } from './helpers.js';

describe('folder-picker', () => {
  it('escape dấu nháy và gạch chéo trong prompt', () => {
    expect(buildScript('Chọn "Video" \\ x')).toBe('POSIX path of (choose folder with prompt "Chọn \\"Video\\" \\\\ x")');
  });

  it('trả đường dẫn đã bỏ "/" cuối', async () => {
    const pick = createFolderPicker({ run: async () => '/Users/trace/Video(영상)/\n' });
    expect(await pick('x')).toEqual({ path: '/Users/trace/Video(영상)' });
  });

  it('user bấm Hủy → canceled, không lỗi', async () => {
    const pick = createFolderPicker({ run: async () => { throw Object.assign(new Error('x'), { stderr: 'execution error: User canceled. (-128)' }); } });
    expect(await pick('x')).toEqual({ path: null, canceled: true });
  });

  it('osascript lỗi khác → route trả 500 PICKER_FAILED', async () => {
    const pickFolder = async () => { throw new Error('boom'); };
    const res = await request(createApp({ settingsDir: await tempDir(), envCheck: fakeEnvCheck(), pickFolder })).post('/api/system/pick-folder').send({});
    expect(res.status).toBe(500);
    expect(res.body.code).toBe('PICKER_FAILED');
  });
});
