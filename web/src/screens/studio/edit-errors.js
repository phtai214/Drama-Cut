// Lỗi validator (model.errors) theo timeline và theo piece để vẽ badge, liệt kê trong Inspector, chặn Xuất.
// Đường dẫn lỗi theo plan-validate: "bodies.B1[3]", "outputs[0].hook.segments[0]", "outputs[2]", "/bodies"; cut-dialogue = tên timeline.

// ['bodies','B1',3] → 'bodies.B1[3]'; ['outputs',0,'hook','segments',0] → 'outputs[0].hook.segments[0]'
export const pathKey = (path) => path.reduce((s, k, i) => (typeof k === 'number' ? `${s}[${k}]` : i ? `${s}.${k}` : k), '');

export const isBlocking = (e) => e.level !== 'warning';
export const blockingErrors = (errors) => (errors ?? []).filter(isBlocking);

const startsAt = (p, key) => p === key || p.startsWith(`${key}.`) || p.startsWith(`${key}[`);

// Lỗi liên quan một timeline: của body nó dùng, của creative đó, của cả plan ("/bodies", "/outputs"), cắt câu theo tên
export function timelineErrors(errors, tl, edit) {
  const oi = edit?.outputs.findIndex((o) => o.name === tl.name) ?? -1;
  const body = tl.kind === 'body' ? tl.body : edit?.outputs[oi]?.body;
  return (errors ?? []).filter((e) => {
    const p = e.path ?? '';
    if (e.rule === 'cut-dialogue') return p === tl.name;
    if (p.startsWith('/')) return true;
    if (body && startsAt(p, `bodies.${body}`)) return true;
    return oi >= 0 && startsAt(p, `outputs[${oi}]`);
  });
}

// index piece → 'err' | 'warn' (lỗi nặng nhất trên đúng đoạn đó)
export function pieceMarks(errors, tl) {
  const marks = new Map();
  (tl.pieces ?? []).forEach((p, i) => {
    const key = pathKey(p.path);
    for (const e of errors ?? []) {
      if (!startsAt(e.path ?? '', key)) continue;
      if (isBlocking(e)) marks.set(i, 'err');
      else if (!marks.has(i)) marks.set(i, 'warn');
    }
  });
  return marks;
}

// Tên creative <SHOW>_V<n>_E<từ>-<đến> theo tập đầu/cuối body hiện tại (sau khi sửa body, luật name-eps)
export function fixedNames(edit, labelOf) {
  return edit.outputs.map((o) => {
    const segs = o.body ? edit.bodies[o.body] : o.segments;
    const m = /^(.*)_E[\d.]+-[\d.]+$/.exec(o.name);
    if (!m || !segs?.length) return o.name;
    const ep = (c) => labelOf(c)?.replace(/^E/, '') ?? '';
    return `${m[1]}_E${ep(segs[0][0])}-${ep(segs.at(-1)[0])}`;
  });
}
