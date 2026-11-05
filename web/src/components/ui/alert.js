// Alert (shadcn): khối thông báo nhiều dòng có icon, dùng cho tóm tắt cảnh báo trên bảng. tone: warn | err | info.
import { h } from '../../lib/dom.js';
import { icon } from '../../lib/icons.js';
import { i18nText } from './text.js';
import { button } from './button.js';

const ICON = { warn: 'TriangleAlert', err: 'CircleAlert', info: 'Info' };

export function alert({ tone = 'warn', titleKey, titleVars, body, action } = {}) {
  return h(`div.alert.alert--${tone}`, { role: tone === 'err' ? 'alert' : 'status' }, [
    icon(ICON[tone]),
    h('div.alert__content', {}, [i18nText(titleKey, 'p', { class: 'alert__title' }, titleVars), body ? h('div.alert__body', {}, body) : null]),
    action ?? null,
  ]);
}

// Lỗi tải dữ liệu (server tắt, mất kết nối): câu hướng dẫn + nút Thử lại gọi lại hàm tải
export const loadError = (retry) => alert({
  tone: 'err',
  titleKey: 'errors.offline',
  action: retry ? button({ labelKey: 'ui.retry', icon: 'RefreshCw', size: 'sm', variant: 'secondary', onClick: retry }) : null,
});
