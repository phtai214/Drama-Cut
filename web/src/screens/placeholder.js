import { h } from '../lib/dom.js';
import { navigate } from '../router.js';
import { emptyState } from '../components/ui/empty-state.js';
import { i18nText } from '../components/ui/text.js';

// Màn chưa có dữ liệu: tiêu đề màn + empty state hướng dẫn bước tiếp theo.
// Mỗi feature sau thay màn của mình bằng thư mục screens/<tên>/ thật.
const NEXT = {
  library: { to: 'wizard', icon: 'Plus' },
  wizard: { to: 'library' },
  queue: { to: 'wizard' },
  studio: { to: 'queue' },
  hooks: { to: 'wizard' },
  reports: { to: 'library' },
  settings: { to: 'library' },
};

export function renderPlaceholder(name) {
  const next = NEXT[name];
  return h('div.sheet', {}, [
    h('header.sheet__head', {}, [i18nText(`screens.${name}.title`, 'h1', { class: 'sheet__title' })]),
    emptyState({
      illustration: name,
      titleKey: `screens.${name}.emptyTitle`,
      bodyKey: `screens.${name}.emptyBody`,
      actionKey: `screens.${name}.emptyAction`,
      actionIcon: next.icon,
      onAction: () => navigate(next.to),
    }),
  ]);
}

export function renderNotFound(path) {
  return h('div.sheet', {}, [
    emptyState({
      illustration: 'missing',
      titleKey: 'shell.notFoundTitle',
      bodyKey: 'shell.notFoundBody',
      bodyVars: { path },
      actionKey: 'shell.notFoundAction',
      onAction: () => navigate('library'),
    }),
  ]);
}
