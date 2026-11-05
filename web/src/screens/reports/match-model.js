// Tab Quét ngược (hàm thuần): vai trò đoạn, dải scenario (phần trăm bề rộng theo thời gian thật, mọi video cùng
// một thang để so độ dài), chữ scenario đang hiện (sửa tay thắng chữ máy), tóm tắt cho dòng kết quả.
import { episodeTone } from '../studio/studio-model.js';

export const ROLES = ['ai-hook', 'payoff', 'body', 'end-card', 'unknown'];
// Đoạn không khớp tập nào chỉ được là hook AI / end card / không rõ
export const rolesFor = (seg) => (seg.label ? ['payoff', 'body', 'unknown'] : ['ai-hook', 'end-card', 'unknown']);

export const shownScenario = (v) => v.scenarioManual ?? v.scenario ?? '';

const r1 = (x) => (Math.round(x * 10) / 10).toFixed(1);
export const secText = (x) => (x == null ? '–' : `${r1(x)}s`);
export const mmss = (x) => {
  const s = Math.max(0, Math.round(x ?? 0));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

// Phần trăm trong dải của chính video; bề rộng cả dải theo trackWidth (mọi video cùng thang để so độ dài)
export const trackWidth = (v, scale) => (scale ? Math.min(100, ((v.dur ?? 0) / scale) * 100) : 100);

export function stripParts(v) {
  const total = v.dur || 1;
  return (v.segments ?? []).map((s) => ({
    ...s,
    left: (s.t0 / total) * 100,
    width: Math.max(0.2, ((s.t1 - s.t0) / total) * 100),
    tone: s.label ? episodeTone(s.label) : null,
  }));
}

export const maxDur = (videos) => Math.max(0, ...(videos ?? []).map((v) => v.dur ?? 0));

export const isActive = (rec) => rec && (rec.status === 'queued' || rec.status === 'running');

// "E3 25.7–133.0s"
export const sourceText = (s) => (s.label ? `${s.label} ${r1(s.src0)}–${r1(s.src1)}s` : '');

export function doneCount(rec) {
  const v = rec?.videos ?? [];
  return { done: v.filter((x) => x.status === 'done').length, error: v.filter((x) => x.status === 'error').length, total: v.length };
}
