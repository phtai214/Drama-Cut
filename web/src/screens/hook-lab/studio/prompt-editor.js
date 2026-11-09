// Ô prompt có tham chiếu ảnh kiểu Higgsfield (F16): gõ "@" mở danh sách ảnh (nhân vật, bối cảnh, ảnh đã gen) ngay cạnh
// con trỏ, chọn ảnh → chèn "@ImageN" và gắn ảnh vào đúng thứ tự. "@ImageN" tô màu nổi (lớp tô phía sau textarea trong
// suốt chữ), số không có ảnh thì tô cảnh báo. Dải dưới ô: @Image1 → ảnh nào, bỏ được. ↑↓ Enter chọn, Esc đóng.
import { h } from '../../../lib/dom.js';
import { t } from '../../../lib/i18n.js';
import { icon } from '../../../lib/icons.js';
import { i18nText } from '../../../components/ui/text.js';

export const TOKEN = /@Image(\d+)/g;
// Đoạn đang gõ ngay trước con trỏ: "@", "@Im", "@Image2" → { start, query } hoặc null
export function mentionAt(text, caret) {
  const m = /(^|\s)@([A-Za-z]*\d*)$/.exec(text.slice(0, caret));
  if (!m) return null;
  const q = m[2];
  if (q && !'image'.startsWith(q.toLowerCase().replace(/\d+$/, '')) && !/^image\d*$/i.test(q)) return null;
  return { start: caret - q.length - 1, query: q };
}

// Chèn "@ImageN " thay cho đoạn đang gõ → { text, caret }
export function insertToken(text, mention, n) {
  const token = `@Image${n} `;
  const end = mention.start + 1 + mention.query.length;
  return { text: text.slice(0, mention.start) + token + text.slice(end), caret: mention.start + token.length };
}

// candidates(): [{ key, src, label }]; inputs(): danh sách key theo thứ tự @Image; locked: số ô đầu không bỏ được
// (video: @Image1 là ảnh khởi đầu); max: tối đa số ảnh; onAdd(key) → thêm vào cuối; onRemove(key)
export function promptEditor({ labelKey, hintKey, value, candidates, inputs, max, locked = 0, onAdd, onRemove, onCommit }) {
  const area = h('textarea.pe__input.mono', { rows: 6, spellcheck: false, 'aria-label': t(labelKey) });
  area.value = value;
  const back = h('div.pe__back.mono', { 'aria-hidden': 'true' });
  const pop = h('div.pe__pop', { role: 'listbox', hidden: true, 'aria-label': t('hookstudio.pe.pick') });
  const strip = h('div.pe__strip');
  let mention = null;
  let active = 0;
  // max có thể là hàm (model đổi thì số ảnh nhận được đổi theo)
  const cap = () => (typeof max === 'function' ? max() : max);

  const info = (key) => candidates().find((c) => c.key === key);

  function paintBack() {
    const n = inputs().length;
    const text = area.value;
    const nodes = [];
    let last = 0;
    for (const m of text.matchAll(TOKEN)) {
      nodes.push(text.slice(last, m.index));
      nodes.push(h('mark.pe__token', { dataset: { bad: String(Number(m[1]) < 1 || Number(m[1]) > n) } }, m[0]));
      last = m.index + m[0].length;
    }
    // Khoảng trắng cuối giữ chiều cao dòng cuối bằng textarea
    nodes.push(`${text.slice(last)} `);
    back.replaceChildren(...nodes);
    back.scrollTop = area.scrollTop;
  }

  function paintStrip() {
    const list = inputs();
    strip.replaceChildren(...[
      ...list.map((key, i) => {
        const c = info(key);
        return h('span.pe__chip', { dataset: { tip: c?.label ?? key } }, [
          h('mark.pe__token', {}, `@Image${i + 1}`),
          c ? h('img', { src: c.src, alt: '' }) : null,
          h('span.pe__chip-label', {}, c?.label ?? key),
          i >= locked ? h('button.pe__chip-x', { type: 'button', 'aria-label': `${t('hookstudio.pe.remove')} @Image${i + 1}`, onclick: () => { onRemove(key); paintStrip(); paintBack(); } }, icon('X')) : null,
        ]);
      }),
      list.length < cap() ? h('button.pe__add', { type: 'button', onclick: () => openAt(null) }, [icon('Plus'), i18nText('hookstudio.pe.add', 'span')]) : null,
      h('span.pe__hint', {}, cap() ? i18nText('hookstudio.pe.hint', 'span', {}, { n: cap() }) : i18nText('hookstudio.pe.textOnly', 'span')),
    ].filter(Boolean));
  }

  // Vị trí con trỏ: dựng bản sao chữ tới con trỏ trong lớp tô, đo ô đánh dấu
  function caretPos() {
    const probe = h('span.pe__caret');
    const before = area.value.slice(0, area.selectionStart);
    const saved = [...back.childNodes];
    back.replaceChildren(before, probe);
    const pos = { x: probe.offsetLeft, y: probe.offsetTop - area.scrollTop };
    back.replaceChildren(...saved);
    return pos;
  }

  function options() {
    const used = inputs();
    const q = mention?.query.replace(/^image/i, '') ?? '';
    return candidates().filter((c) => !q || String(used.indexOf(c.key) + 1) === q || !/^\d+$/.test(q));
  }

  function paintPop() {
    const used = inputs();
    const opts = options();
    active = Math.min(active, Math.max(0, opts.length - 1));
    pop.replaceChildren(...(opts.length ? opts.map((c, i) => {
      const at = used.indexOf(c.key);
      const full = at < 0 && used.length >= cap();
      return h('button.pe__opt', { type: 'button', role: 'option', 'aria-selected': String(i === active), disabled: full, onmousedown: (e) => { e.preventDefault(); pick(c); } }, [
        h('img', { src: c.src, alt: '' }),
        h('span.pe__opt-text', {}, [h('strong', {}, c.label), h('span', {}, at >= 0 ? `@Image${at + 1}` : full ? t('hookstudio.pe.full', { n: cap() }) : c.group)]),
      ]);
    }) : [i18nText('hookstudio.pe.none', 'p', { class: 'pe__none' })]));
  }

  function openAt(m) {
    mention = m;
    active = 0;
    const pos = m ? caretPos() : { x: 12, y: area.clientHeight - 8 };
    pop.style.left = `${Math.min(pos.x, area.clientWidth - 280)}px`;
    pop.style.top = `${pos.y + 24}px`;
    pop.hidden = false;
    paintPop();
  }
  const close = () => { pop.hidden = true; mention = null; };

  function pick(c) {
    let n = inputs().indexOf(c.key) + 1;
    if (!n) {
      if (inputs().length >= cap()) return;
      onAdd(c.key);
      n = inputs().length;
    }
    if (mention) {
      const next = insertToken(area.value, mention, n);
      area.value = next.text;
      area.setSelectionRange(next.caret, next.caret);
      onCommit(area.value);
    }
    close();
    area.focus();
    paintBack();
    paintStrip();
  }

  area.addEventListener('input', () => {
    paintBack();
    const m = mentionAt(area.value, area.selectionStart);
    if (m) openAt(m);
    else close();
  });
  area.addEventListener('scroll', () => { back.scrollTop = area.scrollTop; });
  area.addEventListener('keydown', (e) => {
    if (pop.hidden) return;
    const opts = options();
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      active = (active + (e.key === 'ArrowDown' ? 1 : -1) + opts.length) % Math.max(1, opts.length);
      paintPop();
    } else if (e.key === 'Enter' || e.key === 'Tab') {
      if (!opts[active]) return;
      e.preventDefault();
      pick(opts[active]);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      close();
    }
  });
  area.addEventListener('blur', () => { setTimeout(close, 120); onCommit(area.value); });

  paintBack();
  paintStrip();
  const el = h('div.pe', {}, [
    h('div.pe__head', {}, [i18nText(labelKey, 'label'), hintKey ? i18nText(hintKey, 'span') : null]),
    h('div.pe__field', {}, [back, area, pop]),
    strip,
  ]);
  el.area = area;
  el.refresh = () => { paintBack(); paintStrip(); };
  el.setValue = (v) => { if (document.activeElement !== area && area.value !== v) { area.value = v; paintBack(); } };
  return el;
}
