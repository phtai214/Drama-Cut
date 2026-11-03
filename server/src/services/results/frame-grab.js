// Ảnh đúng một frame của clip (Inspector: frame IN và OUT), 270 px ngang, cache trong .dramacut/frames/.
import fs from 'node:fs/promises';
import path from 'node:path';
import { runTool } from '../tool-run.js';

export const FRAME_WIDTH = 270;

export function createFrameGrab({ ffmpeg = 'ffmpeg', run = runTool } = {}) {
  const pending = new Map();
  // f: số frame theo fps gốc của clip (cfps)
  async function get(cacheDir, label, file, f, cfps) {
    const out = path.join(cacheDir, 'frames', `${label}_${f}.jpg`);
    if (await fs.access(out).then(() => true, () => false)) return out;
    if (!pending.has(out)) {
      pending.set(out, (async () => {
        await fs.mkdir(path.dirname(out), { recursive: true });
        const tmp = `${out}.${process.pid}.tmp.jpg`;
        // Lùi nửa frame: seek chính xác bỏ frame có pts < ss, frame f là frame đầu tiên còn lại
        const ss = Math.max(0, (f - 0.5) / cfps);
        try {
          await run(ffmpeg, ['-hide_banner', '-v', 'error', '-threads', '2', '-ss', ss.toFixed(6), '-i', file, '-frames:v', '1', '-vf', `scale=${FRAME_WIDTH}:-2`, '-q:v', '4', '-y', tmp]);
          await fs.rename(tmp, out);
        } finally {
          await fs.rm(tmp, { force: true });
        }
        return out;
      })().finally(() => pending.delete(out)));
    }
    return pending.get(out);
  }
  return { get };
}
