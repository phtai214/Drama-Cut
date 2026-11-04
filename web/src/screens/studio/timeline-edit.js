// Lớp chỉnh sửa trên timeline (F09): kéo mép piece để đổi IN/OUT, bám điểm đổi shot (vạch hút), không cắt ngang câu
// (giữ Option để bỏ qua), vẽ đường nối giữa các piece sau khi cắt, viền piece đang chọn, badge lỗi/QA.
// Kéo chỉ vẽ "bóng" của mép mới; nhả chuột mới gửi một thao tác (một bước undo).
import { h } from '../../lib/dom.js';
import { t } from '../../lib/i18n.js';
import { kbd } from '../../components/ui/kbd.js';
import { i18nText } from '../../components/ui/text.js';
import { outline } from './timeline-draw.js';
import { pieceSourceTime, snapEdge } from './edit-model.js';
import { tc } from './studio-model.js';

const EDGE_PX = 6;
// Gợi ý phím sửa: một dòng cạnh nút zoom (không chiếm chỗ của bảng phím xem ở trên)
const HINTS = [['B', 'studio.hint.blade'], ['⌫', 'studio.hint.delete'], ['⌘Z', 'studio.hint.undo'], ['⌥', 'studio.hint.alt']];

export function timelineEditor({ fps, episodes, clipInfo, onTrim }) {
  const tip = h('div.tl__edit-tip', { role: 'status', hidden: true });
  const hint = h('div.tl__hint', {}, HINTS.map(([k, key]) => h('span.tl__hint-item', {}, [kbd([k]), i18nText(key)])));
  let drag = null;
  let selected = -1;
  let marks = new Map();
  let enabled = true;

  const info = (piece) => {
    const c = clipInfo(piece.clip);
    return { fps, cfps: c.cfps, realtime: c.realtime, dur: c.dur };
  };
  // Giây nguồn → giây timeline của piece (mép đang kéo)
  const recOf = (piece, src) => {
    const { cfps, realtime } = info(piece);
    return piece.recIn + (src - piece.a) / (realtime ? 1 : fps / cfps);
  };

  // Mép gần con trỏ trên track Hook/Body: bên trái ranh giới là OUT của piece trái, bên phải là IN của piece phải
  function hit(tl, view, x, y) {
    if (!enabled || !tl?.pieces) return null;
    const { X, T } = view;
    const onHook = y >= T.hook.y && y < T.hook.y + T.hook.h;
    const onBody = y >= T.body.y && y < T.body.y + T.body.h;
    if (!onHook && !onBody) return null;
    let best = null;
    tl.pieces.forEach((p, index) => {
      if (onHook && p.path[2] !== 'hook') return;
      for (const edge of ['in', 'out']) {
        const ex = X(edge === 'in' ? p.recIn : p.recOut);
        const d = Math.abs(x - ex);
        const side = edge === 'in' ? x >= ex - 1 : x <= ex + 1;
        if (d <= EDGE_PX && side && (!best || d < best.d)) best = { index, edge, d };
      }
    });
    return best;
  }

  function showTip(x, text, tone) {
    tip.hidden = false;
    tip.textContent = text;
    tip.dataset.tone = tone ?? '';
    tip.style.setProperty('--x', `${Math.round(x)}px`);
  }

  return {
    tip,
    hint,
    setEnabled(on) {
      enabled = on;
    },
    setSelected(i) {
      selected = i;
    },
    // index piece → 'err' | 'warn'
    setMarks(next) {
      marks = next;
    },
    cursor: (tl, view, x, y) => (hit(tl, view, x, y) ? 'col-resize' : null),
    get dragging() {
      return Boolean(drag);
    },

    down(tl, view, x, y) {
      const hitRes = hit(tl, view, x, y);
      if (!hitRes) return false;
      const piece = tl.pieces[hitRes.index];
      drag = { ...hitRes, piece, result: null };
      selected = hitRes.index;
      return true;
    },
    move(tl, view, x, alt) {
      if (!drag) return;
      const { piece, edge } = drag;
      const ci = info(piece);
      const ep = episodes[piece.label] ?? {};
      const src = pieceSourceTime(piece, view.timeAt(x), ci);
      drag.result = snapEdge(src, { edge, scenes: ep.scenes, cues: ep.cues, cfps: ci.cfps, dur: ci.dur, other: edge === 'in' ? piece.b : piece.a, alt });
      const r = drag.result;
      const label = `${edge.toUpperCase()} ${tc(Math.round(r.t * ci.cfps), ci.cfps)}`;
      if (r.blocked) showTip(view.X(recOf(piece, r.t)), `${label} · ${t('studio.edit.blocked')}`, 'warn');
      else if (r.crossing) showTip(view.X(recOf(piece, r.t)), `${label} · ${t('studio.edit.crossing')}`, 'err');
      else showTip(view.X(recOf(piece, r.t)), r.snap != null ? `${label} · ${t('studio.edit.snapped')}` : label);
    },
    up() {
      if (!drag) return;
      const { piece, edge, result } = drag;
      drag = null;
      tip.hidden = true;
      const old = edge === 'in' ? piece.a : piece.b;
      if (result && Math.abs(result.t - old) > 1e-6) onTrim(piece, edge, result.t);
    },
    cancel() {
      drag = null;
      tip.hidden = true;
    },

    // Trong vùng reveal: đường nối piece, viền piece đang chọn, badge
    overlay(tl) {
      return (ctx, { X, T, C, t0, t1 }) => {
        const pieces = tl.pieces ?? [];
        ctx.lineWidth = 1;
        pieces.forEach((p, i) => {
          if (p.recOut < t0 || p.recIn > t1) return;
          const x = X(p.recIn);
          const w = (p.recOut - p.recIn) * (X(1) - X(0)) - 1;
          const hook = p.path[2] === 'hook';
          // Đường nối mảnh giữa hai piece cùng clip liền nhau (sau khi cắt): builder gộp lại khi xuất
          const prev = pieces[i - 1];
          if (prev && prev.clip === p.clip && Math.abs(prev.b - p.a) < 1e-6) {
            ctx.strokeStyle = C.surface;
            ctx.setLineDash([2, 2]);
            ctx.beginPath();
            ctx.moveTo(Math.round(x) + 0.5, T.body.y + 4);
            ctx.lineTo(Math.round(x) + 0.5, T.body.y + T.body.h - 4);
            ctx.stroke();
            ctx.setLineDash([]);
          }
          if (i === selected) {
            outline(ctx, x, T.body.y, w, T.body.h, C.text);
            if (hook) outline(ctx, x, T.hook.y, w, T.hook.h, C.text);
          }
          const m = marks.get(i);
          if (m && w > 10) {
            const bx = x + w - 10;
            const by = T.body.y + 3;
            ctx.fillStyle = m === 'err' ? C.err : C.warn;
            ctx.beginPath();
            ctx.moveTo(bx, by + 8);
            ctx.lineTo(bx + 4.5, by);
            ctx.lineTo(bx + 9, by + 8);
            ctx.closePath();
            ctx.fill();
          }
        });
      };
    },
    // Ngoài vùng reveal: vạch hút (điểm đổi shot) + bóng mép mới
    guide() {
      return (ctx, { X, C, height }) => {
        if (!drag?.result) return;
        const { piece, result } = drag;
        const x = Math.round(X(recOf(piece, result.t))) + 0.5;
        ctx.strokeStyle = result.crossing ? C.err : C.accent;
        ctx.lineWidth = 2;
        ctx.setLineDash(result.snap != null ? [] : [4, 3]);
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
        ctx.setLineDash([]);
      };
    },
  };
}
