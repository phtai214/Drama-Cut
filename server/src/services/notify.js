// Thông báo macOS khi job phân tích xong (docs/04 S3). Chữ theo ngôn ngữ trong Cài đặt; web không mở vẫn thấy.
import { execFile } from 'node:child_process';

const TEXT = {
  vi: { analyzed: 'Phân tích xong', error: 'Job có bước lỗi', done: 'Plan xong, mở Studio', review: 'Plan cần xem lại' },
  ko: { analyzed: '분석 완료', error: '일부 단계 오류', done: '플랜 완료, 스튜디오 열기', review: '플랜 검토 필요' },
  en: { analyzed: 'Analysis finished', error: 'Job finished with errors', done: 'Plan ready, open Studio', review: 'Plan needs review' },
};

// AppleScript: chuỗi đặt trong ngoặc kép, chỉ cần thoát \ và "
const quote = (s) => `"${String(s).replace(/[\\"]/g, '\\$&')}"`;

export function createNotifier({ settings, run = execFile }) {
  return async (state) => {
    const { lang, notifyDone = true } = await settings.get();
    if (!notifyDone) return;
    const texts = TEXT[lang] ?? TEXT.en;
    const text = texts[state.status] ?? texts.analyzed;
    const script = `display notification ${quote(`${state.title} · ${state.batch}`)} with title "DramaCut" subtitle ${quote(text)}`;
    await new Promise((resolve) => run('osascript', ['-e', script], { timeout: 5_000 }, () => resolve()));
  };
}
