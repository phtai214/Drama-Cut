// Log dạng terminal thu gọn của một job: giờ · tập · bước · việc · kết quả kỹ thuật. Lọc theo tập đang chọn
// trong bảng; đang ở cuối thì tự cuộn theo dòng mới, đã cuộn lên đọc thì giữ nguyên.
import { h } from '../../lib/dom.js';
import { t } from '../../lib/i18n.js';
import { button } from '../../components/ui/button.js';
import { i18nText } from '../../components/ui/text.js';
import { filterLogs, clock } from './queue-model.js';

const TONE = { error: 'is-err', cached: 'is-muted', start: 'is-muted', 'claude-read': 'is-muted', 'claude-say': 'is-muted', 'claude-fix': 'is-warn', built: 'is-ok' };

function line(entry) {
  // finished: note là trạng thái cuối (analyzed | done | review | error), hiện bằng chữ đã dịch; còn lại note là kết quả kỹ thuật
  const finished = entry.code === 'finished';
  const tone = finished ? ({ error: 'is-err', review: 'is-warn' }[entry.note] ?? 'is-ok') : TONE[entry.code];
  return h(`li.qlog__line${tone ? `.${tone}` : ''}`, {}, [
    h('span.qlog__time', {}, clock(entry.t)),
    h('span.qlog__ep', {}, entry.ep ?? '·'),
    entry.step ? i18nText(`queue.step.${entry.step}`, 'span', { class: 'qlog__step' }) : h('span.qlog__step'),
    i18nText(finished ? `queue.log.finished_${entry.note}` : `queue.log.${entry.code}`, 'span', { class: 'qlog__msg' }),
    entry.note && !finished ? h('span.qlog__note', { title: entry.note }, entry.note) : null,
  ]);
}

export function jobLog({ onClearFilter, open = false }) {
  const list = h('ol.qlog__list', { 'aria-live': 'polite' });
  const chip = h('span.qlog__chip');
  const toggle = button({ variant: 'ghost', size: 'sm', icon: 'ChevronDown', labelKey: 'queue.logShow' });
  const body = h('div.qlog__body', { tabindex: '0' }, list);
  const el = h('section.qlog', {}, [
    h('header.qlog__head', {}, [i18nText('queue.logTitle', 'h3'), chip, h('span.qlog__spacer'), toggle]),
    body,
  ]);
  let expanded = open;
  let shown = [];

  const syncOpen = () => {
    el.classList.toggle('is-open', expanded);
    body.hidden = !expanded;
    const label = toggle.querySelector('.btn__label');
    label.dataset.i18n = expanded ? 'queue.logHide' : 'queue.logShow';
    label.textContent = t(label.dataset.i18n);
    toggle.setAttribute('aria-expanded', String(expanded));
  };
  toggle.addEventListener('click', () => {
    expanded = !expanded;
    syncOpen();
    if (expanded) body.scrollTop = body.scrollHeight;
  });
  syncOpen();

  return {
    el,
    // logs: toàn bộ log của job; ep: tập đang lọc (null = tất cả)
    show(logs, ep) {
      const next = filterLogs(logs ?? [], ep);
      const atEnd = body.scrollHeight - body.scrollTop - body.clientHeight < 24;
      // Chỉ nối dòng mới khi danh sách cũ là phần đầu của danh sách mới (SSE thêm dòng)
      if (shown.length && next.length >= shown.length && next[shown.length - 1] === shown.at(-1)) {
        list.append(...next.slice(shown.length).map(line));
      } else {
        list.replaceChildren(...(next.length ? next.map(line) : [i18nText('queue.logEmpty', 'li', { class: 'qlog__line is-muted' })]));
      }
      shown = next;
      chip.replaceChildren(ep ? h('button.qlog__filter', { type: 'button', onclick: onClearFilter, 'aria-label': ep }, [h('span.mono', {}, ep), ' ×']) : '');
      if (atEnd || !shown.length) body.scrollTop = body.scrollHeight;
    },
  };
}
