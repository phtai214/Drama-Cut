// Ước tính thời gian còn lại của job: mỗi bước tốn bao nhiêu giây cho một phút video. Bắt đầu từ hằng số đo trên
// Gold Digger (Apple Silicon), rồi tự chỉnh theo các bước vừa chạy thật (không tính bước lấy từ cache).
import { stepOf, hasErrors } from './job-state.js';
import { ESTIMATE } from '../jobs/estimate.js';

export const RATE = {
  measure: 6, // giây / phút video: đếm frame + scene detect + đầu/đuôi (đo 03/11/2026, 2 luồng + VideoToolbox)
  frame: 8, // contact sheet + chọn thumbnail (+ sheet hook: ~11)
  whisper: 30, // whisper-cli large-v3-turbo -t 4 (đo E2 Gold Digger: 9,4s cho 19s)
  srt: 0.05, // đọc SRT: gần như tức thì
  ocr: 25, // F20: đọc sub in sẵn bằng Vision (EP1 Bound by the Blood Pendant: 59s cho 2,3 phút)
};

const speechKey = (ep) => (ep.ocr ? 'ocr' : ep.srt ? 'srt' : 'whisper');
const rateKey = (step, ep) => (step === 'speech' ? speechKey(ep) : step);

export function createRates(initial = RATE) {
  const learned = {};
  return {
    // Trung bình trượt để một tập lạ không làm số nhảy loạn
    learn(step, ep, ms) {
      const minutes = ep.dur / 60;
      if (minutes < 0.05) return;
      const k = rateKey(step, ep);
      const r = ms / 1000 / minutes;
      learned[k] = learned[k] == null ? r : learned[k] * 0.6 + r * 0.4;
    },
    get: (step, ep) => learned[rateKey(step, ep)] ?? initial[rateKey(step, ep)],
  };
}

// Bước Claude (cả job): hằng số của Wizard bước 4, theo số tập xem ảnh
const claudeSec = (state) => ESTIMATE.claudeBaseSec + state.episodes.filter((e) => e.view).length * ESTIMATE.claudeSecPerView;

// Giây còn lại: bước đang chạy tính phần chưa xong, bước chờ tính đủ
export function estimateRemaining(state, rates) {
  let sec = 0;
  for (const t of state.tasks) {
    const s = stepOf(state, t);
    if (s.status !== 'pending' && s.status !== 'running') continue;
    // Có bước máy lỗi thì Claude không chạy (nextTask chặn): không tính vào thời gian còn lại
    if (t.ep == null && s.status === 'pending' && hasErrors(state)) continue;
    const ep = state.episodes.find((e) => e.label === t.ep);
    const full = t.ep == null ? claudeSec(state) : rates.get(t.step, ep) * (ep.dur / 60);
    sec += s.status === 'running' ? full * (1 - s.pct) : full;
  }
  return Math.round(sec);
}
