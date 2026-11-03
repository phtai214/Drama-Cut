// Thông báo macOS khi job phân tích xong (docs/04 S3). Chữ theo ngôn ngữ trong Cài đặt; web không mở vẫn thấy.
import { execFile } from 'node:child_process';

const TEXT = {
  vi: { analyzed: 'Phân tích xong', error: 'Phân tích có tập lỗi' },
  ko: { analyzed: '분석 완료', error: '일부 에피소드 분석 오류' },
  en: { analyzed: 'Analysis finished', error: 'Analysis finished with errors' },
};

// AppleScript: chuỗi đặt trong ngoặc kép, chỉ cần thoát \ và "
const quote = (s) => `"${String(s).replace(/[\\"]/g, '\\$&')}"`;

export function createNotifier({ settings, run = execFile }) {
  return async (state) => {
    const { lang } = await settings.get();
    const text = (TEXT[lang] ?? TEXT.en)[state.status === 'error' ? 'error' : 'analyzed'];
    const script = `display notification ${quote(`${state.title} · ${state.batch}`)} with title "DramaCut" subtitle ${quote(text)}`;
    await new Promise((resolve) => run('osascript', ['-e', script], { timeout: 5_000 }, () => resolve()));
  };
}
