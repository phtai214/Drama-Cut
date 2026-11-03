// Phiên sửa plan của một job (F09): giữ bản đang sửa + lịch sử undo/redo, gom các lần sửa sát nhau thành một PUT,
// gửi kèm rev; server dựng lại timeline + chạy validator rồi trả về, Studio vẽ lại theo bản server.
// Mất kết nối thì giữ phần chưa lưu và thử lại; plan đổi ở chỗ khác (409) thì báo, không ghi đè.
import { createHistory } from '../../state/undo-redo.js';

const SAVE_DELAY_MS = 300;
const RETRY_MS = 3000;
const enc = encodeURIComponent;

// status: saved | saving | offline | conflict | invalid
export function createEditSession({ api, jobId, model, onModel, onStatus }) {
  const history = createHistory();
  let edit = structuredClone(model.edit);
  let rev = model.rev;
  let pending = false;
  let inflight = false;
  let timer = 0;
  let status = 'saved';

  const setStatus = (s, detail) => {
    status = s;
    onStatus?.(s, detail);
  };

  async function flush() {
    clearTimeout(timer);
    if (inflight || !pending || status === 'conflict') return;
    inflight = true;
    pending = false;
    setStatus('saving');
    try {
      const m = await api(`/results/${enc(jobId)}/plan`, { method: 'PUT', body: { rev, bodies: edit.bodies, outputs: edit.outputs, sub: edit.sub } });
      rev = m.rev;
      // Đã sửa tiếp trong lúc chờ: bản này cũ rồi, đợi lần lưu sau
      if (!pending) {
        setStatus('saved');
        onModel(m);
      }
    } catch (err) {
      if (err.code === 'PLAN_CHANGED' || err.code === 'JOB_STATE') setStatus('conflict', err.code);
      else if (err.code === 'VALIDATION' || err.code === 'CLIP_UNKNOWN' || err.code === 'EPISODE_NOT_ANALYZED') {
        // Server từ chối thao tác này: lùi về bản trước để không kẹt
        setStatus('invalid', err.code);
        const prev = history.undo(edit);
        if (prev) edit = prev;
        history.dropRedo();
      } else {
        pending = true;
        setStatus('offline');
        timer = setTimeout(flush, RETRY_MS);
      }
    } finally {
      inflight = false;
      if (pending && status !== 'offline' && status !== 'conflict') flush();
    }
  }

  function schedule() {
    pending = true;
    clearTimeout(timer);
    timer = setTimeout(flush, SAVE_DELAY_MS);
  }

  return {
    get edit() {
      return edit;
    },
    get status() {
      return status;
    },
    canUndo: () => history.canUndo(),
    canRedo: () => history.canRedo(),
    // Một thao tác = một bước undo
    apply(next) {
      if (!next || status === 'conflict') return false;
      history.record(edit);
      edit = next;
      schedule();
      return true;
    },
    undo() {
      const prev = status !== 'conflict' && history.undo(edit);
      if (!prev) return false;
      edit = prev;
      schedule();
      return true;
    },
    redo() {
      const next = status !== 'conflict' && history.redo(edit);
      if (!next) return false;
      edit = next;
      schedule();
      return true;
    },
    // Về bản Claude: thành một bước undo (undo quay lại bản đã sửa)
    async restore() {
      await flush();
      const m = await api(`/results/${enc(jobId)}/plan/restore`, { method: 'POST' });
      history.record(edit);
      edit = structuredClone(m.edit);
      rev = m.rev;
      setStatus('saved');
      onModel(m);
    },
    // Rời màn: gửi ngay phần chưa lưu
    flush,
    hasPending: () => pending || inflight,
  };
}
