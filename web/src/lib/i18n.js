// Đa ngôn ngữ: đổi ngay không reload. Thiếu key → fallback en, cảnh báo khi dev.
import vi from '../i18n/vi.json';
import ko from '../i18n/ko.json';
import en from '../i18n/en.json';

export const DICTS = { vi, ko, en };
const FALLBACK = 'en';

let lang = 'vi';
const listeners = new Set();
const warned = new Set();

const lookup = (dict, key) => key.split('.').reduce((node, part) => (node == null ? undefined : node[part]), dict);

export function t(key, vars) {
  let text = lookup(DICTS[lang], key);
  if (typeof text !== 'string') {
    text = lookup(DICTS[FALLBACK], key);
    if (import.meta.env?.DEV && !warned.has(`${lang}:${key}`)) {
      warned.add(`${lang}:${key}`);
      console.warn(`[i18n] thiếu key "${key}" trong ${lang}`);
    }
    if (typeof text !== 'string') return key;
  }
  if (!vars) return text;
  return text.replace(/\{(\w+)\}/g, (m, name) => (name in vars ? String(vars[name]) : m));
}

export const getLang = () => lang;

export function setLang(next) {
  if (!DICTS[next] || next === lang) return;
  lang = next;
  document.documentElement.lang = next;
  listeners.forEach((fn) => fn(next));
}

export function onLangChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

// Gắn chữ qua thuộc tính để đổi ngôn ngữ không phải dựng lại DOM:
// data-i18n="key" (+ data-i18n-vars JSON), data-i18n-attr="aria-label:key;title:key"
export function translateTree(root) {
  root.querySelectorAll('[data-i18n]').forEach((el) => {
    el.textContent = t(el.dataset.i18n, el.dataset.i18nVars ? JSON.parse(el.dataset.i18nVars) : undefined);
  });
  root.querySelectorAll('[data-i18n-attr]').forEach((el) => {
    for (const pair of el.dataset.i18nAttr.split(';')) {
      const [attr, key] = pair.split(':');
      el.setAttribute(attr, t(key));
    }
  });
}
