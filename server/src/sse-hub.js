// Phát sự kiện server → web qua SSE. Heartbeat giữ kết nối qua proxy và giúp phát hiện client đã đóng.
export function createSseHub({ heartbeatMs = 15_000 } = {}) {
  const clients = new Set();
  let timer = null;

  const write = (res, chunk) => {
    try {
      res.write(chunk);
    } catch {
      clients.delete(res);
    }
  };

  function startHeartbeat() {
    if (timer) return;
    timer = setInterval(() => clients.forEach((res) => write(res, ': ping\n\n')), heartbeatMs);
    timer.unref?.();
  }

  function handler(req, res) {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    });
    res.write('retry: 2000\n\n');
    clients.add(res);
    startHeartbeat();
    req.on('close', () => {
      clients.delete(res);
      if (!clients.size) {
        clearInterval(timer);
        timer = null;
      }
    });
  }

  function broadcast(type, data = {}) {
    const chunk = `event: ${type}\ndata: ${JSON.stringify(data)}\n\n`;
    clients.forEach((res) => write(res, chunk));
  }

  return { handler, broadcast, size: () => clients.size };
}
