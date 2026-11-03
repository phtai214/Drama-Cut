// Điểm đổi shot (giây) bằng bộ lọc scene của ffmpeg, ngưỡng 0.3 (docs/02). Thu nhỏ trước khi so để đọc nhanh hơn
// nhiều mà vẫn bắt được cắt cảnh; showinfo in pts_time của từng frame được chọn.
import { runTool, FFMPEG_HEAD, THREADS } from '../tool-run.js';

export const SCENE_THRESHOLD = 0.3;

export const sceneArgs = (input) => [
  ...FFMPEG_HEAD, '-i', input, '-an',
  '-vf', `scale=144:256,select='gt(scene,${SCENE_THRESHOLD})',showinfo`,
  ...THREADS, '-progress', 'pipe:1', '-f', 'null', '-',
];

export function parseScenes(stderr) {
  const out = [];
  for (const m of String(stderr).matchAll(/Parsed_showinfo.*?pts_time:\s*([\d.]+)/g)) out.push(Math.round(Number(m[1]) * 1000) / 1000);
  return out;
}

export async function detectScenes(input, dur, { run = runTool, signal, onPct } = {}) {
  const { stderr } = await run('ffmpeg', sceneArgs(input), { signal, onPct, dur });
  return parseScenes(stderr);
}
