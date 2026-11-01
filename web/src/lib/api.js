// Gọi server qua /api (Vite proxy sang 127.0.0.1:4317). Lỗi luôn thành ApiError có code để hiện qua i18n.
export class ApiError extends Error {
  constructor(status, code, body = {}) {
    super(body.error || code);
    this.status = status;
    this.code = code;
    this.body = body;
  }
}

export async function api(path, { method = 'GET', body, signal, keepalive, fetchImpl = globalThis.fetch } = {}) {
  let res;
  try {
    res = await fetchImpl(`/api${path}`, {
      method,
      signal,
      keepalive,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (err) {
    if (err.name === 'AbortError') throw err;
    throw new ApiError(0, 'OFFLINE');
  }
  const data = await res.json().catch(() => ({}));
  // Proxy của Vite trả 5xx không có code khi server Node chưa chạy
  if (!res.ok) throw new ApiError(res.status, data.code || (res.status >= 500 ? 'OFFLINE' : 'HTTP'), data);
  return data;
}
