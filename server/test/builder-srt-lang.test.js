// F18: ngắt dòng ja/zh/ko + builder xuất <tên>_<EN|JP|KR|CN>.srt cùng mốc thời gian với SRT gốc.
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildPlan } from '../src/services/builder/index.js';
import { parseSrt } from '../src/services/builder/srt.js';
import { twoLinesChars, wrapChars, wrapLang } from '../src/services/builder/srt-lang.js';
import { detectLang, normalizeMaxChars, scriptOk, sortLangs } from '../src/services/subs/langs.js';

const ROOT = path.resolve(import.meta.dirname, '../..');
const len = (s) => Array.from(s).length;
const lines = (cues) => cues.flatMap(([, , t]) => t.split('\n'));

describe('ngắt dòng theo ký tự (ja/zh)', () => {
  it('câu ngắn giữ một dòng', () => {
    expect(wrapChars(1, 2, '你以为我是拜金女？', 16)).toEqual([[1, 2, '你以为我是拜金女？']]);
  });

  it('hai dòng: ngắt sau dấu câu, không dấu câu đầu dòng, ≤ 16 ký tự', () => {
    const [[, , t]] = wrapChars(0, 3, '你以为我是为了钱才嫁给你的吗？我根本不在乎你的钱。', 16);
    const [a, b] = t.split('\n');
    expect(a).toBe('你以为我是为了钱才嫁给你的吗？');
    expect(len(a)).toBeLessThanOrEqual(16);
    expect(len(b)).toBeLessThanOrEqual(16);
  });

  it('tiếng Nhật: không mở dòng bằng 、。っー, không dòng < 3 ký tự', () => {
    for (const text of ['お金のために結婚したと思ってるの？あなたのお金なんて興味ないわ。', 'ちょっと待って、それは違うんだよ、聞いてくれ']) {
      for (const l of lines(wrapChars(0, 4, text, 16))) {
        expect(len(l)).toBeLessThanOrEqual(16);
        expect(len(l)).toBeGreaterThanOrEqual(3);
        expect('、。っーゃ？！').not.toContain(l[0]);
      }
    }
  });

  it('không cắt giữa tên Latin', () => {
    const cs = Array.from('我告诉你Ethan她根本就不是那种人');
    const [a] = twoLinesChars(cs, 16);
    expect(a.endsWith('Eth')).toBe(false);
  });

  it('câu dài hơn 2 dòng tách cue, thời lượng chia theo ký tự, liền nhau', () => {
    const text = '我早就知道你会这么说，可是你从来没有问过我想要什么，你只在乎你自己的面子和你家族的名声。';
    const cues = wrapChars(10, 16, text, 12);
    expect(cues.length).toBeGreaterThan(1);
    expect(cues[0][0]).toBe(10);
    expect(cues.at(-1)[1]).toBeCloseTo(16, 6);
    for (let i = 1; i < cues.length; i++) expect(cues[i][0]).toBeCloseTo(cues[i - 1][1], 6);
    for (const l of lines(cues)) expect(len(l)).toBeLessThanOrEqual(12);
  });

  it('câu thật Gold Digger: không mở dòng bằng trợ từ (ja) hay danh từ phụ thuộc (ko)', () => {
    expect(wrapLang(0, 3, 'アレクサンダー様ご本人が夕食にいらっしゃる、', 'ja')[0][2]).toBe('アレクサンダー様ご本人が\n夕食にいらっしゃる、');
    expect(wrapLang(0, 3, '크루즈선에서 일하는 게 꿈이었는데…', 'ko', 12)[0][2]).toBe('크루즈선에서\n일하는 게 꿈이었는데…');
  });

  it('tiếng Hàn ngắt theo khoảng trắng, ≤ 18 ký tự/dòng', () => {
    const [[, , t]] = wrapLang(0, 3, '내가 돈 때문에 너랑 결혼했다고 생각해? 난 네 돈 따위 관심 없어.', 'ko');
    for (const l of t.split('\n')) expect(len(l)).toBeLessThanOrEqual(18);
    expect(t.split('\n')).toHaveLength(2);
  });
});

describe('ngôn ngữ', () => {
  it('nhận ngôn ngữ gốc theo chữ viết', () => {
    expect(detectLang(['You think I married you for money?'])).toBe('en');
    expect(detectLang(['돈 때문에 결혼했다고?'])).toBe('ko');
    expect(detectLang(['お金のために結婚したの？'])).toBe('ja');
    expect(detectLang(['你以为我是拜金女？'])).toBe('zh');
  });

  it('kiểm chữ viết bản dịch', () => {
    expect(scriptOk('ja', '何？')).toBe(true);
    expect(scriptOk('ja', '你以为我是拜金女')).toBe(false);
    expect(scriptOk('zh', 'お金')).toBe(false);
    expect(scriptOk('ko', 'Money')).toBe(false);
    expect(scriptOk('ko', '')).toBe(false);
  });

  it('thứ tự cố định, ký tự/dòng ngoài khoảng về mặc định', () => {
    expect(sortLangs(['zh', 'en', 'ko'])).toEqual(['en', 'ko', 'zh']);
    expect(normalizeMaxChars({ ja: 14, zh: 99 })).toEqual({ en: 32, ja: 14, ko: 18, zh: 16 });
  });
});

describe('builder xuất sub dịch', () => {
  const plan = JSON.parse(fs.readFileSync(path.join(ROOT, 'fixtures/plans/gd_batch03.json'), 'utf8'));
  const base = buildPlan(plan, { baseDir: ROOT });
  // Bản "dịch" giả: cùng mốc thời gian, chữ đánh dấu để soát vị trí
  const cues = Object.fromEntries(Object.entries(plan.clips).filter(([, v]) => v.srt)
    .map(([c, v]) => [c, parseSrt(fs.readFileSync(path.join(ROOT, v.srt), 'utf8')).map(([s, e], i) => [s, e, `第${i}句台词`])]));
  const withSubs = buildPlan(plan, { baseDir: ROOT, subs: [{ lang: 'zh', maxChars: 16, cues }] });

  it('không truyền subs thì giữ nguyên từng file (golden), có subs thì chỉ thêm file _CN.srt', () => {
    const extra = withSubs.files.filter((f) => !base.files.some((b) => b.rel === f.rel));
    expect(extra.length).toBeGreaterThan(0);
    expect(extra.every((f) => f.rel.endsWith('_CN.srt'))).toBe(true);
    for (const f of base.files) {
      if (f.rel.endsWith('.xml')) continue;
      expect(withSubs.files.find((x) => x.rel === f.rel).data).toBe(f.data);
    }
  });

  it('mốc thời gian sub dịch trùng sub gốc từng cue', () => {
    const name = plan.outputs[0].name;
    const orig = parseSrt(withSubs.files.find((f) => f.rel === `${name}/${name}.srt`).data);
    const zh = parseSrt(withSubs.files.find((f) => f.rel === `${name}/${name}_CN.srt`).data);
    expect(zh.length).toBeGreaterThan(0);
    expect(zh.map(([s, e]) => [s, e])).toEqual(orig.map(([s, e]) => [s, e]));
  });
});
