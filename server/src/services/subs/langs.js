// Ngôn ngữ sub xuất được (F18). Hàm thuần, web (Cài đặt, Wizard, hộp Xuất) dùng chung.
import { EFFORTS, MODELS } from '../jobs/claude-tasks.js';

// suffix: đuôi tên file `<tên>_<suffix>.srt` (Trace chốt 22/11/2026, ASCII cho Premiere).
// maxChars: ký tự mỗi dòng mặc định. CJK đọc nhanh hơn trên ít ký tự, dòng ngắn hơn tiếng Anh nhiều.
// script: cách ngắt dòng — 'word' theo khoảng trắng (en, ko), 'char' theo ký tự (ja, zh).
export const LANGS = {
  en: { suffix: 'EN', maxChars: 32, script: 'word', name: 'English' },
  ja: { suffix: 'JP', maxChars: 16, script: 'char', name: 'Japanese' },
  ko: { suffix: 'KR', maxChars: 18, script: 'word', name: 'Korean' },
  zh: { suffix: 'CN', maxChars: 16, script: 'char', name: 'Simplified Chinese' },
};
export const LANG_CODES = Object.keys(LANGS);
// Model + effort cho việc dịch (chọn như khối Claude của job); dịch là viết chữ theo luật nên Sonnet · low đủ
export const DEFAULT_SUBS_CLAUDE = { model: 'sonnet', effort: 'low' };
export const isSubsClaude = (v) => Boolean(v) && MODELS.includes(v.model) && EFFORTS.includes(v.effort);
export const normalizeSubsClaude = (v) => (isSubsClaude(v) ? { model: v.model, effort: v.effort } : { ...DEFAULT_SUBS_CLAUDE });
export const MAX_CHARS = { min: 8, max: 42 };

export const isLangList = (v) => Array.isArray(v) && v.every((l) => LANG_CODES.includes(l)) && new Set(v).size === v.length;
// Giữ thứ tự cố định EN · JP · KR · CN dù user bấm theo thứ tự nào
export const sortLangs = (v) => LANG_CODES.filter((l) => v.includes(l));

export const defaultMaxChars = () => Object.fromEntries(LANG_CODES.map((l) => [l, LANGS[l].maxChars]));
export function normalizeMaxChars(v) {
  const out = defaultMaxChars();
  for (const l of LANG_CODES) {
    const n = v?.[l];
    if (Number.isInteger(n) && n >= MAX_CHARS.min && n <= MAX_CHARS.max) out[l] = n;
  }
  return out;
}

const count = (text, re) => (text.match(re) ?? []).length;
const KANA = /[぀-ヿ]/gu;
const HANGUL = /[가-힯ᄀ-ᇿ]/gu;
const HAN = /[一-鿿]/gu;
const LATIN = /[A-Za-z]/g;

// Ngôn ngữ gốc của một tập theo chữ viết: kana → ja, Hangul → ko, Hán không kana → zh, còn lại → en.
// Đủ cho 4 ngôn ngữ app hỗ trợ; tiếng khác chữ Latin coi như en (vẫn dịch được, chỉ không bỏ qua lượt dịch).
export function detectLang(texts) {
  const all = texts.join(' ');
  const n = { ja: count(all, KANA), ko: count(all, HANGUL), zh: count(all, HAN), en: count(all, LATIN) };
  if (n.ko > n.ja && n.ko >= n.en * 0.3) return 'ko';
  if (n.ja > 0 && n.ja + n.zh >= n.en * 0.3) return 'ja';
  if (n.zh >= n.en * 0.3 && n.zh > 0) return 'zh';
  return 'en';
}

// Kiểm bản dịch đúng chữ viết: ja phải có kana (Hán thuần là dịch nhầm sang zh), ko có Hangul, zh có Hán không kana
export function scriptOk(lang, text) {
  if (!text.trim()) return false;
  // ja: câu Hán thuần rất ngắn (何？) vẫn hợp lệ
  if (lang === 'ja') return count(text, KANA) > 0 || (count(text, HAN) > 0 && text.length <= 4);
  if (lang === 'ko') return count(text, HANGUL) > 0;
  if (lang === 'zh') return count(text, HAN) > 0 && count(text, KANA) === 0;
  return count(text, LATIN) > 0 || /^[\p{P}\p{S}\d\s]+$/u.test(text);
}
