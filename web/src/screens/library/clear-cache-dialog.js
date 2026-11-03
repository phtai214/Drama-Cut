// Hộp xác nhận "Xóa cache phân tích": nói rõ xóa gì (kết quả đo, contact sheet) và giữ gì (video, SRT, phụ đề
// Whisper, job, story bible), vì lần phân tích sau phải làm lại từ đầu.
import { h } from '../../lib/dom.js';
import { button, setLoading } from '../../components/ui/button.js';
import { openModal } from '../../components/ui/modal.js';
import { i18nText } from '../../components/ui/text.js';
import { failToast } from './series-actions.js';

export function confirmClearCache(row, run) {
  const ok = button({ labelKey: 'library.menu.clearCache', variant: 'danger', onClick: async () => {
    setLoading(ok, true);
    try {
      await run();
      modal.close();
    } catch (err) {
      failToast(err);
      setLoading(ok, false);
    }
  } });
  const modal = openModal({
    titleKey: 'library.clearCacheTitle',
    body: [
      i18nText('library.clearCacheBody', 'p', { class: 'modal__desc' }, { title: row.title, n: row.cached }),
      h('p.modal__desc', {}, i18nText('library.clearCacheKeep')),
    ],
    footer: [button({ labelKey: 'addSeries.cancel', variant: 'ghost', onClick: () => modal.close() }), ok],
  });
}
