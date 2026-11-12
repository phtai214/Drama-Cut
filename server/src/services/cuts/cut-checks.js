// Nhắc về độ mượt của điểm cắt (F17), chỉ là level 'warning', không chặn xuất. Cùng dạng mục với plan-validate
// để Studio vẽ badge trên đúng đoạn:
// - cut-flash: đoạn mở/đóng bằng < 6 frame của một shot rồi mới đổi shot (chớp hình ở điểm chuyển)
// - cut-mid-shot: hai đoạn liền nhau cùng tập, bỏ một khúc giữa mà hai bên vẫn là một shot (jump cut, giật hình)
// - body-drop-quiet: body bỏ khúc giữa tập có khoảng không thoại dài hoặc hồi tưởng (đoạn cảm xúc Trace muốn giữ)
// - hook-in-shot: hook mở giữa một shot đã chạy > 0.5s, không ở đầu shot / ngay trước câu thoại
import { episodeOf, fpsOf, quietGaps, segmentLists } from './segments.js';

export const CUT_CHECK = { flashFrames: 6, quietMin: 1.5, flashbackMin: 1, hookShotLate: 0.5, hookCueLead: 0.3, minGap: 0.2 };
const r2 = (x) => x.toFixed(2);

const overlap = (a, b, x, y) => Math.max(0, Math.min(b, y) - Math.max(a, x));

export function cutChecks(plan, episodes) {
  const out = [];
  const warn = (rule, path, message, params = {}) => out.push({ rule, path, params, message, level: 'warning' });
  for (const { kind, key, segs } of segmentLists(plan)) {
    segs.forEach(([c, a, b], i) => {
      const ep = episodeOf(plan, episodes, c);
      if (!ep) return;
      const path = `${key}[${i}]`;
      const label = ep.label ?? c;
      const scenes = ep.scenes ?? [];
      const flash = CUT_CHECK.flashFrames / fpsOf(plan, c);
      const prev = segs[i - 1];
      const joinedPrev = prev && prev[0] === c && Math.abs(prev[2] - a) < 1e-6;
      const next = segs[i + 1];
      const joinedNext = next && next[0] === c && Math.abs(next[1] - b) < 1e-6;
      const headShot = !joinedPrev && scenes.find((s) => s > a + 1e-3 && s < a + flash && s < b);
      const tailShot = !joinedNext && scenes.find((s) => s < b - 1e-3 && s > b - flash && s > a);
      if (headShot) warn('cut-flash', path, `${path}: ${label} mở bằng ${r2(headShot - a)}s của shot trước rồi mới đổi shot @${r2(headShot)} (chớp hình), nên IN sau ${r2(headShot)}`, { at: headShot, edge: 'in' });
      if (tailShot) warn('cut-flash', path, `${path}: ${label} đóng bằng ${r2(b - tailShot)}s của shot sau @${r2(tailShot)} (chớp hình), nên OUT trước ${r2(tailShot)}`, { at: tailShot, edge: 'out' });

      // Nối với đoạn trước cùng tập, có bỏ một khúc ở giữa
      if (!prev || prev[0] !== c || a - prev[2] < CUT_CHECK.minGap) return;
      const [gapA, gapB] = [prev[2], a];
      if (!scenes.some((s) => s > gapA - 0.05 && s <= gapB + 0.05)) {
        warn('cut-mid-shot', path, `${path}: ${label} bỏ ${r2(gapB - gapA)}s (${r2(gapA)}–${r2(gapB)}) giữa cùng một shot (jump cut, giật hình)`, { from: gapA, to: gapB });
      }
      if (kind !== 'body') return;
      const quiet = quietGaps(ep).reduce((sum, [x, y]) => sum + overlap(gapA, gapB, x, y), 0);
      const flashback = (ep.beats ?? []).filter((bt) => bt?.kind === 'flashback').some((bt) => overlap(gapA, gapB, bt.t, bt.end ?? bt.t) >= CUT_CHECK.flashbackMin);
      if (flashback) warn('body-drop-quiet', path, `${path}: ${label} bỏ đoạn hồi tưởng ${r2(gapA)}–${r2(gapB)}, nên giữ`, { from: gapA, to: gapB, why: 'flashback' });
      else if (quiet >= CUT_CHECK.quietMin) warn('body-drop-quiet', path, `${path}: ${label} bỏ ${r2(quiet)}s khoảng lặng ${r2(gapA)}–${r2(gapB)}, nên giữ nhịp lặng`, { from: gapA, to: gapB, why: 'quiet' });
    });
  }
  hookOpenings(plan, episodes, warn);
  return out;
}

// IN của hook (đoạn đầu): ở đầu shot hoặc ngay trước một câu thoại thì đạt
function hookOpenings(plan, episodes, warn) {
  for (const { kind, key, segs } of segmentLists(plan)) {
    if (kind !== 'hook' || !segs.length) continue;
    const [c, a] = segs[0];
    const ep = episodeOf(plan, episodes, c);
    if (!ep?.scenes?.length) continue;
    const shotStart = Math.max(0, ...ep.scenes.filter((s) => s <= a + 0.05));
    const intoShot = a - shotStart;
    const beforeCue = (ep.cues ?? []).some((q) => q.s >= a && q.s - a <= CUT_CHECK.hookCueLead);
    if (intoShot > CUT_CHECK.hookShotLate && !beforeCue) {
      warn('hook-in-shot', `${key}[0]`, `${key}[0]: hook mở giữa shot (đã chạy ${r2(intoShot)}s từ @${r2(shotStart)}), frame đầu nên là khoảnh khắc móc mạnh nhất ở đầu shot`, { at: a, shot: shotStart });
    }
  }
}
