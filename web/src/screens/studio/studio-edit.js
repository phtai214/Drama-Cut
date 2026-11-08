// Điều khiển phần sửa của Studio (F09): phiên sửa (lưu + undo/redo), lớp kéo mép trên timeline, các thao tác
// (cắt tại playhead, xóa, chèn, đổi hook, đổi body, sub 1/2 dòng, sửa tên), thanh công cụ và số lỗi.
// Màn Studio (index.js) giữ model + bàn xem; file này chỉ biến thao tác thành plan mới rồi đưa cho phiên lưu.
import { api } from '../../lib/api.js';
import { toast } from '../../components/ui/toast.js';
import { createEditSession } from './edit-session.js';
import { nudgeEdge } from './tools-model.js';
import { snapOff } from './timeline-toolbar.js';
import { affectedOutputs, insertAfter, pieceSourceTime, removeAt, replaceHook, setBody, setEdge, setSingleLine, splitAt } from './edit-model.js';
import { blockingErrors, fixedNames, pieceMarks, timelineErrors } from './edit-errors.js';
import { timelineEditor } from './timeline-edit.js';
import { studioToolbar } from './studio-toolbar.js';
import { fpsOf } from './studio-model.js';
import { qaMarks } from './qa-section.js';

// host: { model(), timeline(), deck(), selected(), select(i), applyModel(m, renames), refreshInspector(), openErrors(),
//         openAdd(), openHook(outputIndex), openExport(), onQa(name), seek(sec) }
export function createStudioEdit(host) {
  let session = null;
  // QA theo rev plan + timeline: null = đang chạy, { error } = lỗi
  const qa = new Map();
  const qaKey = (tl) => `${host.model().rev}|${tl.name}`;
  function qaFor(tl) {
    const key = qaKey(tl);
    if (!qa.has(key)) {
      qa.set(key, null);
      api(`/results/${encodeURIComponent(host.model().job.jobId)}/qa/${encodeURIComponent(tl.name)}`)
        .then((r) => qa.set(key, r), () => qa.set(key, { error: true }))
        .then(() => host.onQa(tl.name));
    }
    return qa.get(key);
  }
  const toolbar = studioToolbar({
    onUndo: () => actions.undo(),
    onRedo: () => actions.redo(),
    onErrors: () => host.openErrors(),
    onSingleLine: (single) => apply(setSingleLine(session.edit, single)),
    onRestore: () => session?.restore().then((ok) => ok || toast({ tone: 'warn', messageKey: 'studio.save.notSaved' })).catch(failToast),
    onExport: () => host.openExport(),
  });

  const failToast = (err) => toast({ tone: 'err', messageKey: err.code === 'OFFLINE' ? 'errors.offline' : 'studio.edit.failed', message: err.message });
  const fps = () => fpsOf(host.model().plan.fps);

  // fps/realtime/thời lượng của clip: plan trước, tập mới chèn (server chưa trả clip) thì lấy số đo của tập
  function clipInfo(clip) {
    const m = host.model();
    const c = m.plan.clips[clip];
    const ep = Object.values(m.episodes).find((e) => e.file === clip);
    const pair = c?.fps ?? ep?.fps ?? m.plan.fps;
    return { cfps: fpsOf(pair), realtime: Boolean(c?.realtime), dur: c?.dur ?? ep?.dur ?? null };
  }

  function syncToolbar() {
    if (!session) return;
    const m = host.model();
    toolbar.setHistory(session.canUndo(), session.canRedo());
    const blocking = blockingErrors(m.errors).length;
    toolbar.setErrors(blocking, (m.errors?.length ?? 0) - blocking, m.errors ?? []);
    toolbar.setSingleLine(Boolean(session.edit.sub?.single_line));
    toolbar.setRestorable(Boolean(m.edit?.hasOriginal));
  }

  function apply(next) {
    if (!session?.apply(next)) return false;
    syncToolbar();
    return true;
  }

  // Thao tác theo vị trí đoạn (cắt, xóa) trong lúc chờ lưu: xếp hàng, chạy lần lượt khi timeline mới về,
  // thay vì bỏ qua (nợ F09). Bấm B rồi Delete liền tay vẫn ra đúng "cắt rồi xóa nửa sau".
  const queued = [];
  const MAX_QUEUED = 8;
  function positional(fn) {
    if (!session) return;
    if (!session.busy()) return fn();
    if (queued.length < MAX_QUEUED) queued.push(fn);
  }
  function drain() {
    while (queued.length && session && !session.busy()) queued.shift()();
  }

  // Lớp kéo mép của bàn xem chính; tắt khi đang chờ lưu (vị trí đoạn trên timeline chưa theo bản đang sửa)
  let liveEditor = null;
  const editor = () => {
    liveEditor = timelineEditor({
      fps: fps(),
      episodes: host.model().episodes,
      clipInfo,
      onTrim: (piece, edge, t) => apply(setEdge(session.edit, piece.path, edge, t)),
      snapOff,
    });
    return liveEditor;
  };
  // Chọn đoạn sau khi server trả timeline mới (vd. nửa sau của đoạn vừa cắt)
  let nextSelect = null;

  const piece = () => host.timeline()?.pieces?.[host.selected()] ?? null;
  const outputIndex = (tl) => session.edit.outputs.findIndex((o) => o.name === tl.name);

  const actions = {
    undo() {
      if (session?.undo()) syncToolbar();
    },
    redo() {
      if (session?.redo()) syncToolbar();
    },
    // Cắt đôi piece dưới playhead (B); vùng hook AI hoặc sát mép frame thì không làm gì
    cut() {
      // Playhead lúc bấm (không phải lúc chạy lại từ hàng chờ)
      actions.cutAt(host.deck()?.position);
    },
    // Dao cắt (F13): cắt tại đúng giây timeline được bấm
    cutAt(at) {
      positional(() => {
        const tl = host.deck()?.tl;
        if (!tl?.pieces || at == null) return;
        const i = tl.pieces.findIndex((p) => at >= p.recIn && at < p.recOut);
        if (i < 0) return;
        const p = tl.pieces[i];
        const ci = { fps: fps(), ...clipInfo(p.clip) };
        if (apply(splitAt(session.edit, p.path, pieceSourceTime(p, at, ci), ci.cfps))) nextSelect = i + 1;
      });
    },
    // Nhích mép đoạn đang chọn n frame (panel Đoạn, F13); không bám shot, không chặn câu (QA sẽ nhắc)
    nudge(edge, frames) {
      positional(() => {
        const p = piece();
        if (!p) return;
        const t = nudgeEdge(p, edge, frames, clipInfo(p.clip));
        if (Math.abs(t - (edge === 'in' ? p.a : p.b)) < 1e-6) return;
        apply(setEdge(session.edit, p.path, edge, t));
      });
    },
    remove() {
      positional(() => {
        const p = piece();
        if (!p) return;
        if (apply(removeAt(session.edit, p.path))) nextSelect = Math.min(host.selected(), host.timeline().pieces.length - 2);
      });
    },
    // Chèn sau piece đang chọn nếu là đoạn body; không thì cuối body của timeline
    insert(seg) {
      const tl = host.timeline();
      const p = piece();
      const body = tl.kind === 'body' ? tl.body : session.edit.outputs[outputIndex(tl)]?.body;
      const at = p && p.path[2] !== 'hook' ? p.path : null;
      if (!at && !body) return;
      apply(insertAfter(session.edit, at, seg, body));
    },
    replaceHook(tl, seg, desc) {
      apply(replaceHook(session.edit, outputIndex(tl), seg, desc));
    },
    setBody(tl, body) {
      apply(setBody(session.edit, outputIndex(tl), body));
    },
    // Đặt lại tên creative theo tập đầu/cuối body (luật name-eps); timeline đang mở đổi tên theo
    fixNames() {
      const m = host.model();
      const labelOf = (c) => m.plan.clips[c]?.label ?? Object.values(m.episodes).find((e) => e.file === c)?.label;
      const names = fixedNames(session.edit, labelOf);
      const renames = new Map(session.edit.outputs.map((o, i) => [o.name, names[i]]).filter(([a, b]) => a !== b));
      if (!renames.size) return;
      const next = structuredClone(session.edit);
      next.outputs.forEach((o, i) => { o.name = names[i]; });
      pendingRenames = renames;
      apply(next);
    },
    openAdd: () => host.openAdd(),
    openHook: (tl) => host.openHook(tl),
    affected: (p) => affectedOutputs(session.edit, p?.path),
    errorsFor: (tl) => timelineErrors(host.model().errors, tl, session?.edit),
    qaFor,
    seek: (sec) => host.seek(sec),
    clipInfo,
    jobId: () => host.model().job.jobId,
    fps,
    get edit() {
      return session?.edit ?? null;
    },
  };
  let pendingRenames = null;

  return {
    toolbar,
    actions,
    editor,
    // Mở job: phiên mới (job đang chạy lại / chưa có plan thì không sửa)
    start(model) {
      queued.length = 0;
      session = model.edit && model.rev ? createEditSession({
        api, jobId: model.job.jobId, model,
        onModel: (m) => {
          host.applyModel(m, pendingRenames);
          pendingRenames = null;
          if (nextSelect != null) host.select(nextSelect);
          nextSelect = null;
          syncToolbar();
        },
        onIdle: drain,
        onStatus: (s, code) => {
          toolbar.setStatus(s);
          liveEditor?.setEnabled(s === 'saved' || s === 'invalid');
          if (s === 'invalid' || s === 'conflict') {
            pendingRenames = null;
            nextSelect = null;
            queued.length = 0;
          }
          if (s === 'conflict') toast({ tone: 'warn', messageKey: code === 'JOB_STATE' ? 'studio.save.jobBusy' : 'studio.save.conflictToast', duration: 0 });
          if (s === 'invalid') toast({ tone: 'err', messageKey: 'studio.save.invalidToast' });
          syncToolbar();
        },
      }) : null;
      toolbar.setStatus('saved');
      syncToolbar();
      return Boolean(session);
    },
    get active() {
      return Boolean(session);
    },
    marksFor: (tl) => qaMarks(qa.get(qaKey(tl)), tl, pieceMarks(host.model().errors, tl)),
    sync: syncToolbar,
    flush: () => session?.flush(),
    hasPending: () => Boolean(session?.hasPending()),
    isOwnRev: (rev) => Boolean(session?.isOwnRev(rev)),
    keys: () => (session ? { cut: actions.cut, remove: actions.remove, undo: actions.undo, redo: actions.redo } : null),
  };
}
