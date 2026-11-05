// Hành động dùng chung giữa Thư viện và Wizard: chọn folder rồi quét, nút đang tải, báo lỗi.
// Lỗi server (code) → câu i18n series.error.<CODE>; code lạ → câu chung.
import { setLoading } from '../../components/ui/button.js';
import { toast } from '../../components/ui/toast.js';
import { navigate } from '../../router.js';

const KNOWN = ['OFFLINE', 'BAD_PATH', 'FOLDER_NOT_FOUND', 'NO_VIDEOS', 'SRT_FOLDER_NOT_FOUND', 'CACHE_NOT_WRITABLE', 'PICKER_FAILED', 'SERIES_NOT_FOUND', 'VALIDATION', 'JOB_RUNNING', 'JOB_STATE', 'JOB_NOT_FOUND'];
export const errorKey = (err) => `series.error.${KNOWN.includes(err?.code) ? err.code : 'generic'}`;

// Lỗi có đường gỡ rõ ràng thì kèm nút đi thẳng tới chỗ gỡ
const RECOVER = {
  JOB_RUNNING: { labelKey: 'queue.openQueue', onClick: () => navigate('queue') },
  CACHE_NOT_WRITABLE: { labelKey: 'settings.data.title', onClick: () => navigate('settings') },
};
export const failToast = (err) => toast({ messageKey: errorKey(err), tone: err?.code === 'OFFLINE' ? 'warn' : 'err', action: RECOVER[err?.code] });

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

// Hộp thoại macOS chọn folder video → quét
export async function pickAndScan(series, btn) {
  return withButton(btn, async () => {
    const videoDir = await series.pickFolder('series.pickVideo');
    return videoDir ? series.scan({ videoDir }) : null;
  });
}
