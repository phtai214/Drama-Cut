// Cảnh báo từng tập + fps số đông + SRT thừa. Chạy lại mỗi lần quét hoặc user sửa map,
// nên chỉ dựa trên dữ liệu đã có trong series (không đọc đĩa).
import { parseEpisodeName } from './labels.js';
import { srtFits } from './pair-srt.js';

export const WARNINGS = ['unlabeled', 'dup-number', 'probe-failed', 'no-srt', 'name-mismatch', 'srt-too-long', 'fps-differs', 'fps-realtime'];

export const fpsKey = (fps) => (fps ? `${fps[0]}/${fps[1]}` : null);

// Lệch fps lớn (50/60 trong sequence 24/25/30, 25 trong 30, hoặc ngược lại): builder dựng theo thời gian thật, user
// không Interpret. Trước 19/12/2026 ngưỡng 1.5 nên 25 trong sequence 30 bị Interpret → chạy nhanh 20% (Bound by the
// Blood Pendant: 8/30 tập 25 fps). Lệch nhỏ (23.976 so với 24, ~0.1%) vẫn Interpret như cũ.
export const REALTIME_RATIO = 1.1;
// Cả hai chiều: 50/60 trong sequence 24, hoặc 24/30 trong sequence 60 (SWH: số đông tập 60fps, tập đầu 24fps)
export const isRealtimeFps = (fps, seqFps) => {
  if (!fps || !seqFps) return false;
  const [a, b] = [fps[0] / fps[1], seqFps[0] / seqFps[1]];
  return Math.max(a, b) > REALTIME_RATIO * Math.min(a, b);
};

// fps nhiều tập nhất; hòa thì lấy fps của tập xuất hiện trước
export function majorityFps(episodes) {
  const count = new Map();
  for (const ep of episodes) {
    const k = fpsKey(ep.fps);
    if (k) count.set(k, (count.get(k) ?? 0) + 1);
  }
  let best = null;
  for (const [k, n] of count) if (!best || n > best[1]) best = [k, n];
  return best ? best[0].split('/').map(Number) : null;
}

export function applyWarnings(series) {
  const { episodes, srtFiles } = series;
  const seqFps = majorityFps(episodes);
  const labels = new Map();
  episodes.forEach((ep) => ep.label && labels.set(ep.label, (labels.get(ep.label) ?? 0) + 1));
  const srtByFile = new Map(srtFiles.map((s) => [s.file, s]));
  const burned = series.subSource === 'burned';

  for (const ep of episodes) {
    const warn = [];
    if (!ep.label) warn.push('unlabeled');
    else if (labels.get(ep.label) > 1) warn.push('dup-number');
    if (ep.probeError) warn.push('probe-failed');
    // F20: phim sub cứng không cần SRT (thoại đọc bằng OCR)
    if (burned) {
      // SRT ghép được cũng không dùng: cả phim đọc sub trên hình
    } else if (!ep.srt) warn.push('no-srt');
    else {
      // Lệch theo nhãn đọc từ tên (2_A ↔ 2_2.srt), không theo chữ (2_ ↔ 2_0.srt cùng là E2)
      if (parseEpisodeName(ep.srt)?.label !== ep.label) warn.push('name-mismatch');
      const srt = srtByFile.get(ep.srt);
      if (srt && !srtFits(ep, srt)) warn.push('srt-too-long');
    }
    ep.realtime = isRealtimeFps(ep.fps, seqFps);
    if (ep.realtime) warn.push('fps-realtime');
    else if (seqFps && ep.fps && fpsKey(ep.fps) !== fpsKey(seqFps)) warn.push('fps-differs');
    ep.warn = warn;
    // Phim sub cứng: giữ 'ocr' khi pipeline đã đọc xong; phim thường: theo SRT ghép được
    ep.status = { ...ep.status, transcript: burned ? (ep.status?.transcript === 'ocr' ? 'ocr' : null) : ep.srt ? 'srt' : null };
  }

  const used = new Set(episodes.map((ep) => ep.srt).filter(Boolean));
  series.seqFps = seqFps;
  series.orphanSrts = srtFiles.map((s) => s.file).filter((f) => !used.has(f));
  return series;
}
