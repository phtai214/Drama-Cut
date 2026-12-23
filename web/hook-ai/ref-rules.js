'use strict';
function refLimit(m) {
  const entry = m.medias.find((x) => x.roles?.includes('image_references'));
  if (!entry) return 0;
  const rule =
    entry.description
      ?.split(/image_references\s+—/)
      .at(-1)
      .split('|')[0] || '';
  const n =
    entry.max ||
    +(
      rule
        .match(/\bmax(?:imum)?\s+(\d+)|(?:up to|at most)\s+(\d+)/i)
        ?.slice(1)
        .find(Boolean) || 0
    );
  return n || (/\bexactly one|^ (?:one |the sketch)/i.test(rule) ? 1 : 12);
}
if (typeof module !== 'undefined') module.exports = { refLimit };

// Only multimodal generation and motion-reference models. Editing/upscaling takes source footage instead.
const maxClipBytes = 128 * 1024 * 1024;
function clipRules(m) {
  const role = m.medias.find((x) => x.roles?.includes('video_references') && x.roles.includes('image_references'));
  const rule = role?.description?.split('|').find((s) => /\bvideo_references\s*(?:—|\()/.test(s)) || '';
  const allows =
    /reference video|reference clips|motion to transfer|videos?, .*seconds in total|reference-to-video|^ *video_references \(array/i.test(
      rule,
    ) && !/\bsource video to edit|base video first/i.test(rule.replace(/In video-edit:.*/i, ''));
  const n = Number(rule.match(/\bmax\s+(\d+)/i)?.[1] || 1);
  const bounds = rule.match(/(\d+)[-–](\d+)\s*(?:s|seconds) each/i);
  return {
    max:
      role && (allows || m.parameters.some((p) => p.name === 'mode' && p.options?.includes('reference-to-video')))
        ? n
        : 0,
    minSec: +(bounds?.[1] || rule.match(/each at least (\d+)/i)?.[1] || 0),
    maxSec: +(bounds?.[2] || 0),
    totalSec: +(rule.match(/(\d+) seconds in total/i)?.[1] || 0),
    motion: /motion to transfer/i.test(rule),
  };
}
function clipError(m, clips) {
  const r = clipRules(m);
  if (clips.length && !r.max) return 'Model này không hỗ trợ video ref. Đổi model hoặc gỡ clip.';
  if (clips.length > r.max) return 'Model nhận tối đa ' + r.max + ' video ref.';
  if (clips.reduce((n, c) => n + c.size, 0) > maxClipBytes) return 'Tổng video ref tối đa 128 MB mỗi lần gửi.';
  if (clips.some((c) => !(c.duration > 0) || c.duration < r.minSec || (r.maxSec && c.duration > r.maxSec)))
    return 'Mỗi clip cần ' + (r.maxSec ? r.minSec + '–' + r.maxSec : 'ít nhất ' + r.minSec) + ' giây.';
  if (r.totalSec && clips.reduce((n, c) => n + c.duration, 0) > r.totalSec)
    return 'Tổng thời lượng video tối đa ' + r.totalSec + ' giây.';
  return '';
}
if (typeof module !== 'undefined') Object.assign(module.exports, { clipRules, maxClipBytes, clipError });
