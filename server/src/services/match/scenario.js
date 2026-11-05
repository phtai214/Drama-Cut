// Đoạn đã khớp → vai trò + chuỗi scenario như Report.csv ("Hook AI + Time + E5", "Pay Off E3 + Time + E3").
// - Đoạn không khớp ở đầu = hook AI, ở cuối = end card, ở giữa = không rõ (thẻ chữ, chuyển cảnh).
// - Body = chuỗi đoạn khớp dài nhất ở cuối video đi tới liên tục theo thứ tự truyện (tập tăng, giây nguồn tăng).
// - Đoạn khớp nằm trước body = payoff (hook loại A/B lấy từ tập).
import { episodeKey } from '../plan-validate.js';
import { FPS } from './frames.js';
import { BACK } from './correlate.js';

const r2 = (x) => Math.round(x * 100) / 100;

// Thứ tự truyện: (vị trí tập, giây nguồn); "trước" cho phép chồng BACK giây (cảnh đứng yên ở điểm cắt khớp sớm)
const before = (p, q) => p.order < q.order || (p.order === q.order && p.src1 <= q.src0 + BACK);

export function toSegments(runs, episodes) {
  return runs.map((r) => {
    const ep = r.ep >= 0 ? episodes[r.ep] : null;
    return {
      label: ep?.label ?? null,
      order: ep?.order ?? null,
      t0: r2(r.a / FPS),
      t1: r2((r.z + 1) / FPS),
      ...(ep ? { src0: r2(r.s1), src1: r2(r.s2 + 1 / FPS) } : {}),
    };
  });
}

export function assignRoles(segments) {
  const segs = segments.map((s) => ({ ...s, role: s.label ? 'body' : 'unknown' }));
  if (!segs.length) return segs;
  if (!segs[0].label) segs[0].role = 'ai-hook';
  if (segs.length > 1 && !segs.at(-1).label) segs.at(-1).role = 'end-card';
  const matched = segs.map((s, i) => (s.label ? i : -1)).filter((i) => i >= 0);
  let start = matched.length - 1;
  while (start > 0 && before(segs[matched[start - 1]], segs[matched[start]])) start--;
  matched.slice(0, Math.max(start, 0)).forEach((i) => { segs[i].role = 'payoff'; });
  return segs;
}

// Chuỗi scenario + tóm tắt từ các đoạn đã có vai trò (dùng cả khi user sửa tay vai trò)
// paidRange: khoảng tập trả phí ([từ, đến]) của job gần nhất có hookRange; có thì tách được loại A (payoff ở tập
// miễn phí) với B (payoff ở tập trả phí), không có thì vẫn "A/B" (nợ F11)
function payoffType(label, range) {
  const key = episodeKey(label);
  if (!range || !key) return 'A/B';
  const [from, to] = range.map(episodeKey);
  const inPaid = from && to && (key[0] > from[0] || (key[0] === from[0] && key[1] >= from[1])) && key[0] <= to[0];
  return inPaid ? 'B' : 'A';
}

export function describe(segs, { timer = true, paidRange = null } = {}) {
  const body = segs.filter((s) => s.role === 'body');
  const payoff = segs.filter((s) => s.role === 'payoff');
  const ai = segs.find((s) => s.role === 'ai-hook');
  const end = segs.find((s) => s.role === 'end-card');
  const hook = ai ? 'Hook AI' : payoff.length ? `Pay Off ${payoff[0].label}` : null;
  const first = body[0]?.label ?? null;
  const time = timer ? ' + Time' : '';
  let scenario = first ?? '';
  if (hook) scenario = first ? `${hook}${time} + ${first}` : hook;
  return {
    scenario,
    type: ai ? 'C' : payoff.length ? payoffType(payoff[0].label, paidRange) : '',
    aiLen: ai ? r2(ai.t1 - ai.t0) : null,
    payoff: payoff.map((s) => ({ label: s.label, src0: s.src0, src1: s.src1, len: r2(s.t1 - s.t0) })),
    bodyEps: [...new Set(body.map((s) => s.label))],
    bodyLen: r2(body.reduce((n, s) => n + s.t1 - s.t0, 0)),
    endCard: end ? r2(end.t1 - end.t0) : null,
  };
}
