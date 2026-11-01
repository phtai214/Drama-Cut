// Nghe sự kiện server qua SSE. EventSource tự nối lại khi mạng chập chờn, nhưng bỏ cuộc hẳn khi
// server tắt (proxy trả 5xx): lúc đó tự mở lại với độ trễ tăng dần 1s → 30s.
const MIN_DELAY = 1000;
const MAX_DELAY = 30_000;

export function connectEvents({ url = '/api/events', EventSourceImpl = globalThis.EventSource, schedule = setTimeout } = {}) {
  const handlers = new Map();
  let es = null;
  let delay = MIN_DELAY;
  let closed = false;

  const emit = (type, data) => handlers.get(type)?.forEach((fn) => fn(data));

  function attach(type) {
    es?.addEventListener(type, (e) => {
      let data = null;
      try {
        data = JSON.parse(e.data);
      } catch {
        // sự kiện không có JSON: vẫn báo, dữ liệu null
      }
      emit(type, data);
    });
  }

  function open() {
    if (closed) return;
    es = new EventSourceImpl(url);
    es.onopen = () => {
      delay = MIN_DELAY;
      emit('open');
    };
    es.onerror = () => {
      emit('error');
      if (es.readyState !== 2 /* CLOSED */) return;
      schedule(open, delay);
      delay = Math.min(delay * 2, MAX_DELAY);
    };
    for (const type of handlers.keys()) if (type !== 'open' && type !== 'error') attach(type);
  }

  open();

  return {
    // type 'open' báo mỗi lần (nối lại) thành công, để nơi dùng kéo lại dữ liệu có thể đã lỡ
    on(type, fn) {
      if (!handlers.has(type)) {
        handlers.set(type, new Set());
        if (type !== 'open' && type !== 'error') attach(type);
      }
      handlers.get(type).add(fn);
      return () => handlers.get(type).delete(fn);
    },
    close() {
      closed = true;
      es?.close();
    },
  };
}
