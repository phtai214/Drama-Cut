// Timeline của một creative/body: canvas nền đặc (DPR), cuộn ngang bằng trackpad/scrollbar, zoom ⌘+/⌘− hoặc pinch
// quanh con trỏ, click → chọn đoạn + nhảy player, rê chuột → thẻ nổi (ô contact sheet + câu thoại).
// Chỉ vẽ lại khi có thay đổi (một rAF mỗi khung).
import { h } from '../../lib/dom.js';
import { onLangChange, t } from '../../lib/i18n.js';
import { prefersReducedMotion } from '../../lib/motion.js';
import { button } from '../../components/ui/button.js';
import { i18nText } from '../../components/ui/text.js';
import { clampScroll, clampZoom, fitZoom, segmentAt, zoomAround, ZOOM_MAX } from './studio-model.js';
import { drawTimeline, readColors, trackLayout, TRACKS, TRACK_IDS } from './timeline-draw.js';
import { hoverCard } from './timeline-hover.js';

const REVEAL_MS = 600;

// editor (F09, timeline-edit.js): kéo mép piece; có editor thì chọn theo piece (đoạn chưa gộp của plan)
// F13: toolbar = nút công cụ dựng (thanh trên thước), tool() 'select' | 'blade', onBlade(giây) khi bấm bằng dao,
// markers() = marker của user vẽ trên thước.
export function timelineView({ onSeek, onScrub, onScrubEnd, onSelect, episodes, fps, editor = null, frameUrl = null, toolbar = null, tool = () => 'select', onBlade = null, markers = () => [], trackIds = TRACK_IDS, onView = null }) {
  const { height, tracks: layout } = trackLayout(trackIds);
  const canvas = h('canvas.tl__canvas', { role: 'img' });
  const stage = h('div.tl__stage', {}, canvas);
  const scrollbar = h('div.tl__scroll', {}, h('div.tl__scroll-inner'));
  const hover = hoverCard({ frameUrl });
  const labels = h('div.tl__labels', {}, TRACKS.filter((tr) => trackIds.includes(tr.id)).map((tr) => (tr.id === 'ruler'
    ? h('span.tl__label', { style: { height: `${tr.h}px` } })
    : i18nText(`studio.track.${tr.id}`, 'span', { class: 'tl__label', style: { height: `${tr.h}px` } }))));
  const zoomOut = button({ variant: 'ghost', size: 'sm', iconOnly: true, icon: 'ZoomOut', tooltipKey: 'studio.zoomOut', onClick: () => zoomBy(1 / 1.5) });
  const zoomIn = button({ variant: 'ghost', size: 'sm', iconOnly: true, icon: 'ZoomIn', tooltipKey: 'studio.zoomIn', onClick: () => zoomBy(1.5) });
  const fit = button({ variant: 'ghost', size: 'sm', iconOnly: true, icon: 'MoveHorizontal', tooltipKey: 'studio.zoomFit', onClick: () => fitAll() });
  // Thanh công cụ nằm trên thước như phần mềm dựng (F13)
  const el = h('div.tl', {}, [
    h('div.tl__tools', {}, [toolbar, h('div.tl__zoom', {}, [zoomOut, fit, zoomIn])]),
    h('div.tl__body', {}, [labels, h('div.tl__main', {}, [stage, scrollbar, hover.el, editor?.tip])]),
  ]);
  stage.style.height = `${height}px`;

  let tl = null;
  let meta = {};
  let width = 0;
  let zoom = 1;
  let minZoom = 1;
  let scroll = 0;
  let playhead = 0;
  let hoverT = null;
  let selected = -1;
  let peaks = {};
  let colors = null;
  let reveal = 1;
  let revealStart = 0;
  let raf = 0;
  // So sánh B1 | B2: cùng thang px/giây (vừa khung theo body dài hơn) để nhìn độ dài so được bằng mắt
  let fitLen = null;

  function frame(now) {
    raf = 0;
    if (!tl || !width) return;
    if (reveal < 1) {
      reveal = Math.min(1, (now - revealStart) / REVEAL_MS);
      if (reveal < 1) schedule();
    }
    colors ??= readColors(el);
    const dpr = devicePixelRatio || 1;
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawTimeline(ctx, {
      tl, fps, zoom, scroll, width, playhead, hover: hoverT, selected, peaks, colors, reveal, aiLabel: t('studio.aiHook', { n: Math.round(tl.leadIn) }), hookType: meta.type,
      overlay: editor?.overlay(tl), guide: editor?.guide(), markers: markers(), trackIds,
    });
  }
  const schedule = () => { raf ||= requestAnimationFrame(frame); };

  function syncScrollbar() {
    scrollbar.firstChild.style.width = `${tl ? tl.len * zoom : 0}px`;
    if (Math.abs(scrollbar.scrollLeft - scroll) > 1) scrollbar.scrollLeft = scroll;
    scrollbar.hidden = !tl || tl.len * zoom <= width + 1;
  }

  // onView (so sánh B1 | B2): zoom/cuộn bên này thì bên kia theo; syncView nhận lại không báo ngược
  function setView(nextZoom, nextScroll, notify = true) {
    zoom = clampZoom(nextZoom, minZoom);
    scroll = clampScroll(nextScroll, tl?.len ?? 0, zoom, width);
    if (notify) onView?.(zoom, scroll);
    zoomOut.disabled = zoom <= minZoom + 1e-9;
    zoomIn.disabled = zoom >= ZOOM_MAX;
    syncScrollbar();
    schedule();
  }

  function zoomBy(k, anchor = width / 2) {
    const z = zoomAround({ zoom, scroll }, clampZoom(zoom * k, minZoom), anchor);
    setView(z.zoom, z.scroll);
  }
  const fitAll = () => setView(minZoom, 0);

  function resize() {
    const w = Math.floor(stage.clientWidth);
    if (!w || w === width) return;
    const wasFit = zoom <= minZoom + 1e-9;
    width = w;
    const dpr = devicePixelRatio || 1;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    minZoom = tl ? fitZoom(fitLen ?? tl.len, width) : 1;
    setView(wasFit ? minZoom : zoom, scroll);
  }
  new ResizeObserver(resize).observe(stage);
  // Đổi theme / chế độ hiển thị: đọc lại màu token
  new MutationObserver(() => { colors = null; schedule(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-display', 'class'] });
  // Nhãn vẽ trên canvas không qua data-i18n: đổi ngôn ngữ thì vẽ lại
  onLangChange(() => {
    if (!el.isConnected) return;
    canvas.setAttribute('aria-label', t('studio.timelineAria', { name: meta.name ?? '', n: tl?.segments.length ?? 0 }));
    schedule();
  });
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { colors = null; schedule(); });

  const timeAt = (clientX) => (scroll + clientX - canvas.getBoundingClientRect().left) / zoom;
  // Toạ độ cho lớp chỉnh: x, y trong canvas + đổi giây ↔ px
  const local = (e) => {
    const r = canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const editView = () => ({ X: (sec) => sec * zoom - scroll, T: layout, timeAt: (x) => (scroll + x) / zoom });

  // Trackpad: cuộn ngang; ⌘/Ctrl + lăn hoặc pinch (Chrome gửi ctrlKey) → zoom quanh con trỏ
  stage.addEventListener('wheel', (e) => {
    if (!tl) return;
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      zoomBy(Math.exp(-e.deltaY * 0.01), e.clientX - canvas.getBoundingClientRect().left);
      return;
    }
    const dx = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.shiftKey ? e.deltaY : 0;
    if (!dx) return;
    e.preventDefault();
    setView(zoom, scroll + dx);
  }, { passive: false });
  scrollbar.addEventListener('scroll', () => {
    if (Math.abs(scrollbar.scrollLeft - scroll) > 1) setView(zoom, scrollbar.scrollLeft);
  });

  // Nhấn giữ rồi kéo (> SCRUB_PX) = kéo tua: playhead + video chạy theo chuột. Nhấn trên thước là tua ngay.
  // Nhả mà chưa kéo = bấm: chọn đoạn + nhảy tới đầu đoạn (như trước).
  const SCRUB_PX = 4;
  let press = null;
  const clampT = (clientX) => Math.max(0, Math.min(tl.len, timeAt(clientX)));
  const showHover = (e) => {
    hoverT = clampT(e.clientX);
    const rect = stage.getBoundingClientRect();
    hover.show({ tl, t: hoverT, fps, episodes, x: e.clientX - rect.left, width: rect.width });
  };
  function scrubTo(e) {
    playhead = clampT(e.clientX);
    onScrub?.(playhead);
  }

  stage.addEventListener('pointerdown', (e) => {
    if (!tl || e.button !== 0) return;
    const p = local(e);
    const blade = editor && onBlade && tool() === 'blade';
    if (!blade && editor?.down(tl, editView(), p.x, p.y)) {
      press = { editing: true };
      stage.setPointerCapture(e.pointerId);
      stage.classList.add('is-trimming');
      hover.hide();
      return schedule();
    }
    const onRuler = Boolean(layout.ruler) && e.clientY - canvas.getBoundingClientRect().top < layout.ruler.h;
    press = { x: e.clientX, scrubbing: onRuler };
    stage.setPointerCapture(e.pointerId);
    if (onRuler) {
      stage.classList.add('is-scrubbing');
      scrubTo(e);
    }
    schedule();
  });
  stage.addEventListener('pointermove', (e) => {
    if (!tl) return;
    const p = local(e);
    if (press?.editing) {
      editor.move(tl, editView(), p.x, e.altKey);
      return schedule();
    }
    if (editor && !press) stage.style.cursor = onBlade && tool() === 'blade' ? 'crosshair' : editor.cursor(tl, editView(), p.x, p.y) ?? '';
    if (press && !press.scrubbing && Math.abs(e.clientX - press.x) > SCRUB_PX) {
      press.scrubbing = true;
      stage.classList.add('is-scrubbing');
    }
    if (press?.scrubbing) scrubTo(e);
    showHover(e);
    schedule();
  });
  stage.addEventListener('pointerup', (e) => {
    if (!tl || !press) return;
    if (press.editing) {
      press = null;
      stage.classList.remove('is-trimming');
      editor.up();
      return schedule();
    }
    const wasScrub = press.scrubbing;
    press = null;
    stage.classList.remove('is-scrubbing');
    if (wasScrub) {
      onScrubEnd?.(playhead);
      return schedule();
    }
    const at = clampT(e.clientX);
    const seg = segmentAt(tl, at);
    if (editor && onBlade && tool() === 'blade') {
      onBlade(at);
      return schedule();
    }
    if (editor) {
      selected = tl.pieces.findIndex((pc) => at >= pc.recIn && at < pc.recOut);
      editor.setSelected(selected);
      onSelect?.(selected);
      onSeek?.(selected >= 0 ? tl.pieces[selected].recIn : at);
      return schedule();
    }
    selected = seg ? tl.segments.indexOf(seg) : -1;
    onSelect?.(selected);
    // Bấm vào đoạn → player nhảy tới đầu đoạn đó; bấm vào khoảng trống AI → đúng chỗ bấm
    onSeek?.(seg ? seg.recIn : at);
    schedule();
  });
  stage.addEventListener('pointercancel', () => {
    press = null;
    editor?.cancel();
    stage.classList.remove('is-scrubbing', 'is-trimming');
  });
  stage.addEventListener('pointerleave', () => {
    if (press) return;
    hoverT = null;
    hover.hide();
    schedule();
  });

  return {
    el,
    set(next, nextMeta = {}, { sharedLen = null } = {}) {
      const changed = next !== tl;
      tl = next;
      meta = nextMeta;
      fitLen = sharedLen;
      if (!changed) return schedule();
      selected = -1;
      editor?.setSelected(-1);
      playhead = 0;
      canvas.setAttribute('aria-label', t('studio.timelineAria', { name: meta.name ?? '', n: tl?.segments.length ?? 0 }));
      minZoom = tl && width ? fitZoom(fitLen ?? tl.len, width) : 1;
      zoom = minZoom;
      scroll = 0;
      reveal = prefersReducedMotion() ? 1 : 0;
      revealStart = performance.now();
      setView(zoom, 0);
    },
    // Plan vừa sửa (F09): giữ zoom, cuộn, playhead, không vẽ dần lại
    update(next) {
      const wasFit = zoom <= minZoom + 1e-9;
      tl = next;
      minZoom = width ? fitZoom(fitLen ?? tl.len, width) : 1;
      canvas.setAttribute('aria-label', t('studio.timelineAria', { name: meta.name ?? '', n: tl.segments.length }));
      setView(wasFit ? minZoom : zoom, scroll);
    },
    redraw: schedule,
    setPeaks(next) {
      peaks = next;
      schedule();
    },
    setPlayhead(sec, { follow = true } = {}) {
      playhead = sec;
      // Playhead ra ngoài khung khi đang phát: lật trang theo
      if (follow && tl && (sec * zoom < scroll || sec * zoom > scroll + width - 24)) setView(zoom, sec * zoom - 48);
      schedule();
    },
    select(index) {
      selected = index;
      editor?.setSelected(index);
      schedule();
    },
    zoomBy,
    fitAll,
    syncView: (z, x) => setView(z, x, false),
  };
}
