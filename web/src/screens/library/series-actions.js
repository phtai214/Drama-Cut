// Hành động dùng chung giữa Thư viện và Wizard: chọn folder rồi quét, quét lại, bỏ khỏi thư viện.
// Lỗi server (code) → câu i18n series.error.<CODE>; code lạ → câu chung.
import { setLoading } from '../../components/ui/button.js';
import { toast } from '../../components/ui/toast.js';

const KNOWN = ['OFFLINE', 'BAD_PATH', 'FOLDER_NOT_FOUND', 'NO_VIDEOS', 'SRT_FOLDER_NOT_FOUND', 'CACHE_NOT_WRITABLE', 'PICKER_FAILED', 'SERIES_NOT_FOUND', 'VALIDATION'];
export const errorKey = (err) => `series.error.${KNOWN.includes(err?.code) ? err.code : 'generic'}`;

export const failToast = (err) => toast({ messageKey: errorKey(err), tone: err?.code === 'OFFLINE' ? 'warn' : 'err' });

// Chạy fn với nút ở trạng thái đang tải; lỗi → toast, trả null
export async function withButton(btn, fn) {
  if (btn) setLoading(btn, true);
  try {
    return await fn();
  } catch (err) {
    failToast(err);
    return null;
  } finally {
    if (btn?.isConnected) setLoading(btn, false);
  }
}

// Hộp thoại macOS chọn folder video → quét → (tùy chọn) gắn chỉ tiêu
export async function pickAndScan(series, btn, { srtDir } = {}) {
  return withButton(btn, async () => {
    const videoDir = await series.pickFolder('series.pickVideo');
    if (!videoDir) return null;
    return series.scan(srtDir ? { videoDir, srtDir } : { videoDir });
  });
}

// Chỉ tiêu chưa gắn phim: gắn seriesId, đặt tên phim theo tên chỉ tiêu (tên user tự gõ)
export async function linkQuota({ prefs, series }, quotaTitle, scanned) {
  prefs.set({ quotas: prefs.get().quotas.map((q) => (q.title === quotaTitle ? { ...q, seriesId: scanned.id } : q)) });
  if (scanned.title !== quotaTitle) await series.saveMeta(scanned.id, { title: quotaTitle }).catch(failToast);
}
