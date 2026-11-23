// Một lượt Claude dịch một nhóm câu sang mọi ngôn ngữ đích cùng lúc (F18). Hàm thuần dựng prompt + đọc kết quả;
// translateBatch gọi runner. Câu vào/ra là mảng cùng thứ tự (không id, không mốc thời gian): ít token nhất, và mốc
// thời gian giữ nguyên ở phía builder nên Claude không thể làm lệch sub.
import { scriptOk } from './langs.js';

const NAMES = { en: 'English', ja: 'Japanese', ko: 'Korean', zh: 'Simplified Chinese' };
// Câu chỉ có dấu/ký hiệu/số ("...", "♪", "100!") giữ nguyên, không cần Claude
export const isSymbolOnly = (t) => /^[\p{P}\p{S}\d\s]*$/u.test(t);

export function buildPrompt({ title, source, targets, lines, glossary }) {
  const shape = targets.map((l) => `"${l}":[${lines.length} strings]`).join(',');
  return [
    `Translate subtitles of the short drama "${title}" (vertical video ads). Source language: ${NAMES[source]}.`,
    `Targets: ${targets.map((l) => `${NAMES[l]} (${l})`).join(', ')}.`,
    'Rules:',
    '- Natural spoken dialogue a native viewer would say, same emotion and tone, short like real subtitles. No notes.',
    `- Exactly ${lines.length} output lines per language, same order. Never merge, split, skip or reorder lines.`,
    '- Keep character names and terms consistent with the glossary; add new names/terms you meet to "glossary".',
    '- Chinese is Simplified only. Japanese uses a natural kana/kanji mix. Keep ♪ and sound tags like [sighs] (translated).',
    `Reply with ONLY one JSON object, no code fence: {${shape},"glossary":{"<source term>":{${targets.map((l) => `"${l}":".."`).join(',')}}}}`,
    `Glossary so far: ${JSON.stringify(glossary ?? {})}`,
    `Lines (${lines.length}):`,
    ...lines.map((t, i) => `${i + 1}|${t}`),
  ].join('\n');
}

// Lượt sửa: chỉ gửi các câu lỗi, kèm số thứ tự gốc
export function buildFixPrompt({ title, source, bad, glossary }) {
  const targets = Object.keys(bad);
  return [
    `Some subtitle translations for "${title}" (source ${NAMES[source]}) were missing or in the wrong script. Translate only these lines again.`,
    '- Chinese is Simplified only. Japanese must use kana/kanji. Korean must use Hangul. Natural spoken subtitles.',
    `Reply with ONLY JSON: {${targets.map((l) => `"${l}":{"<line no>":".."}`).join(',')}}`,
    `Glossary: ${JSON.stringify(glossary ?? {})}`,
    ...targets.flatMap((l) => [`${l}:`, ...bad[l].map(({ i, t }) => `${i + 1}|${t}`)]),
  ].join('\n');
}

// Lấy object JSON đầu tiên trong câu trả lời (Claude đôi khi vẫn bọc ```json)
export function parseJson(text) {
  const a = text.indexOf('{');
  const b = text.lastIndexOf('}');
  if (a < 0 || b <= a) throw Object.assign(new Error('Claude không trả JSON'), { code: 'SUBS_BAD_JSON' });
  try {
    return JSON.parse(text.slice(a, b + 1));
  } catch {
    throw Object.assign(new Error('JSON dịch sub hỏng'), { code: 'SUBS_BAD_JSON' });
  }
}

const clean = (s) => (typeof s === 'string' ? s.replace(/\s*\n\s*/g, ' ').trim() : '');

// Kết quả lượt dịch → { out: { lang: [text] }, bad: { lang: [{ i, t }] } }; câu ký hiệu giữ bản gốc
export function checkResult(json, { lines, targets }) {
  const out = {};
  const bad = {};
  for (const l of targets) {
    const arr = Array.isArray(json[l]) && json[l].length === lines.length ? json[l].map(clean) : [];
    out[l] = lines.map((src, i) => (isSymbolOnly(src) ? src : arr[i] ?? ''));
    const wrong = lines.map((t, i) => ({ i, t })).filter(({ i, t }) => !isSymbolOnly(t) && !scriptOk(l, out[l][i]));
    if (wrong.length) bad[l] = wrong;
  }
  return { out, bad };
}

// Ghép kết quả lượt sửa vào; câu vẫn lỗi chữ viết nhưng có chữ thì giữ (vd. tên riêng đứng một mình), rỗng thì báo
export function applyFix(out, bad, json) {
  const missing = [];
  for (const [l, list] of Object.entries(bad)) {
    for (const { i } of list) {
      const t = clean(json?.[l]?.[String(i + 1)]);
      if (t) out[l][i] = t;
      if (!out[l][i]) missing.push(`${l}#${i + 1}`);
    }
  }
  return missing;
}

const usageOf = (r) => ({ input: r.usage?.input ?? 0, output: r.usage?.output ?? 0, cacheRead: r.usage?.cacheRead ?? 0, costUsd: r.costUsd ?? 0 });

// → { out: { lang: [text] }, glossary, usage[] }. run = runner.run đã gắn model/effort/timeout
export async function translateBatch({ run, title, source, targets, lines, glossary }) {
  const usage = [];
  const ask = async (prompt) => {
    const { result } = await run(prompt);
    usage.push(usageOf(result));
    if (!result.ok) throw Object.assign(new Error(result.text || 'Claude lỗi'), { code: result.auth ? 'CLAUDE_LOGIN' : 'CLAUDE_FAILED' });
    return parseJson(result.text);
  };
  const json = await ask(buildPrompt({ title, source, targets, lines, glossary }));
  const { out, bad } = checkResult(json, { lines, targets });
  const nextGlossary = { ...glossary, ...(json.glossary && typeof json.glossary === 'object' ? json.glossary : {}) };
  if (Object.keys(bad).length) {
    const missing = applyFix(out, bad, await ask(buildFixPrompt({ title, source, bad, glossary: nextGlossary })));
    if (missing.length) throw Object.assign(new Error(`Thiếu bản dịch: ${missing.slice(0, 5).join(', ')}`), { code: 'SUBS_INCOMPLETE' });
  }
  return { out, glossary: nextGlossary, usage };
}
