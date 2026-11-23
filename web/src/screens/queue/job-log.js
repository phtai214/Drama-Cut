// Log dạng terminal của một job: giờ · tập · bước · việc · kết quả kỹ thuật. F15: mở sẵn, lọc nhanh Tất cả / Lỗi /
// Claude (có số đếm), lọc thêm theo tập đang chọn (chip ×), chấm "Đang theo" khi đang ở cuối và tự cuộn theo dòng
// mới; đã cuộn lên đọc thì giữ nguyên và hiện nút "Xuống dòng mới".
import { h } from '../../lib/dom.js';
import { t } from '../../lib/i18n.js';
import { button } from '../../components/ui/button.js';
import { segmented } from '../../components/ui/segmented.js';
import { i18nText } from '../../components/ui/text.js';
import { filterLogs, filterLogKind, clock, LOG_KINDS } from './queue-model.js';

const TONE = { error: 'is-err', cached: 'is-muted', start: 'is-muted', 'claude-read': 'is-muted', 'claude-say': 'is-muted', 'claude-fix': 'is-warn', snap: 'is-muted', built: 'is-ok' };

function line(entry) {
  // finished: note là trạng thái cuối (analyzed | done | review | error), hiện bằng chữ đã dịch; còn lại note là kết quả kỹ thuật
  const finished = entry.code === 'finished';
  const tone = finished ? ({ error: 'is-err', review: 'is-warn' }[entry.note] ?? 'is-ok') : TONE[entry.code];
  return h(`li.qlog__line${tone ? `.${tone}` : ''}`, {}, [
    h('span.qlog__time', {}, clock(entry.t)),
    h('span.qlog__ep', {}, entry.ep ?? '·'),
    entry.step ? i18nText(`queue.step.${entry.step}`, 'span', { class: 'qlog__step', dataset: { step: entry.step } }) : h('span.qlog__step'),
    i18nText(finished ? `queue.log.finished_${entry.note}` : `queue.log.${entry.code}`, 'span', { class: 'qlog__msg' }),
    entry.note && !finished ? h('span.qlog__note', { title: entry.note }, entry.note) : null,
  ]);
}

export function jobLog({ onClearFilter, open = false }) {
  const list = h('ol.qlog__list', { 'aria-live': 'polite' });
  const chip = h('span.qlog__chip');
  const follow = h('span.qlog__follow', { role: 'status' });
  const toggle = button({ variant: 'ghost', size: 'sm', icon: 'ChevronDown', labelKey: 'queue.logShow' });
  const jump = button({ variant: 'secondary', size: 'sm', icon: 'ArrowDown', labelKey: 'queue.logJump', class: 'qlog__jump' });
  const body = h('div.qlog__body', { tabindex: '0' }, list);
  let kind = 'all';
  let all = [];
  let ep = null;
  const kinds = segmented({
    size: 'sm', value: kind,
    options: LOG_KINDS.map((k) => ({ value: k, labelKey: `queue.logKind.${k}` })),
    onChange: (v) => { kind = v; render(true); },
  });
  kinds.classList.add('qlog__kinds');
  const el = h('section.qlog', {}, [
    h('header.qlog__head', {}, [i18nText('queue.logTitle', 'h3'), follow, chip, h('span.qlog__spacer'), kinds, toggle]),
    h('div.qlog__frame', {}, [body, jump]),
  ]);
  let expanded = open;
  let shown = [];

  const atEnd = () => body.scrollHeight - body.scrollTop - body.clientHeight < 24;
  const syncFollow = () => {
    const on = atEnd();
    follow.dataset.on = String(on);
    follow.replaceChildren(h('i', { 'aria-hidden': 'true' }), i18nText(on ? 'queue.logFollowing' : 'queue.logPaused', 'span'));
    jump.hidden = on || !expanded;
  };
  body.addEventListener('scroll', syncFollow, { passive: true });
  jump.addEventListener('click', () => { body.scrollTop = body.scrollHeight; syncFollow(); });

  const syncOpen = () => {
    el.classList.toggle('is-open', expanded);
    body.hidden = !expanded;
    kinds.hidden = !expanded;
    const label = toggle.querySelector('.btn__label');
    label.dataset.i18n = expanded ? 'queue.logHide' : 'queue.logShow';
    label.textContent = t(label.dataset.i18n);
    toggle.setAttribute('aria-expanded', String(expanded));
    syncFollow();
  };
  toggle.addEventListener('click', () => {
    expanded = !expanded;
    syncOpen();
    if (expanded) body.scrollTop = body.scrollHeight;
  });

  function render(reset = false) {
    const next = filterLogKind(filterLogs(all, ep), kind);
    const wasEnd = atEnd();
    // Chỉ nối dòng mới khi danh sách cũ là phần đầu của danh sách mới (SSE thêm dòng)
    if (!reset && shown.length && next.length >= shown.length && next[shown.length - 1] === shown.at(-1)) {
      list.append(...next.slice(shown.length).map(line));
    } else {
      list.replaceChildren(...(next.length ? next.map(line) : [i18nText('queue.logEmpty', 'li', { class: 'qlog__line is-muted' })]));
    }
    shown = next;
    // Số dòng mỗi kiểu lọc trên nút
    kinds.querySelectorAll('.segmented__item').forEach((b) => { b.dataset.count = String(filterLogKind(filterLogs(all, ep), b.dataset.value).length); });
    chip.replaceChildren(ep ? h('button.qlog__filter', { type: 'button', onclick: onClearFilter, 'aria-label': ep }, [h('span.mono', {}, ep), ' ×']) : '');
    if (wasEnd || reset || !shown.length) body.scrollTop = body.scrollHeight;
    syncFollow();
  }
  syncOpen();

  return {
    el,
    // logs: toàn bộ log của job; filterEp: tập đang lọc (null = tất cả)
    show(logs, filterEp) {
      const changed = filterEp !== ep;
      all = logs ?? [];
      ep = filterEp;
      render(changed);
    },
  };
}
