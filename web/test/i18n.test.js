// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { DICTS, t, setLang, getLang, onLangChange, translateTree } from '../src/lib/i18n.js';

const flatKeys = (obj, prefix = '') =>
  Object.entries(obj).flatMap(([k, v]) => (typeof v === 'object' ? flatKeys(v, `${prefix}${k}.`) : [`${prefix}${k}`]));

afterEach(() => setLang('vi'));

describe('i18n', () => {
  it('vi, ko, en có cùng bộ key', () => {
    const vi = flatKeys(DICTS.vi).sort();
    expect(flatKeys(DICTS.ko).sort()).toEqual(vi);
    expect(flatKeys(DICTS.en).sort()).toEqual(vi);
  });

  it('không có chuỗi rỗng', () => {
    for (const lang of Object.keys(DICTS)) {
      setLang(lang);
      for (const key of flatKeys(DICTS[lang])) expect(t(key).trim()).not.toBe('');
    }
  });

  it('tra key theo ngôn ngữ hiện tại và chèn biến', () => {
    expect(t('nav.library')).toBe('Thư viện');
    setLang('ko');
    expect(t('nav.library')).toBe('라이브러리');
    expect(t('ui.seconds', { n: 8 })).toBe('8초');
  });

  it('thiếu key thì fallback en, thiếu cả en thì trả về key', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    DICTS.en.__test = 'only in en';
    expect(t('__test')).toBe('only in en');
    expect(t('khong.ton.tai')).toBe('khong.ton.tai');
    delete DICTS.en.__test;
    warn.mockRestore();
  });

  it('setLang báo người nghe, đặt lang cho <html>, bỏ qua ngôn ngữ lạ', () => {
    const seen = [];
    const off = onLangChange((l) => seen.push(l));
    setLang('en');
    setLang('fr');
    off();
    expect(seen).toEqual(['en']);
    expect(getLang()).toBe('en');
    expect(document.documentElement.lang).toBe('en');
  });

  it('translateTree dịch textContent và thuộc tính', () => {
    document.body.innerHTML = '<p data-i18n="nav.queue"></p><button data-i18n-attr="aria-label:ui.close;title:ui.close"></button>';
    setLang('en');
    translateTree(document.body);
    expect(document.querySelector('p').textContent).toBe('Queue');
    expect(document.querySelector('button').getAttribute('aria-label')).toBe('Close');
    expect(document.querySelector('button').title).toBe('Close');
  });
});
