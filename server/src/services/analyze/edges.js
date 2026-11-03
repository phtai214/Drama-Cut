// Đầu/đuôi tập: đứng hình, màn đen, lặng ở 4s đầu và 8s cuối → headIn/tailOut đề xuất (docs/02 episodes/Ex.json).
// Chỉ đọc hai cửa sổ ngắn nên rẻ. Không bao giờ đề xuất cắt vào câu thoại: kẹp theo cue đầu/cuối.
import { runTool, FFMPEG_HEAD, THREADS } from '../tool-run.js';

export const EDGE_PARAMS = { head: 4, tail: 8, freeze: 'n=0.003:d=0.4', black: 'd=0.1:pix_th=0.10', silence: 'noise=-38dB:d=0.7' };
// Hai khoảng cách nhau ít hơn mức này coi như liền (1 frame ở 24 fps)
const GAP = 0.05;
const r3 = (x) => Math.round(x * 1000) / 1000;

export function edgeArgs(input, ss, t) {
  return [
    ...FFMPEG_HEAD, '-ss', ss.toFixed(3), '-t', t.toFixed(3), '-i', input,
    '-map', '0:v:0', '-map', '0:a:0?',
    '-vf', `freezedetect=${EDGE_PARAMS.freeze},blackdetect=${EDGE_PARAMS.black}`,
    '-af', `silencedetect=${EDGE_PARAMS.silence}`,
    ...THREADS, '-f', 'null', '-',
  ];
}

// Log ffmpeg → { freeze, black, silence } dạng [[a, b]], cộng offset (-ss đặt mốc về 0). Khoảng chưa đóng kéo tới `end`.
export function parseDetect(stderr, offset, end) {
  const out = { freeze: [], black: [], silence: [] };
  const open = {};
  const num = (re, line) => Number(re.exec(line)?.[1]);
  for (const line of String(stderr).split('\n')) {
    if (line.includes('black_start:')) {
      out.black.push([num(/black_start:([\d.]+)/, line) + offset, num(/black_end:([\d.]+)/, line) + offset]);
    } else if (line.includes('freeze_start:')) open.freeze = num(/freeze_start: ([\d.]+)/, line) + offset;
    else if (line.includes('freeze_end:') && open.freeze != null) {
      out.freeze.push([open.freeze, num(/freeze_end: ([\d.]+)/, line) + offset]);
      open.freeze = null;
    } else if (line.includes('silence_start:')) open.silence = num(/silence_start: (-?[\d.]+)/, line) + offset;
    else if (line.includes('silence_end:') && open.silence != null) {
      out.silence.push([open.silence, num(/silence_end: ([\d.]+)/, line) + offset]);
      open.silence = null;
    }
  }
  if (open.freeze != null) out.freeze.push([open.freeze, end]);
  if (open.silence != null) out.silence.push([open.silence, end]);
  for (const k of Object.keys(out)) out[k] = out[k].map(([a, b]) => [r3(Math.max(0, a)), r3(Math.min(end, b))]).filter(([a, b]) => b > a);
  return out;
}

// Gộp mọi khoảng "chết" rồi lấy đoạn liền chạm mép đầu (→ headIn) và mép cuối (→ tailOut)
export function suggestTrim({ freeze, black, silence }, dur, cues = []) {
  const dead = [...freeze, ...black, ...silence].sort((p, q) => p[0] - q[0]);
  let headIn = 0;
  for (const [a, b] of dead) if (a <= headIn + GAP && b > headIn) headIn = b;
  let tailOut = dur;
  for (const [a, b] of [...dead].sort((p, q) => q[1] - p[1])) if (b >= tailOut - GAP && a < tailOut) tailOut = a;
  // Không cắt ngang câu thoại
  if (cues.length) {
    headIn = Math.min(headIn, cues[0].s);
    tailOut = Math.max(tailOut, cues.at(-1).e);
  }
  if (tailOut <= headIn) return { headIn: 0, tailOut: r3(dur) };
  return { headIn: r3(headIn), tailOut: r3(Math.min(dur, tailOut)) };
}

const merge = (a, b) => Object.fromEntries(Object.keys(a).map((k) => [k, [...a[k], ...b[k]]]));

export async function detectEdges(input, dur, { run = runTool, signal, onPct = () => {}, cues } = {}) {
  const { head, tail } = EDGE_PARAMS;
  const ss = Math.max(0, dur - tail);
  let found;
  if (ss <= head) {
    // Tập ngắn: hai cửa sổ chồng nhau, đọc cả tập một lần
    found = parseDetect((await run('ffmpeg', edgeArgs(input, 0, dur), { signal })).stderr, 0, dur);
  } else {
    const h = await run('ffmpeg', edgeArgs(input, 0, head), { signal });
    onPct(0.5);
    const tl = await run('ffmpeg', edgeArgs(input, ss, dur - ss), { signal });
    found = merge(parseDetect(h.stderr, 0, head), parseDetect(tl.stderr, ss, dur));
  }
  return { ...suggestTrim(found, dur, cues), ...found };
}
