// Scenario, CutPlan.md và Report.csv, port từ engine-reference/build_cuts.py.
import { fixed, hms } from './timecode.js';

export const TABLE_HEAD = ['| # | File | Tập | Src IN | Src OUT | Rec IN | Rec OUT | s |', '|---|---|---|---|---|---|---|---|'];

// Chuỗi báo cáo kiểu "Pay Off E7 + Time + E5", "Hook AI + Time + E5"
export function scenario(type, hookEps, bodyEps, timer) {
  const time = timer ? ' + Time' : '';
  if (type === 'C') return `Hook AI${time} + ${bodyEps[0]}`;
  if ((type === 'A' || type === 'B') && hookEps.length) return `Pay Off ${hookEps[0]}${time} + ${bodyEps[0]}`;
  return `${bodyEps[0]}`;
}

export function bodySection(name, T, epList, rows) {
  return [`## ${name} (body chung, ${hms(T)})`, `- Tập: ${epList.join(' → ')}`, '', ...TABLE_HEAD, ...rows, ''];
}

export function outputSection(o, { type, scen, T, bodyT, hook, lead, used, rows }) {
  return [
    `## ${o.name}  (loại ${type || '-'} · ${scen} · timeline ${hms(T)} · body ${hms(bodyT)})`,
    `- Hook: ${hook.desc ?? ''}${lead ? ` (để trống ${fixed(lead, 0)}s đầu timeline cho hook AI)` : ''}`,
    `- Cliffhanger: ${o.cliff ?? ''}`,
    `- Tập dùng: ${used.join(', ')}`,
    '',
    ...TABLE_HEAD,
    ...rows,
    '',
    ...(o.notes ?? []).map((n) => `- ${n}`),
    '',
  ];
}

export function reportRow(o, { type, scen, hook, hookEps, bodyEps, T, bodyT }) {
  return {
    Output: o.name,
    Type: type,
    Scenario: scen,
    Body: o.body ?? '',
    Hook: hook.desc ?? '',
    'Hook ep': hookEps.join(', ') || (type === 'C' ? 'AI' : ''),
    'Body eps': `${bodyEps[0]}–${bodyEps[bodyEps.length - 1]} (${bodyEps.join(', ')})`,
    'Body length': hms(bodyT),
    'Timeline length': hms(T),
    Cliffhanger: o.cliff ?? '',
  };
}

// csv.DictWriter mặc định của Python: QUOTE_MINIMAL, dòng kết thúc CRLF; thêm BOM cho Excel (utf-8-sig)
function csvField(v) {
  const s = String(v);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function reportCsv(rows) {
  const keys = Object.keys(rows[0]);
  const lines = [keys, ...rows.map((r) => keys.map((k) => r[k]))].map((cells) => `${cells.map(csvField).join(',')}\r\n`);
  return `\uFEFF${lines.join('')}`;
}
