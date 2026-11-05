// Phiên sửa plan của một job (F09): giữ bản đang sửa + lịch sử undo/redo, gom các lần sửa sát nhau thành một PUT,
// gửi kèm rev; server dựng lại timeline + chạy validator rồi trả về, Studio vẽ lại theo bản server.
// Mất kết nối thì giữ phần chưa lưu và thử lại; plan đổi ở chỗ khác (409) thì báo, không ghi đè.
// Server từ chối thao tác (sai cấu trúc…) thì quay về bản server nhận gần nhất: thao tác trên timeline dùng vị trí đoạn
// theo bản server, nên không thể giữ các bước sau một bước hỏng.
import { createHistory } from '../../state/undo-redo.js';

const SAVE_DELAY_MS = 300;
const RETRY_MS = 3000;
const enc = encodeURIComponent;
const REJECTED = ['VALIDATION', 'CLIP_UNKNOWN', 'EPISODE_NOT_ANALYZED'];

// status: saved | saving | offline | conflict | invalid
// onIdle: chạy khi không còn gì chờ lưu (Studio chạy tiếp thao tác đã xếp hàng)
export function createEditSession({ api, jobId, model, onModel, onStatus, onIdle }) {
  const history = createHistory();
  let edit = structuredClone(model.edit);
  // Bản server đã nhận gần nhất
  let lastSaved = edit;
  let rev = model.rev;
  // Các rev do chính phiên này lưu: SSE plan-saved của chúng không phải "tab khác vừa sửa"
  const own = new Set();
  let pending = false;
  let inflight = null;
  let timer = 0;
  let status = 'saved';
  let idle = Promise.resolve();
  let markIdle = () => {};

  const setStatus = (s, detail) => {
    status = s;
    onStatus?.(s, detail);
  };
  const busy = () => pending || Boolean(inflight);
  function settle() {
    if (busy()) return;
    markIdle();
    idle = Promise.resolve();
    onIdle?.();
  }

  async function send() {
    clearTimeout(timer);
    if (inflight || !pending || status === 'conflict') return;
    pending = false;
    const sent = edit;
    setStatus('saving');
    inflight = (async () => {
      try {
        const m = await api(`/results/${enc(jobId)}/plan`, { method: 'PUT', body: { rev, bodies: sent.bodies, outputs: sent.outputs, sub: sent.sub } });
        rev = m.rev;
        own.add(rev);
        lastSaved = sent;
        // Đã sửa tiếp trong lúc chờ: bản này cũ rồi, đợi lần lưu sau
        if (!pending) {
          setStatus('saved');
          onModel(m);
        }
      } catch (err) {
        if (err.code === 'PLAN_CHANGED' || err.code === 'JOB_STATE') {
          pending = false;
          setStatus('conflict', err.code);
        } else if (REJECTED.includes(err.code)) {
          edit = lastSaved;
          pending = false;
          history.clear();
          setStatus('invalid', err.code);
        } else {
          pending = true;
          setStatus('offline');
          timer = setTimeout(send, RETRY_MS);
        }
      }
    })();
    await inflight;
    inflight = null;
    if (pending && status !== 'offline' && status !== 'conflict') send();
    else settle();
  }

  function schedule() {
    if (!busy()) idle = new Promise((r) => { markIdle = r; });
    pending = true;
    setStatus('saving');
    clearTimeout(timer);
    timer = setTimeout(send, SAVE_DELAY_MS);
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
    // Đang chờ lưu: timeline chưa phản ánh bản đang sửa, không nhận thao tác theo vị trí đoạn
    busy,
    // Một thao tác = một bước undo
    apply(next) {
      if (!next || status === 'conflict' || busy()) return false;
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
      await this.flush();
      if (status !== 'saved' && status !== 'invalid') return false;
      const m = await api(`/results/${enc(jobId)}/plan/restore`, { method: 'POST', body: { rev } });
      history.record(edit);
      edit = structuredClone(m.edit);
      lastSaved = edit;
      rev = m.rev;
      own.add(rev);
      setStatus('saved');
      onModel(m);
      return true;
    },
    // Gửi ngay phần chưa lưu; trả về khi đã lưu xong hết (hoặc hỏng/ngoại tuyến)
    async flush() {
      // Ngoại tuyến / xung đột: không chờ (bộ hẹn giờ tự thử lại), báo ngay cho nơi gọi
      if (status === 'offline' || status === 'conflict') return status;
      if (pending && !inflight) send();
      await idle;
      return status;
    },
    hasPending: busy,
    isOwnRev: (r) => own.has(r),
  };
}
