// "Chỉ xuất hook" từ Studio (F09): plan đầy đủ → plan chỉ có hook A/B làm timeline rời, đặt tên như chế độ hook
// của skill: <SHOW>_Hook<A|B><n>_E<tập>_<Mo_ta_khong_dau> (n đếm riêng từng loại, theo thứ tự creative).
const MAX_WORDS = 4;

// "Pay Off E8: Alexander nhảy xuống hồ" → "Alexander_nhay_xuong_ho" (bỏ dấu, chỉ A-Z a-z 0-9 _)
export function slugDesc(desc) {
  const words = String(desc ?? '')
    .replace(/^(pay\s*off|payoff|hook)\s+E[\d.]+\s*:\s*/i, '')
    .normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[đĐ]/g, (c) => (c === 'đ' ? 'd' : 'D'))
    .replace(/[^A-Za-z0-9]+/g, ' ').trim().split(/\s+/).filter(Boolean);
  return words.slice(0, MAX_WORDS).join('_') || 'Hook';
}

export function hooksOnlyPlan(plan) {
  const count = { A: 0, B: 0 };
  const outputs = plan.outputs
    .filter((o) => (o.type === 'A' || o.type === 'B') && o.hook?.segments?.length)
    .map((o) => {
      count[o.type] += 1;
      const label = plan.clips[o.hook.segments[0][0]]?.label ?? 'E0';
      return { name: `${plan.show}_Hook${o.type}${count[o.type]}_${label}_${slugDesc(o.hook.desc)}`, type: o.type, segments: o.hook.segments, hook: { desc: o.hook.desc ?? '' } };
    });
  return { ...plan, bodies: {}, outputs };
}
