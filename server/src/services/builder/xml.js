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

const XHEAD = '<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE xmeml>\n<xmeml version="4">\n';
// Trạng thái dùng chung trong một file XML: file video khai báo một lần; batch thì id clip có thêm số sequence cho khỏi trùng
const xmlState = (batch = false) => ({ seq: 0, fid: new Map(), batch });

// segs đã gộp (merge) như EDL. ctx: { FPS, cfps(c), nframes(c), width, height, samplerate, srcdir }
function sequenceXml(name, segs, leadIn, ctx, xs, uuid) {
  const { FPS, cfps, nframes, width: XW, height: XH, samplerate, srcdir } = ctx;
  xs.seq += 1;
  const q = xs.seq;
  const cid = xs.batch ? (p, n) => `${p}-${q}-${n}` : (p, n) => `${p}-${n}`;
  const { fid } = xs;
  let rec = roundHalfEven(leadIn * FPS);
  const V = [];
  const A1 = [];
  const A2 = [];
  segs.forEach(([c, s, e], idx) => {
    const n = idx + 1;
    const f = cfps(c);
    const i = toFrames(s, f);
    const o = toFrames(e, f);
    // record đổi sang fps sequence (khác EDL với clip mixed fps)
    const d = roundHalfEven(((o - i) * FPS) / f);
    const seen = fid.has(c);
    if (!seen) fid.set(c, `file-${fid.size + 1}`);
    const k = fid.get(c);
    const fe = seen
      ? `<file id="${k}"/>`
      : `<file id="${k}"><name>${escapeXml(c)}</name><pathurl>${fileUrl(srcdir, c)}</pathurl>${xrate(f)}<duration>${nframes(c)}</duration>${xtc(f)}` +
        `<media><video><samplecharacteristics>${xrate(f)}<width>${XW}</width><height>${XH}</height><anamorphic>FALSE</anamorphic>` +
        '<pixelaspectratio>square</pixelaspectratio><fielddominance>none</fielddominance></samplecharacteristics></video>' +
        `<audio><samplecharacteristics><depth>16</depth><samplerate>${samplerate}</samplerate></samplecharacteristics><channelcount>2</channelcount></audio></media></file>`;
    const base =
      `<masterclipid>masterclip-${k.slice(5)}</masterclipid><name>${escapeXml(c)}</name><enabled>TRUE</enabled><duration>${nframes(c)}</duration>${xrate(f)}` +
      `<start>${rec}</start><end>${rec + d}</end><in>${i}</in><out>${o}</out>`;
    const lk = LINKS.map(
      ([p, mt, ti]) =>
        `<link><linkclipref>${cid(p, n)}</linkclipref><mediatype>${mt}</mediatype><trackindex>${ti}</trackindex><clipindex>${n}</clipindex>` +
        `${mt === 'audio' ? '<groupindex>1</groupindex>' : ''}</link>`,
    ).join('');
    V.push(`<clipitem id="${cid('clipitem-v', n)}">${base}<alphatype>none</alphatype>${fe}${lk}</clipitem>`);
    for (const [ch, L] of [[1, A1], [2, A2]]) {
      L.push(
        `<clipitem id="${cid(`clipitem-a${ch}`, n)}" premiereChannelType="mono">${base}<file id="${k}"/>` +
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
