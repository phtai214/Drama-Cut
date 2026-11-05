// Chặn trang lạ gọi API local (nợ F11). Server chỉ nghe 127.0.0.1 nhưng trình duyệt vẫn gửi được request tới đó:
// - DNS rebinding: tên miền lạ trỏ về 127.0.0.1 → Host là tên miền lạ → chặn.
// - Trang web khác POST thẳng (CSRF): Origin là trang đó → chặn.
// Chỉ cho Host/Origin là máy này (127.0.0.1, localhost, ::1), cổng nào cũng được (Vite 5173 proxy, server 4317, e2e).
import { HttpError } from './http-error.js';

const LOCAL = new Set(['127.0.0.1', 'localhost', '[::1]', '::1']);

const hostnameOf = (host) => {
  if (!host) return null;
  if (host.startsWith('[')) return host.slice(0, host.indexOf(']') + 1);
  return host.split(':')[0].toLowerCase();
};

export function isLocalHost(host) {
  return LOCAL.has(hostnameOf(host));
}

export function isLocalOrigin(origin) {
  if (!origin || origin === 'null') return origin !== 'null';
  try {
    return LOCAL.has(new URL(origin).hostname.toLowerCase()) || LOCAL.has(`[${new URL(origin).hostname}]`);
  } catch {
    return false;
  }
}

export function hostGuard(req, _res, next) {
  if (!isLocalHost(req.headers.host)) return next(new HttpError(403, 'BAD_HOST', 'Request host is not this machine'));
  if (req.headers.origin !== undefined && !isLocalOrigin(req.headers.origin)) return next(new HttpError(403, 'BAD_ORIGIN', 'Cross-site request blocked'));
  next();
}
