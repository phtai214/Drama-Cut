// Chặng 2 · Phương án (F16): chat với Claude ngay trong tool. Trái: luồng tin nhắn (chữ Claude chạy dần), gợi ý nhanh,
// ô soạn (⌘Enter gửi) + model Claude (logo gốc) + effort. Phải: thẻ phương án (brief + Claude đề xuất), chọn một
// phương án thì prompt ảnh/video lấy theo đó và sang chặng Ảnh khởi đầu.
import { h } from '../../../lib/dom.js';
import { t } from '../../../lib/i18n.js';
import { icon } from '../../../lib/icons.js';
import { button } from '../../../components/ui/button.js';
import { claudeMark } from '../../../components/ui/claude-mark.js';
import { i18nText } from '../../../components/ui/text.js';
import { claudePicker } from './studio-parts.js';

const QUICK = ['more', 'hotter', 'place', 'refs'];

// Chữ Claude: **đậm** thành <strong>, còn lại là text (không innerHTML); xuống dòng giữ bằng pre-wrap
export function richText(text = '') {
  return String(text).split('**').map((part, i) => (i % 2 ? h('strong', {}, part) : part)).filter((x) => x !== '');
}

function message(m, optionsById) {
  const mine = m.role === 'user';
  return h(`li.msg.is-${m.role}`, { dataset: { error: m.error ? 'true' : null } }, [
    mine ? null : h('span.msg__avatar', { 'aria-hidden': 'true' }, claudeMark({ size: 'sm' })),
    h('div.msg__bubble', {}, [
      m.error ? h('p.msg__error', { role: 'alert' }, [icon('CircleAlert'), i18nText(`hookstudio.chatErr.${m.error}`, 'span')]) : h('p.msg__text', {}, richText(m.text)),
      m.options?.length ? h('p.msg__opts', {}, [icon('Lightbulb'), i18nText('hookstudio.chat.newOptions', 'span', {}, { n: m.options.length, names: m.options.map((id) => optionsById.get(id)?.title).filter(Boolean).join(' · ') })]) : null,
      !mine && m.model ? h('span.msg__meta.mono', {}, `${t(`claude.model.${m.model}`)} · ${t(`claude.effort.${m.effort}`)}`) : null,
    ]),
  ]);
}

function optionCard(o, { chosen, onChoose, onCopy }) {
  return h('article.opt', { dataset: { chosen: String(chosen), from: o.from } }, [
    h('header.opt__head', {}, [
      i18nText(o.from === 'brief' ? 'hookstudio.opt.brief' : 'hookstudio.opt.claude', 'span', { class: 'opt__from' }),
      chosen ? h('span.opt__chosen', {}, [icon('Check'), i18nText('hookstudio.opt.chosen')]) : null,
    ]),
    h('h4.opt__title', {}, o.title),
    o.idea ? h('p.opt__idea', {}, o.idea) : null,
    o.beats?.length ? h('ol.opt__beats.mono', {}, o.beats.slice(0, 4).map((b) => h('li', {}, b))) : null,
    o.imagePrompt ? h('details.opt__prompt', {}, [i18nText('hookstudio.opt.imagePrompt', 'summary'), h('pre.hl-code', { tabindex: '0' }, o.imagePrompt)]) : null,
    h('footer.opt__foot', {}, [
      button({ labelKey: chosen ? 'hookstudio.opt.useAgain' : 'hookstudio.opt.choose', size: 'sm', variant: chosen ? 'secondary' : 'primary', icon: 'ArrowRight', onClick: () => onChoose(o.id) }),
      o.imagePrompt ? button({ size: 'sm', variant: 'ghost', iconOnly: true, icon: 'Copy', tooltipKey: 'hookstudio.opt.copy', onClick: () => onCopy(o.imagePrompt) }) : null,
    ]),
  ]);
}

// Dựng một lần; update(session, chat) chỉ vẽ lại luồng tin + thẻ phương án, ô soạn giữ nguyên chữ đang gõ và focus
export function stageOptions({ session: first, onSend, onCancel, onChoose, onCopy, onClaude }) {
  const thread = h('ol.chat__thread', { 'aria-live': 'polite', 'aria-label': t('hookstudio.chat.thread') });
  const opts = h('aside.opts', { 'aria-label': t('hookstudio.opt.title') });
  const input = h('textarea.chat__input', { rows: 3, placeholder: t('hookstudio.chat.placeholder'), 'aria-label': t('hookstudio.chat.placeholder') });
  const sendBtn = button({ labelKey: 'hookstudio.chat.send', variant: 'primary', icon: 'SendHorizontal', onClick: () => send() });
  const stopBtn = button({ labelKey: 'hookstudio.chat.stop', variant: 'ghost', icon: 'Square', onClick: () => onCancel() });
  let busy = false;
  const send = () => {
    const text = input.value.trim();
    if (!text || busy) return;
    onSend(text);
    input.value = '';
  };
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); send(); }
  });
  const chips = QUICK.map((k) => h('button.chip', { type: 'button', onclick: () => { input.value = t(`hookstudio.quick.${k}Text`); input.focus(); } }, i18nText(`hookstudio.quick.${k}`, 'span')));
  const composer = h('div.chat__composer', {}, [
    claudePicker({ model: first.claude.model, effort: first.claude.effort, onChange: onClaude }),
    input,
    h('div.chat__actions', {}, [
      h('span.chat__hint', {}, [h('kbd', {}, '⌘'), h('kbd', {}, 'Enter'), i18nText('hookstudio.chat.sendHint', 'span')]),
      stopBtn,
      sendBtn,
    ]),
  ]);
  const el = h('div.stage-options', {}, [h('section.chat', {}, [thread, h('div.chat__quick', {}, chips), composer]), opts]);

  function update(session, chat) {
    const optionsById = new Map(session.options.map((o) => [o.id, o]));
    const atEnd = thread.scrollHeight - thread.scrollTop - thread.clientHeight < 48;
    thread.replaceChildren(...[
      !session.messages.length ? h('li.chat__intro', {}, [claudeMark({ size: 'md' }), i18nText('hookstudio.chat.intro', 'p')]) : null,
      ...session.messages.map((m) => message(m, optionsById)),
      chat.state !== 'idle' ? h('li.msg.is-assistant.is-live', {}, [
        h('span.msg__avatar', { 'aria-hidden': 'true' }, claudeMark({ size: 'sm' })),
        h('div.msg__bubble', {}, chat.text ? h('p.msg__text', {}, richText(chat.text)) : h('p.msg__typing', { role: 'status' }, [h('i'), h('i'), h('i'), i18nText('hookstudio.chat.thinking', 'span', { class: 'msg__typing-text' })])),
      ]) : null,
    ].filter(Boolean));
    if (atEnd || chat.state !== 'idle') thread.scrollTop = thread.scrollHeight;
    opts.replaceChildren(
      h('header.opts__head', {}, [i18nText('hookstudio.opt.title', 'h3'), h('span.mono', {}, String(session.options.length))]),
      ...[...session.options].reverse().map((o) => optionCard(o, { chosen: o.id === session.chosen, onChoose, onCopy })),
    );
    busy = chat.state !== 'idle';
    sendBtn.disabled = busy;
    stopBtn.hidden = !busy;
    chips.forEach((c) => { c.disabled = busy; });
  }
  update(first, { state: 'idle', text: '' });
  requestAnimationFrame(() => { thread.scrollTop = thread.scrollHeight; });
  return { el, update };
}
