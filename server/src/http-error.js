// Mọi lỗi API trả cùng dạng { error, code } để web hiện thông báo theo code (qua i18n)
export class HttpError extends Error {
  constructor(status, code, message = code, extra = {}) {
    super(message);
    this.status = status;
    this.code = code;
    this.extra = extra;
  }
}

export function errorHandler(err, _req, res, _next) {
  // Body JSON hỏng do express.json() ném ra
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON', code: 'BAD_JSON' });
  if (err instanceof HttpError) return res.status(err.status).json({ error: err.message, code: err.code, ...err.extra });
  console.error('[server]', err);
  return res.status(500).json({ error: 'Internal error', code: 'INTERNAL' });
}
