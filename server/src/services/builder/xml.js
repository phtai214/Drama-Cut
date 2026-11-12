// Premiere XML (FCP7 xmeml v4, bố cục giống Premiere tự xuất), port write_xml của engine-reference/build_cuts.py.
// Premiere 26.5 import XML giữ đúng <in>/<out>; EDL thì clip chạy từ đầu file (docs/features/F03b).
import { randomUUID } from 'node:crypto';
import { roundHalfEven, toFrames } from './timecode.js';

// xml.sax.saxutils.escape: chỉ & < >
export const escapeXml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// urllib.parse.quote(p, safe="/"): giữ A-Z a-z 0-9 _ . - ~ /, còn lại percent-encode theo byte UTF-8
export const quotePath = (p) =>
  Array.from(new TextEncoder().encode(p), (b) => {
    const ch = String.fromCharCode(b);
    return /[A-Za-z0-9_.\-~/]/.test(ch) ? ch : `%${b.toString(16).toUpperCase().padStart(2, '0')}`;
  }).join('');

// os.path.join(srcdir, clip)
const joinPath = (dir, file) => (dir.endsWith('/') ? dir + file : `${dir}/${file}`);
export const fileUrl = (srcdir, clip) => `file://localhost${quotePath(joinPath(srcdir, clip))}`;

const xrate = (f) => `<rate><timebase>${roundHalfEven(f)}</timebase><ntsc>${Math.abs(f - roundHalfEven(f)) > 0.001 ? 'TRUE' : 'FALSE'}</ntsc></rate>`;
const xtc = (f) => `<timecode>${xrate(f)}<string>00:00:00:00</string><frame>0</frame><displayformat>NDF</displayformat></timecode>`;

const LINKS = [['clipitem-v', 'video', 1], ['clipitem-a1', 'audio', 1], ['clipitem-a2', 'audio', 2]];

// Fade âm thanh ở mỗi điểm cắt (plan.afade frame sequence) cho khỏi tiếng "bụp" khi chuyển đoạn. Mặc định 0 = tắt:
// lần xuất thật đầu (SWH 12/11/2026) Premiere đặt sai clip quanh audio start/end -1.
// Fade đặt giữa điểm cắt nên hai bên cần media thừa (handle): mép file hoặc đoạn quá ngắn thì bỏ, như build_cuts.py.
function audioFades(segs, { FPS, cfps, nframes, afade: AF = 0 }) {
  const res = new Set();
  if (AF <= 0) return res;
  const half = Math.floor(AF / 2);
  const len = ([c, s, e]) => roundHalfEven(((toFrames(e, cfps(c)) - toFrames(s, cfps(c))) * FPS) / cfps(c));
  for (let n = 1; n < segs.length; n += 1) {
    const [c, , e] = segs[n - 1];
    const [c2, s2] = segs[n];
    const tail = nframes(c) - toFrames(e, cfps(c)) >= Math.ceil(((AF - half) * cfps(c)) / FPS);
    const head = toFrames(s2, cfps(c2)) >= Math.ceil((half * cfps(c2)) / FPS);
    if (tail && head && len(segs[n - 1]) >= AF && len(segs[n]) >= AF) res.add(n);
  }
  return res;
}

const xfade = (at, FPS, AF) =>
  `<transitionitem>${xrate(FPS)}<start>${at - Math.floor(AF / 2)}</start><end>${at + AF - Math.floor(AF / 2)}</end><alignment>center</alignment>` +
  '<effect><name>Cross Fade (+3dB)</name><effectid>KGAudioTransCrossFade3dB</effectid><effecttype>transition</effecttype>' +
  '<mediatype>audio</mediatype></effect></transitionitem>';

const XHEAD = '<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE xmeml>\n<xmeml version="4">\n';
// Trạng thái dùng chung trong một file XML: file video khai báo một lần; batch thì id clip có thêm số sequence cho khỏi trùng
const xmlState = (batch = false) => ({ seq: 0, fid: new Map(), batch });

// segs đã gộp (merge) như EDL. ctx: { FPS, cfps(c), nframes(c), width, height, samplerate, srcdir }
function sequenceXml(name, segs, leadIn, ctx, xs, uuid) {
  const { FPS, cfps, nframes, width: XW, height: XH, samplerate, srcdir, realtime = () => false } = ctx;
  xs.seq += 1;
  const q = xs.seq;
  const cid = xs.batch ? (p, n) => `${p}-${q}-${n}` : (p, n) => `${p}-${n}`;
  const { fid } = xs;
  let rec = roundHalfEven(leadIn * FPS);
  const V = [];
  const A1 = [];
  const A2 = [];
  const fades = audioFades(segs, ctx);
  segs.forEach(([c, s, e], idx) => {
    const n = idx + 1;
    const f = cfps(c);
    const i = toFrames(s, f);
    const o = toFrames(e, f);
    // record đổi sang fps sequence (khác EDL với clip mixed fps)
    const d = roundHalfEven(((o - i) * FPS) / f);
    // Premiere đọc in/out của clipitem theo timebase của SEQUENCE (SWH 12/11/2026: clip 24fps trong sequence 60 mở ở
    // 1428/60s thay vì 1428/24s). Clip realtime: in/out/rate/duration ghi theo frame sequence. Clip Interpret (23.976 so
    // với 24) giữ frame nguồn vì sau Interpret frame nguồn k = frame sequence k.
    const rt = Boolean(realtime(c));
    const ci = rt ? roundHalfEven((i * FPS) / f) : i;
    const [co, cr, cdur] = rt ? [ci + d, FPS, roundHalfEven((nframes(c) * FPS) / f)] : [o, f, nframes(c)];
    const seen = fid.has(c);
    if (!seen) fid.set(c, `file-${fid.size + 1}`);
    const k = fid.get(c);
    const fe = seen
      ? `<file id="${k}"/>`
      : `<file id="${k}"><name>${escapeXml(c)}</name><pathurl>${fileUrl(srcdir, c)}</pathurl>${xrate(f)}<duration>${nframes(c)}</duration>${xtc(f)}` +
        `<media><video><samplecharacteristics>${xrate(f)}<width>${XW}</width><height>${XH}</height><anamorphic>FALSE</anamorphic>` +
        '<pixelaspectratio>square</pixelaspectratio><fielddominance>none</fielddominance></samplecharacteristics></video>' +
        `<audio><samplecharacteristics><depth>16</depth><samplerate>${samplerate}</samplerate></samplecharacteristics><channelcount>2</channelcount></audio></media></file>`;
    const item = (st, en) =>
      `<masterclipid>masterclip-${k.slice(5)}</masterclipid><name>${escapeXml(c)}</name><enabled>TRUE</enabled><duration>${cdur}</duration>${xrate(cr)}` +
      `<start>${st}</start><end>${en}</end><in>${ci}</in><out>${co}</out>`;
    const base = item(rec, rec + d);
    const lk = LINKS.map(
      ([p, mt, ti]) =>
        `<link><linkclipref>${cid(p, n)}</linkclipref><mediatype>${mt}</mediatype><trackindex>${ti}</trackindex><clipindex>${n}</clipindex>` +
        `${mt === 'audio' ? '<groupindex>1</groupindex>' : ''}</link>`,
    ).join('');
    V.push(`<clipitem id="${cid('clipitem-v', n)}">${base}<alphatype>none</alphatype>${fe}${lk}</clipitem>`);
    // Audio cạnh fade: start/end = -1 (xmeml FCP7: mép đó do transition quyết định)
    const abase = item(fades.has(n - 1) ? -1 : rec, fades.has(n) ? -1 : rec + d);
    for (const [ch, L] of [[1, A1], [2, A2]]) {
      if (fades.has(n - 1)) L.push(xfade(rec, FPS, ctx.afade));
      L.push(
        `<clipitem id="${cid(`clipitem-a${ch}`, n)}" premiereChannelType="mono">${abase}<file id="${k}"/>` +
          `<sourcetrack><mediatype>audio</mediatype><trackindex>${ch}</trackindex></sourcetrack>${lk}</clipitem>`,
      );
    }
    rec += d;
  });
  const sr = xrate(FPS);
  const trk = (items, extra = '') => `<track${extra}>${items.join('')}<enabled>TRUE</enabled><locked>FALSE</locked></track>`;
  const st = (i) => ` PannerIsInverted="true" premiereTrackType="Stereo" currentExplodedTrackIndex="${i}" totalExplodedTrackCount="2"`;
  return (
    `<sequence id="sequence-${q}"><uuid>${uuid}</uuid><duration>${rec}</duration>${sr}<name>${escapeXml(name)}</name>` +
    `<media><video><format><samplecharacteristics>${sr}<codec><name>Apple ProRes 422</name></codec><width>${XW}</width><height>${XH}</height>` +
    '<anamorphic>FALSE</anamorphic><pixelaspectratio>square</pixelaspectratio><fielddominance>none</fielddominance><colordepth>24</colordepth>' +
    `</samplecharacteristics></format>${trk(V)}</video>` +
    '<audio><numOutputChannels>2</numOutputChannels><format><samplecharacteristics><depth>16</depth><samplerate>48000</samplerate></samplecharacteristics></format>' +
    '<outputs><group><index>1</index><numchannels>1</numchannels><downmix>0</downmix><channel><index>1</index></channel></group>' +
    '<group><index>2</index><numchannels>1</numchannels><downmix>0</downmix><channel><index>2</index></channel></group></outputs>' +
    `${trk(A1, st(0))}${trk(A2, st(1))}</audio></media>${xtc(FPS)}</sequence>`
  );
}

export const timelineXml = (name, segs, leadIn, ctx, uuid = randomUUID()) =>
  `${XHEAD}${sequenceXml(name, segs, leadIn, ctx, xmlState(), uuid)}\n</xmeml>\n`;

// Cả batch một file: mỗi body một bin (body chung + các creative dùng nó), creative không có body để ngoài.
// groups: [{ bin: tên | null, timelines: [{ name, segs, leadIn }] }]
export function batchXml(show, groups, ctx, newUuid = randomUUID) {
  const xs = xmlState(true);
  const kids = groups.map(({ bin, timelines }) => {
    const seqs = timelines.map((t) => sequenceXml(t.name, t.segs, t.leadIn, ctx, xs, newUuid())).join('');
    return bin ? `<bin><name>${escapeXml(bin)}</name><children>${seqs}</children></bin>` : seqs;
  });
  return `${XHEAD}<project><name>${escapeXml(show)}_All</name><children>${kids.join('')}</children></project>\n</xmeml>\n`;
}
