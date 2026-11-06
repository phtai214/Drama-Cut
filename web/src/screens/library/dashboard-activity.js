// "Hoạt động gần đây" (dashboard Thư viện): job xong / lỗi / đang chạy, batch đã giao, phim mới quét.
// Mỗi dòng: icon trạng thái · tiêu đề + mô tả · thời gian tương đối; bấm mở đúng chỗ.
import { h } from '../../lib/dom.js';
import { getLang } from '../../lib/i18n.js';
import { icon } from '../../lib/icons.js';
import { formatAgo } from '../../lib/format.js';
import { navigate } from '../../router.js';
import { i18nText } from '../../components/ui/text.js';

const ICON = {
  'job-done': 'CircleCheck', 'job-review': 'CircleAlert', 'job-error': 'CircleX', 'job-running': 'LoaderCircle', 'job-paused': 'CirclePause',
  delivered: 'PackageCheck', 'hooks-delivered': 'PackageCheck', scanned: 'FolderSearch',
};

export function dashboardActivity(items, { onSelect }) {
  const go = (it) => (it.target.screen === 'library' ? onSelect(it.target.key) : navigate(it.target.screen, it.target.id ? { id: it.target.id } : {}));
  return h('section.dash-panel.dash-activity', {}, [
    h('header.dash-panel__head', {}, [i18nText('library.dash.activity', 'h2', { class: 'dash-panel__title' })]),
    items.length
      ? h('ol.dash-activity__list', {}, items.map((it) => h('li', {}, h('button.dash-activity__row', { type: 'button', dataset: { kind: it.kind }, onclick: () => go(it) }, [
        h('span.dash-activity__icon', {}, icon(ICON[it.kind])),
        h('span.dash-activity__text', {}, [
          h('span.dash-activity__title', {}, [i18nText(`library.dash.kind.${it.kind}`, 'span'), ' ', h('strong.mono', {}, it.title)]),
          it.sub ? h('span.dash-activity__sub', { title: it.sub }, it.sub) : null,
        ]),
        h('time.dash-activity__at', { datetime: it.at, title: new Date(it.at).toLocaleString() }, formatAgo(it.at, getLang())),
      ]))))
      : i18nText('library.dash.noActivity', 'p', { class: 'dash-empty' }),
  ]);
}
