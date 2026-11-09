// Xuất từng phần từ Studio (Trace 09/11/2026): editor sửa xong một creative / một body, chọn đúng phần đó rồi xuất,
// không phải xuất lại cả batch. Vẫn dựng cả plan một lần (SRT luôn khớp XML), rồi chỉ giữ file của phần đã chọn.
// Hàm thuần: danh sách phần, lỗi nào thuộc phần đã chọn, file nào của phần nào.

// Mọi timeline xuất được: body trước (B1, B2…), rồi creative theo thứ tự plan
export function planParts(plan) {
  const bodies = Object.keys(plan.bodies ?? {}).map((bn) => ({ name: `${plan.show}_${bn}`, kind: 'body', body: bn }));
  const outputs = plan.outputs.map((o, i) => ({ name: o.name, kind: 'output', type: o.type ?? null, body: o.body ?? null, index: i }));
  return [...bodies, ...outputs];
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
  return errors.filter((e) => {
    if (e.rule === 'schema') return true;
    const p = String(e.path ?? '');
    const b = /^bodies\.([^[.]+)/.exec(p);
    if (b) return bodies.has(b[1]);
    const o = /^outputs\[(\d+)\]/.exec(p);
    return o ? outputs.has(Number(o[1])) : false;
  });
}

// File builder của một phần: "<tên>/<tên>.xml|srt|edl" → tên file trong thư mục riêng của phần
export const filesOf = (files, name) => files.filter((f) => f.rel.startsWith(`${name}/`)).map((f) => ({ ...f, rel: f.rel.slice(name.length + 1) }));
