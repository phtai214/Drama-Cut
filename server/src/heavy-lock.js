// Khe "việc nặng" dùng chung cả máy (nợ F08, F11): hàng đợi phân tích, render preview, quét ngược video export
// đều giải mã video bằng ffmpeg. Chạy song song làm máy nóng và chậm cả hai, nên lần lượt vào khe (FIFO).
// Đang chờ mà bị hủy (signal) thì rời hàng, không chiếm khe.
export function createHeavyLock() {
  const waiters = [];
  let held = false;

  function release() {
    const next = waiters.shift();
    if (next) next.resolve();
    else held = false;
  }

  function acquire(signal) {
    if (signal?.aborted) return Promise.reject(signal.reason ?? new Error('aborted'));
    if (!held) {
      held = true;
      return Promise.resolve();
    }
    return new Promise((resolve, reject) => {
      const w = { resolve };
      waiters.push(w);
      signal?.addEventListener('abort', () => {
        const i = waiters.indexOf(w);
        if (i < 0) return;
        waiters.splice(i, 1);
        reject(signal.reason ?? new Error('aborted'));
      }, { once: true });
    });
  }

  return {
    async run(fn, { signal } = {}) {
      await acquire(signal);
      try {
        return await fn();
      } finally {
        release();
      }
    },
    get busy() {
      return held;
    },
  };
}
