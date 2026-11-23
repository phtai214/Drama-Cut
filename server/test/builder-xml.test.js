// Chi tiết XML mà golden khó chỉ ra khi lệch: percent-encode, escape, <file> khai báo một lần, lead-in, mixed fps, chọn định dạng.
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { BuildError, buildPlan } from '../src/services/builder/index.js';
import { escapeXml, fileUrl, quotePath } from '../src/services/builder/xml.js';
import { hasNonAscii } from '../src/services/path-ascii.js';

const ROOT = path.resolve(import.meta.dirname, '../..');
const load = (name) => JSON.parse(fs.readFileSync(path.join(ROOT, 'fixtures/plans', name), 'utf8'));
const xmlOf = (plan, name, opts = {}) => buildPlan(plan, { baseDir: ROOT, ...opts }).files.find((f) => f.rel === `${name}/${name}.xml`)?.data;
const all = (xml, re) => [...xml.matchAll(re)].map((m) => m[1]);

describe('xml helpers', () => {
  it('percent-encodes like urllib.parse.quote(safe="/")', () => {
    expect(quotePath('/a b/(영상)[x]!~_.-')).toBe('/a%20b/%28%EC%98%81%EC%83%81%29%5Bx%5D%21~_.-');
    expect(fileUrl('/Users/t/4. 🟢GD/', '9.mp4')).toBe('file://localhost/Users/t/4.%20%F0%9F%9F%A2GD/9.mp4');
  });

  it('escapes only & < > like saxutils.escape', () => {
    expect(escapeXml(`A&B <"x">'`)).toBe(`A&amp;B &lt;"x"&gt;'`);
  });

  it('flags non-ASCII paths', () => {
    expect(hasNonAscii('/Users/t/Downloads/claude_output')).toBe(false);
    expect(hasNonAscii('/Users/t/Video(영상)')).toBe(true);
    expect(hasNonAscii(undefined)).toBe(false);
  });
});

describe('timeline xml', () => {
  const plan = load('gd_batch03.json');

  it('declares each <file> fully once, then by id', () => {
    const xml = xmlOf(plan, 'GD_B2');
    expect(all(xml, /<file id="(file-\d)"><name>/g)).toEqual(['file-1', 'file-2', 'file-3', 'file-4']);
    // 8.mp4 có 2 đoạn: đoạn sau chỉ tham chiếu id
    expect(xml.match(/<clipitem id="clipitem-v-2">.*?<\/clipitem>/)[0]).toContain('<file id="file-1"/>');
  });

  it('type C starts the first clip at round(ai_len * fps)', () => {
    expect(xmlOf(plan, 'GD_V11_E8-11').match(/<start>(\d+)<\/start>/)[1]).toBe(String(8 * 24));
  });

  it('mixed fps: source in clip frames, record converted to sequence fps', () => {
    const xml = xmlOf(load('legacy_batch02_mixedfps.json'), 'GD_V4_E3-7');
    const first = xml.match(/<clipitem id="clipitem-v-1">.*?<\/clipitem>/)[0];
    expect(first).toContain('<timebase>24</timebase><ntsc>TRUE</ntsc>');
    const [start, end, inF, outF] = ['start', 'end', 'in', 'out'].map((t) => Number(first.match(new RegExp(`<${t}>(\\d+)</${t}>`))[1]));
    expect(end - start).toBe(Math.round(((outF - inF) * 24) / (24000 / 1001)));
  });

  it('fade âm thanh 2 frame giữa điểm cắt, audio cạnh fade start/end = -1, video giữ nguyên', () => {
    const xml = xmlOf({ ...plan, afade: 2 }, 'GD_B2');
    const fades = all(xml, /<transitionitem>.*?<start>(\d+)<\/start><end>(\d+)<\/end>/g);
    expect(fades.length).toBeGreaterThan(0);
    const v2 = xml.match(/<clipitem id="clipitem-v-2">.*?<\/clipitem>/)[0];
    const recIn = Number(v2.match(/<start>(\d+)<\/start>/)[1]);
    const t = xml.match(/<transitionitem>.*?<\/transitionitem>/)[0];
    expect(t).toContain(`<start>${recIn - 1}</start><end>${recIn + 1}</end><alignment>center</alignment>`);
    expect(t).toContain('KGAudioTransCrossFade3dB');
    expect(xml.match(/<clipitem id="clipitem-a1-2"[^>]*>.*?<start>([-\d]+)<\/start>/)[1]).toBe('-1');
    expect(all(xml, /<clipitem id="clipitem-v-\d+">.*?<start>([-\d]+)<\/start>/g)).not.toContain('-1');
  });

  it('fade: mặc định tắt; bỏ khi đoạn sau bắt đầu ở frame 0 của file (không có handle)', () => {
    expect(xmlOf(plan, 'GD_B2')).not.toContain('<transitionitem>');
    const p = { ...plan, afade: 2, bodies: { ...plan.bodies, B1: [['9.mp4', 10, 20], ['8.mp4', 0, 10], ['9.mp4', 30, 40]] } };
    const xml = xmlOf(p, 'GD_B1');
    expect(xml.match(/<transitionitem>/g)).toHaveLength(2); // chỉ cắt 2→3, mỗi kênh audio một fade
  });

  it('clip realtime: in/out/rate theo frame sequence vì Premiere đọc in/out theo timebase sequence', () => {
    // Clip 24fps realtime trong sequence 60 (SWH): IN 59.5s phải là frame sequence 3570, không phải frame nguồn 1428
    const p = { ...plan, fps: [60, 1], clips: { ...plan.clips, '9.mp4': { ...plan.clips['9.mp4'], fps: [24, 1], realtime: true } } };
    p.bodies = { ...p.bodies, B1: [['9.mp4', 59.5, 77.167]] };
    const item = xmlOf(p, 'GD_B1').match(/<clipitem id="clipitem-v-1">.*?<\/clipitem>/)[0];
    expect(item).toMatch(/^<clipitem id="clipitem-v-1"><masterclipid>[^<]*<\/masterclipid><name>9\.mp4<\/name><enabled>TRUE<\/enabled><duration>\d+<\/duration><rate><timebase>60<\/timebase>/);
    expect(item).toContain('<start>0</start><end>1060</end><in>3570</in><out>4630</out>');
    // <file> vẫn khai báo fps gốc của media
    expect(item).toContain('<file id="file-1"><name>9.mp4</name>');
    expect(item.match(/<file id="file-1">.*?<rate><timebase>(\d+)<\/timebase>/)[1]).toBe('24');
  });

  it('falls back to dur × fps when frames is missing', () => {
    const p = load('gd_batch03.json');
    delete p.clips['9.mp4'].frames;
    expect(xmlOf(p, 'GD_B1')).toContain(`<duration>${Math.round(84.5 * 24)}</duration>`);
  });
});

describe('batch xml', () => {
  const batchOf = (plan) => buildPlan(plan, { baseDir: ROOT }).files.find((f) => f.rel === 'GD_All.xml').data;

  it('one bin per body holding the body master and its creatives', () => {
    const xml = batchOf(load('abc_b1_b2_single.json'));
    const bins = [...xml.matchAll(/<bin><name>([^<]+)<\/name><children>(.*?)<\/children><\/bin>/g)].map(([, name, body]) => [name, all(body, /<\/rate><name>([^<]+)<\/name><media>/g)]);
    expect(bins).toEqual([
      ['GD_B1', ['GD_B1', 'GD_V11_E5-8', 'GD_V13_E5-8']],
      ['GD_B2', ['GD_B2', 'GD_V10_E6-9', 'GD_V12_E6-9']],
    ]);
  });

  it('declares each video once and keeps ids unique across sequences', () => {
    const xml = batchOf(load('gd_batch03.json'));
    expect(all(xml, /<file id="(file-\d)"><name>/g)).toEqual(['file-1', 'file-2', 'file-3', 'file-4']);
    const ids = all(xml, /<clipitem id="([^"]+)"/g);
    expect(new Set(ids).size).toBe(ids.length);
    expect(all(xml, /<sequence id="([^"]+)"/g)).toEqual(['sequence-1', 'sequence-2', 'sequence-3', 'sequence-4']);
  });

  it('legacy plans without bodies put every sequence at the top level', () => {
    const xml = batchOf(load('legacy_batch01_24fps.json'));
    expect(xml).not.toContain('<bin>');
    expect(all(xml, /<sequence id="([^"]+)"/g)).toHaveLength(3);
  });

  it('is only written with XML', () => {
    const files = buildPlan(load('gd_batch03.json'), { baseDir: ROOT, formats: ['edl', 'srt'] }).files.map((f) => f.rel);
    expect(files).not.toContain('GD_All.xml');
  });
});

describe('formats', () => {
  const plan = load('gd_batch03.json');
  const rels = (opts) => buildPlan(plan, { baseDir: ROOT, ...opts }).files.map((f) => f.rel).filter((r) => r.startsWith('GD_B1/'));

  it('defaults to XML + SRT, EDL only when plan.edl', () => {
    expect(rels()).toEqual(['GD_B1/GD_B1.xml', 'GD_B1/GD_B1.srt']);
    expect(rels({ formats: ['edl', 'srt'] })).toEqual(['GD_B1/GD_B1.edl', 'GD_B1/GD_B1.srt']);
    expect(rels({ formats: ['xml'] })).toEqual(['GD_B1/GD_B1.xml']);
  });

  it('always writes CutPlan and Report', () => {
    const files = buildPlan(plan, { baseDir: ROOT, formats: ['edl'] }).files.map((f) => f.rel);
    expect(files).toContain('_Docs/GD_CutPlan.md');
    expect(files).toContain('_Docs/GD_Report.csv');
  });

  it('XML needs srcdir; EDL alone does not', () => {
    const p = load('gd_batch03.json');
    delete p.srcdir;
    expect(() => buildPlan(p, { baseDir: ROOT })).toThrow(BuildError);
    expect(() => buildPlan(p, { baseDir: ROOT, formats: ['edl', 'srt'] })).not.toThrow();
  });

  it('warns when srcdir/outdir has non-ASCII characters', () => {
    expect(buildPlan(plan, { baseDir: ROOT }).warnings).toEqual(['non-ascii-path']);
    expect(buildPlan({ ...plan, srcdir: '/Users/t/Videos/GD' }, { baseDir: ROOT }).warnings).toEqual([]);
  });
});
