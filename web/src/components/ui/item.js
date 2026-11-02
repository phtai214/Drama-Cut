// Item / ItemGroup (shadcn): một hàng gồm media · tiêu đề + mô tả · phần cuối căn phải. Dùng cho danh sách
// trong Inspector (cần chú ý, batch). Nội dung là node hoặc chuỗi dữ liệu; chữ giao diện truyền node i18n.
import { h } from '../../lib/dom.js';

export function item({ media, title, description, end, tone, mono = false } = {}) {
  return h(`li.item${tone ? `.is-${tone}` : ''}`, {}, [
    media ? h('span.item__media', {}, media) : null,
    h('span.item__content', {}, [
      h(`span.item__title${mono ? '.mono' : ''}`, {}, title),
      description ? h('span.item__desc', {}, description) : null,
    ]),
    end ? h('span.item__end', {}, end) : null,
  ]);
}

export const itemGroup = (items, props = {}) => h('ul.item-group', props, items);
