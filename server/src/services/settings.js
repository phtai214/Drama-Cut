// Settings ở <appSupport>/settings.json. Đọc một lần rồi giữ trong bộ nhớ; mọi lần ghi xếp hàng.
import fs from 'node:fs/promises';
import path from 'node:path';
import { readJson, writeJsonAtomic, createQueue } from '../store.js';
import { defaultSettings, sanitizeSettings, validatePatch } from '../schemas/settings.js';
import { defaultWhisperModel } from '../config.js';
import { HttpError } from '../http-error.js';

export function createSettingsService(dir) {
  const file = path.join(dir, 'settings.json');
  const defaults = defaultSettings(defaultWhisperModel(dir));
  const enqueue = createQueue();
  let cache = null;
  // Có file thật chưa: web dùng cờ này để chuyển lựa chọn cũ từ localStorage (F01) sang lần đầu
  let stored = false;

  async function load() {
    if (cache) return cache;
    const { data, exists, corrupt } = await readJson(file);
    if (corrupt) {
      // Không xóa file của user: giữ bản hỏng bên cạnh để còn cứu được
      const backup = `${file}.bak-${Date.now()}`;
      await fs.copyFile(file, backup);
      console.warn(`[settings] file hỏng, đã sao lưu: ${backup}`);
    }
    stored = exists && !corrupt;
    cache = sanitizeSettings(data, defaults);
    return cache;
  }

  return {
    file,
    async get() {
      return { ...(await load()), stored };
    },
    update(patch) {
      return enqueue(async () => {
        const { value, errors } = validatePatch(patch);
        if (errors.length) throw new HttpError(400, 'VALIDATION', 'Invalid settings', { fields: errors });
        const next = { ...(await load()), ...value };
        await writeJsonAtomic(file, next);
        cache = next;
        stored = true;
        return { ...next, stored };
      });
    },
  };
}
