// Hộp thoại chọn folder của macOS qua osascript. User bấm Hủy (lỗi -128) không phải lỗi: trả canceled.
import { execFile } from 'node:child_process';

// Chuỗi đưa vào AppleScript phải escape \ và " để prompt (do web gửi) không phá cú pháp
export const appleScriptString = (s) => `"${String(s).replace(/[\\"]/g, '\\$&')}"`;

export function buildScript(prompt) {
  return `POSIX path of (choose folder with prompt ${appleScriptString(prompt)})`;
}

function defaultRun(script) {
  return new Promise((resolve, reject) => {
    execFile('osascript', ['-e', script], { timeout: 10 * 60_000 }, (err, stdout, stderr) => {
      if (err) {
        err.stderr = String(stderr);
        return reject(err);
      }
      resolve(String(stdout));
    });
  });
}

export function createFolderPicker({ run = defaultRun } = {}) {
  return async function pickFolder(prompt = 'Choose a folder') {
    try {
      const out = (await run(buildScript(prompt))).trim();
      // POSIX path của folder luôn có "/" cuối; bỏ đi cho thống nhất (trừ "/")
      return { path: out.length > 1 ? out.replace(/\/$/, '') : out };
    } catch (err) {
      if (/-128|User canceled/i.test(err.stderr || '')) return { path: null, canceled: true };
      throw err;
    }
  };
}
