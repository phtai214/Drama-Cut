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

export function createDeck({ data, jobId, fps, episodes, compact = false, onSelect, onTime, onSeekAll }) {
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
    fps, episodes,
    onSeek: (sec) => seekAll(sec),
    onScrub: (sec) => { pl.scrub(sec); onSeekAll?.(sec, { scrub: true, from: deck }); },
    onScrubEnd: (sec) => seekAll(sec),
    onSelect: (seg, i) => onSelect?.(tl, seg, i),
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
      if (tl?.name === name) applyPreview(p);
    } catch (err) {
      if (tl?.name === name) applyPreview({ status: 'error', code: err.code, hint: err.body?.hint, error: err.message });
    }
  }

  const offPreview = data.onPreview(jobId, (type, d) => {
    if (d.name !== tl?.name) return;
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
    selectSegment: (i) => timeline.select(i),
    cut,
    destroy: () => { offPreview(); pl.pause(); },
  };
  return deck;
}
