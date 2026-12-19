// Một "bàn xem": player + timeline của một timeline, đồng bộ playhead hai chiều. So sánh B1 | B2 dùng hai bàn xem.
// Player phát thẳng video gốc theo đoạn (live-video.js): mở timeline hay sửa plan đều xem được ngay, không dựng preview.
import { h } from '../../lib/dom.js';
import { nextCut } from './studio-model.js';
import { player } from './player.js';
import { timelineView } from './timeline-view.js';
import { mediaUrl } from './studio-data.js';
import { liveVideo } from './live-video.js';

// files(): clip → đường dẫn video gốc (model.plan.clips[*].path), đọc lại mỗi lần nạp timeline
// tools (F13): { toolbar, tool, onBlade, markers } cho bàn xem chính đang sửa
// trackIds / onView (so sánh F13): track được vẽ, đồng bộ zoom-cuộn với bàn kia
export function createDeck({ data, jobId, fps, episodes, files, burned = false, compact = false, editor = null, tools = null, trackIds, onView = null, onSelect, onTime, onSeekAll }) {
  let tl = null;
  // Vị trí playhead (giây timeline)
  let pos = 0;
  const video = liveVideo({ fps, mediaUrl, burned });
  const pl = player({
    fps, compact, video, onCut: (dir) => cut(dir),
    onTime: (sec) => {
      pos = sec;
      timeline.setPlayhead(sec, { follow: pl.playing });
      onTime?.(sec);
    },
  });
  const timeline = timelineView({
    fps, episodes, editor, ...tools, ...(trackIds ? { trackIds } : {}), onView,
    frameUrl: (clip, f) => `/api/results/${encodeURIComponent(jobId)}/frame?clip=${encodeURIComponent(clip)}&f=${f}`,
    onSeek: (sec) => seekAll(sec),
    onScrub: (sec) => { pl.scrub(sec); onSeekAll?.(sec, { scrub: true, from: deck }); },
    onScrubEnd: (sec) => seekAll(sec),
    onSelect: (i) => onSelect?.(tl, i),
  });
  // So sánh B1 | B2: tua bên này thì bên kia chạy theo cùng giây
  const seekAll = (sec) => {
    pl.seek(sec);
    onSeekAll?.(sec, { from: deck });
  };
  const label = h('div.deck__label');
  const el = h(`div.deck${compact ? '.is-compact' : ''}`, {}, [label, pl.el]);

  function cut(dir) {
    if (!tl) return;
    seekAll(nextCut(tl, pos, dir, fps));
  }
  const loadPeaks = (next) => data.peaks(jobId, [...new Set(next.segments.map((s) => s.clip))]).then((pk) => tl === next && timeline.setPeaks(pk));

  const deck = {
    el,
    timelineEl: timeline.el,
    player: pl,
    timeline,
    show(next, meta, opts) {
      tl = next;
      pos = 0;
      label.replaceChildren(compact ? h('span.mono', {}, next.name) : '');
      timeline.set(next, meta, opts);
      video.setTimeline(next, files());
      pl.setLength(next.len);
      loadPeaks(next);
    },
    // Plan vừa sửa (F09): cùng timeline, giữ playhead + zoom; player nạp ngay danh sách đoạn mới (đang phát thì phát tiếp)
    update(next) {
      tl = next;
      timeline.update(next);
      video.setTimeline(next, files(), { keep: true });
      pl.setLength(next.len);
      loadPeaks(next);
    },
    selectSegment: (i) => timeline.select(i),
    get position() {
      return pos;
    },
    get tl() {
      return tl;
    },
    cut,
    destroy: () => video.clear(),
  };
  return deck;
}
