// Ước tính cho Wizard bước 4: thời gian (đo + Whisper + Claude) và mức quota Claude.
// Công thức thô có chủ đích (F05 spec): chỉ để editor biết job dài cỡ nào. Phần máy chỉnh theo số đo thật F06
// (Gold Digger E1–E4: 82s cho 5,2 phút video); phần Claude chỉnh ở F07.
export const ESTIMATE = {
  analyzeSecPerMin: 15, // đếm frame + scene detect + đầu/đuôi + contact sheet (+ sheet hook) cho mỗi phút tập được xem
  whisperSecPerMin: 30, // whisper-cli large-v3-turbo trên Apple Silicon, mỗi phút tập thiếu SRT
  claudeBaseSec: 120, // đọc SRT cả bộ + lên plan
  claudeSecPerView: 25, // mỗi tập Claude xem contact sheet
  quota: { low: 10, mid: 25 }, // số tập xem ảnh: ≤10 thấp, ≤25 vừa, còn lại cao
};

const minutes = (eps) => eps.reduce((s, e) => s + (e.dur ?? 0), 0) / 60;

// read/view: danh sách tập (có dur, srt) → { totalSec, parts, quota, viewCount, whisperCount }
export function estimateJob({ read, view }) {
  const noSrt = read.filter((e) => !e.srt);
  const parts = {
    analyze: Math.round(minutes(view) * ESTIMATE.analyzeSecPerMin),
    whisper: Math.round(minutes(noSrt) * ESTIMATE.whisperSecPerMin),
    claude: ESTIMATE.claudeBaseSec + view.length * ESTIMATE.claudeSecPerView,
  };
  const n = view.length;
  const quota = n <= ESTIMATE.quota.low ? 'low' : n <= ESTIMATE.quota.mid ? 'mid' : 'high';
  return { totalSec: parts.analyze + parts.whisper + parts.claude, parts, quota, viewCount: n, whisperCount: noSrt.length };
}
