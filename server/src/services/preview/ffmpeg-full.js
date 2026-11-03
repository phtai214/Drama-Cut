// Burn sub cần ffmpeg có libass (bộ lọc `subtitles`). Bản brew `ffmpeg` thường không có, `ffmpeg-full` (keg-only) có:
// tìm bản có libass một lần mỗi lần chạy server; không có thì báo PREVIEW_NO_LIBASS kèm lệnh cài.
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { toolEnv } from '../../config.js';
import { HttpError } from '../../http-error.js';

const exec = promisify(execFile);
export const FFMPEG_FULL_HINT = 'brew install ffmpeg-full';
const CANDIDATES = [process.env.DRAMACUT_FFMPEG, '/opt/homebrew/opt/ffmpeg-full/bin/ffmpeg', '/usr/local/opt/ffmpeg-full/bin/ffmpeg', 'ffmpeg'].filter(Boolean);

async function hasSubtitles(bin) {
  try {
    const { stdout } = await exec(bin, ['-hide_banner', '-filters'], { env: toolEnv(), maxBuffer: 4 * 1024 * 1024 });
    return /^\s*\S+\s+subtitles\s/m.test(stdout);
  } catch {
    return false;
  }
}

let found = null;
export function findSubtitleFfmpeg() {
  found ??= (async () => {
    for (const bin of CANDIDATES) if (await hasSubtitles(bin)) return bin;
    return null;
  })();
  return found.then((bin) => {
    if (!bin) {
      found = null; // cài xong bấm lại là thấy, không cần khởi động lại server
      throw new HttpError(503, 'PREVIEW_NO_LIBASS', 'ffmpeg with libass required', { hint: FFMPEG_FULL_HINT });
    }
    return bin;
  });
}
