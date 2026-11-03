// Một "bàn xem": player + timeline của một timeline, đồng bộ playhead hai chiều, tự xin render preview khi chưa có.
// So sánh B1 | B2 dùng hai bàn xem cạnh nhau.
import { h } from '../../lib/dom.js';
import { i18nText } from '../../components/ui/text.js';
import { progress } from '../../components/ui/progress.js';
import { commandBlock } from '../settings/tool-inspector.js';
import { nextCut } from './studio-model.js';
import { player } from './player.js';
import { timelineView } from './timeline-view.js';
import { mediaUrl } from './studio-data.js';

function renderingNode(pct) {
  return h('div.pl-state', {}, [
    i18nText('studio.rendering', 'p', { class: 'pl-state__title' }),
    progress({ value: Math.round((pct ?? 0) * 100), max: 100, labelKey: 'studio.rendering' }),
  ]);
}

function errorNode(err) {
  return h('div.pl-state.is-error', {}, [
    i18nText(err.code === 'PREVIEW_NO_LIBASS' ? 'studio.noLibass' : 'studio.renderFailed', 'p', { class: 'pl-state__title' }),
    err.hint ? commandBlock(err.hint) : h('p.pl-state__detail.mono', { title: err.error ?? '' }, err.error ?? err.code ?? ''),
  ]);
}

export function createDeck({ data, jobId, fps, episodes, compact = false, editor = null, onSelect, onTime, onSeekAll }) {
  let tl = null;
  let preview = null;
  // Vị trí playhead (cả khi chưa có video: bấm timeline vẫn đổi vị trí để ↑/↓ nhảy đúng)
  let pos = 0;
  const pl = player({
    fps, compact, onCut: (dir) => cut(dir),
    onTime: (sec) => {
      pos = sec;
      timeline.setPlayhead(sec, { follow: pl.playing });
      onTime?.(sec);
    },
  });
  const timeline = timelineView({
    fps, episodes, editor,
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

  function applyPreview(p) {
    preview = p;
    if (p.status === 'ready') {
      pl.setOverlay(null);
      pl.setSource(mediaUrl(p.file), tl.len);
    } else if (p.status === 'error') {
      pl.setSource(null, tl.len);
      pl.setOverlay(errorNode(p));
    } else {
      pl.setSource(null, tl.len);
      pl.setOverlay(renderingNode(p.pct));
    }
  }

  async function ensurePreview() {
    const name = tl.name;
    try {
      const p = await data.requestPreview(jobId, name);
      // Plan đã sửa tiếp trong lúc chờ: bỏ trạng thái của bản cũ
      if (tl?.name === name && (!tl.preview?.key || p.key === tl.preview.key)) applyPreview(p);
    } catch (err) {
      if (tl?.name === name) applyPreview({ status: 'error', code: err.code, hint: err.body?.hint, error: err.message });
    }
  }

  const offPreview = data.onPreview(jobId, (type, d) => {
    // Sự kiện của bản dựng cũ (đã sửa plan tiếp) thì bỏ qua
    if (d.name !== tl?.name || (tl.preview?.key && d.key && d.key !== tl.preview.key)) return;
    if (type === 'preview-progress' && preview?.status !== 'ready') applyPreview({ status: 'rendering', pct: d.pct });
    if (type === 'preview-done') applyPreview(d);
  });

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
      pl.pause();
      pl.setLength(next.len);
      if (next.preview?.status === 'ready') applyPreview(next.preview);
      else {
        applyPreview({ status: 'rendering', pct: next.preview?.pct ?? 0 });
        ensurePreview();
      }
      data.peaks(jobId, [...new Set(next.segments.map((s) => s.clip))]).then((pk) => tl === next && timeline.setPeaks(pk));
    },
    // Plan vừa sửa (F09): cùng timeline, giữ playhead + zoom; preview theo hash mới
    update(next) {
      const sameVideo = next.preview?.key && next.preview.key === tl?.preview?.key;
      tl = next;
      timeline.update(next);
      pl.setLength(next.len);
      if (sameVideo) return;
      if (next.preview?.status === 'ready') applyPreview(next.preview);
      else {
        applyPreview({ status: 'rendering', pct: next.preview?.pct ?? 0 });
        ensurePreview();
      }
      data.peaks(jobId, [...new Set(next.segments.map((s) => s.clip))]).then((pk) => tl === next && timeline.setPeaks(pk));
    },
    selectSegment: (i) => timeline.select(i),
    get position() {
      return pos;
    },
    get tl() {
      return tl;
    },
    cut,
    destroy: () => { offPreview(); pl.pause(); },
  };
  return deck;
}
