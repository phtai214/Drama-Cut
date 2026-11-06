// Hàm thuần cho công cụ dựng F13: nhập timecode để nhảy, marker theo timeline, nhích mép đoạn theo frame.
import { roundHalfEven } from './studio-model.js';

// "01:02:03:04" (giờ:phút:giây:frame) · "2:03:04" · "2:03" (phút:giây) · "75" / "75.5" (giây) → giây; sai → null
export function parseTimecode(text, fps) {
  const s = String(text ?? '').trim();
  if (!s) return null;
  if (/^\d+(\.\d+)?$/.test(s)) return Number(s);
  const parts = s.split(/[:;.]/).map((p) => (/^\d+$/.test(p) ? Number(p) : NaN));
  if (parts.some(Number.isNaN) || parts.length < 2 || parts.length > 4) return null;
  const nb = roundHalfEven(fps);
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  const [hh, mm, ss, ff] = parts.length === 4 ? parts : [0, ...parts];
  if (mm > 59 || ss > 59 || ff >= nb) return null;
  return hh * 3600 + mm * 60 + ss + ff / fps;
}

// Marker: { id, t, label }; giữ thứ tự theo thời gian, hai marker cách nhau < 1 frame coi là một
export function addMarker(list, t, label, fps = 24) {
  if (list.some((m) => Math.abs(m.t - t) < 1 / fps)) return list;
  const id = Math.max(0, ...list.map((m) => m.id)) + 1;
  return [...list, { id, t, label }].sort((a, b) => a.t - b.t);
}

export const removeMarker = (list, id) => list.filter((m) => m.id !== id);

// Marker kế tiếp / trước playhead (dir = 1 / -1); không có thì null
export function nextMarker(list, t, dir) {
  const eps = 1e-3;
  const pool = dir > 0 ? list.filter((m) => m.t > t + eps) : list.filter((m) => m.t < t - eps).reverse();
  return pool[0] ?? null;
}

// Nhích mép in/out của đoạn nguồn [a, b] đi n frame của clip; giữ tối thiểu 1 frame, không ra ngoài [0, dur]
export function nudgeEdge({ a, b }, edge, frames, { cfps, dur = null }) {
  const step = frames / cfps;
  const min = 1 / cfps;
  const snapF = (x) => roundHalfEven(x * cfps) / cfps;
  if (edge === 'in') return snapF(Math.max(0, Math.min(a + step, b - min)));
  return snapF(Math.max(a + min, dur ? Math.min(b + step, dur) : b + step));
}

// localStorage theo job + timeline; trình duyệt chặn bộ nhớ thì vẫn dùng được trong phiên
const KEY = (jobId, name) => `dramacut.markers.${jobId}.${name}`;
export function loadMarkers(jobId, name) {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY(jobId, name)) ?? '[]');
    return Array.isArray(raw) ? raw.filter((m) => Number.isFinite(m?.t) && Number.isInteger(m?.id)) : [];
  } catch {
    return [];
  }
}
export function saveMarkers(jobId, name, list) {
  try {
    if (list.length) localStorage.setItem(KEY(jobId, name), JSON.stringify(list));
    else localStorage.removeItem(KEY(jobId, name));
  } catch { /* chế độ riêng tư: chỉ giữ trong phiên */ }
}
