// Xuất từng phần từ Studio (Trace 09/11/2026): editor sửa xong một creative / một body, chọn đúng phần đó rồi xuất,
// không phải xuất lại cả batch. Vẫn dựng cả plan một lần (SRT luôn khớp XML), rồi chỉ giữ file của phần đã chọn.
// Hàm thuần: danh sách phần, lỗi nào thuộc phần đã chọn, file nào của phần nào.
// Thêm "hook riêng" (09/11/2026): hook A/B của từng creative xuất thành timeline chỉ có đoạn hook, tên như chế độ
// Chỉ xuất hook (<SHOW>_Hook<A|B><n>_E<tập>_<Mo_ta>, export-hooks.js), để editor chọn đúng hook mình cần.
import { hooksOnlyPlan } from './export-hooks.js';
import { segmentsLength } from './builder/index.js';

// Mọi timeline xuất được: body trước (B1, B2…), rồi creative theo thứ tự plan
// Mọi timeline xuất được: body trước (B1, B2…), rồi creative theo thứ tự plan, rồi hook riêng của A/B.
// Hook riêng: cùng thứ tự lọc với hooksOnlyPlan nên tên khớp từng cái; index = vị trí creative gốc (lọc lỗi)
export function planParts(plan) {
  const bodies = Object.keys(plan.bodies ?? {}).map((bn) => ({ name: `${plan.show}_${bn}`, kind: 'body', body: bn }));
  const outputs = plan.outputs.map((o, i) => ({ name: o.name, kind: 'output', type: o.type ?? null, body: o.body ?? null, index: i }));
  const sources = plan.outputs.map((o, i) => ({ o, i })).filter(({ o }) => (o.type === 'A' || o.type === 'B') && o.hook?.segments?.length);
  const hooks = hooksOnlyPlan(plan).outputs.map((ho, k) => ({ name: ho.name, kind: 'hook', type: ho.type, of: sources[k].o.name, index: sources[k].i, len: segmentsLength(plan, ho.segments) }));
  return [...bodies, ...outputs, ...hooks];
}

// Tên phần user chọn → phần thật (bỏ tên lạ, giữ thứ tự của plan)
export function pickParts(plan, names) {
  const want = new Set(names);
  return planParts(plan).filter((p) => want.has(p.name));
}

// Lỗi chặn chỉ tính lỗi của phần đã chọn: đoạn của creative đó, body nó dùng, và lỗi schema (plan hỏng cả file).
// B2 đang lỗi vẫn xuất được V1 dùng B1.
export function partErrors(errors, parts) {
  const bodies = new Set(parts.map((p) => p.body).filter(Boolean));
  const outputs = new Set(parts.filter((p) => p.kind === 'output').map((p) => p.index));
  // Hook riêng: chỉ lỗi của đoạn hook creative đó (body không liên quan)
  const hooks = new Set(parts.filter((p) => p.kind === 'hook').map((p) => p.index));
  return errors.filter((e) => {
    if (e.rule === 'schema') return true;
    const p = String(e.path ?? '');
    const b = /^bodies\.([^[.]+)/.exec(p);
    if (b) return bodies.has(b[1]);
    const o = /^outputs\[(\d+)\](\.hook)?/.exec(p);
    if (!o) return false;
    return outputs.has(Number(o[1])) || (Boolean(o[2]) && hooks.has(Number(o[1])));
  });
}

// File builder của một phần: "<tên>/<tên>.xml|srt|edl" → tên file trong thư mục riêng của phần
export const filesOf = (files, name) => files.filter((f) => f.rel.startsWith(`${name}/`)).map((f) => ({ ...f, rel: f.rel.slice(name.length + 1) }));
