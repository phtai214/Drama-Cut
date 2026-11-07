// Tab Creative (hàm thuần): lọc theo chữ / phim / tuần / loại / trạng thái giao, số đếm cho bộ lọc, sắp xếp,
// chữ để dán cột Scenario vào sheet lead, CSV theo đúng các dòng đang xem.
import { normalize } from '../../lib/fuzzy.js';

export const TYPES = ['A', 'B', 'C'];
export const STATES = ['delivered', 'pending', 'hooks'];
// Cột CSV như sheet lead (docs/04 S6)
export const CSV_COLUMNS = ['film', 'output', 'type', 'scenario', 'body', 'bodyEps', 'hook', 'hookEp', 'bodyLen', 'timelineLen', 'cliff', 'batch', 'date'];

export const rowState = (r) => (r.hooksOnly ? 'hooks' : r.delivered ? 'delivered' : 'pending');
export const filmKey = (r) => r.seriesId ?? r.title;
// Loại để hiện / lọc: creative thường có `type`; dòng chỉ hook (F15) lấy A/B từ tên "<SHOW>_HookA1_…"
export const typeOf = (r) => (TYPES.includes(r.type) ? r.type : /_Hook([AB])\d/.exec(r.output ?? '')?.[1] ?? null);

export function filmOptions(rows) {
  const seen = new Map();
  for (const r of rows) if (!seen.has(filmKey(r))) seen.set(filmKey(r), r.title);
  return [...seen].map(([value, label]) => ({ value, label })).sort((a, b) => a.label.localeCompare(b.label));
}

// Tuần có dữ liệu, mới trước: { value: '2026-W45', week: 45, start: '2026-11-02' }
export function weekOptions(rows) {
  const weeks = [...new Set(rows.map((r) => r.week).filter(Boolean))].sort().reverse();
  return weeks.map((w) => ({ value: w, week: Number(w.slice(6)), start: mondayOf(w) }));
}

function mondayOf(week) {
  const [y, w] = [Number(week.slice(0, 4)), Number(week.slice(6))];
  const jan4 = new Date(y, 0, 4);
  const d = new Date(jan4);
  d.setDate(jan4.getDate() - ((jan4.getDay() + 6) % 7) + (w - 1) * 7);
  return d;
}

const pass = (set, v) => !set.size || set.has(v);

function matchQuery(r, q) {
  if (!q) return true;
  const hay = normalize([r.output, r.title, r.scenario, r.hook, r.cliff, r.batch].join(' '));
  return normalize(q).split(/\s+/).filter(Boolean).every((w) => hay.includes(w));
}

const keep = (r, f, skip) => matchQuery(r, f.q)
  && (skip === 'films' || pass(f.films, filmKey(r)))
  && (skip === 'weeks' || pass(f.weeks, r.week))
  && (skip === 'types' || pass(f.types, typeOf(r)))
  && (skip === 'states' || pass(f.states, rowState(r)));

export const filterRows = (rows, f) => rows.filter((r) => keep(r, f));
export const isFiltering = (f) => Boolean(f.q || f.films.size || f.weeks.size || f.types.size || f.states.size);

// Số đếm của mỗi bộ lọc tính trên các dòng qua mọi bộ lọc khác (kiểu faceted filter của shadcn)
export function facetCounts(rows, f) {
  const count = (skip, key) => rows.filter((r) => keep(r, f, skip)).reduce((m, r) => {
    const k = key(r);
    if (k != null) m[k] = (m[k] ?? 0) + 1;
    return m;
  }, {});
  return { films: count('films', filmKey), weeks: count('weeks', (r) => r.week), types: count('types', typeOf), states: count('states', rowState) };
}

// "3:39.54" → giây (sắp xếp cột độ dài)
export const lenSec = (s) => {
  const m = /^(\d+):(\d+(?:\.\d+)?)$/.exec(s ?? '');
  return m ? Number(m[1]) * 60 + Number(m[2]) : -1;
};

const SORTERS = {
  output: (r) => r.output,
  type: (r) => r.type,
  scenario: (r) => r.scenario,
  timelineLen: (r) => lenSec(r.timelineLen),
  bodyLen: (r) => lenSec(r.bodyLen),
  batch: (r) => r.date,
};
const collator = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });

export function sortRows(rows, { id, dir } = {}) {
  const key = SORTERS[id];
  if (!key) return rows;
  const sign = dir === 'desc' ? -1 : 1;
  return [...rows].sort((a, b) => {
    const x = key(a);
    const y = key(b);
    return sign * (typeof x === 'number' ? x - y : collator.compare(String(x), String(y)));
  });
}

// Dán vào sheet: mỗi dòng một ô, theo đúng thứ tự đang xem
export const scenarioColumn = (rows) => rows.map((r) => r.scenario).join('\n');

const pad2 = (n) => String(n).padStart(2, '0');
export const dateText = (iso) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}/${d.getFullYear()}`;
};

const cell = (r, col) => ({ film: r.title, date: dateText(r.date) }[col] ?? r[col] ?? '');
const field = (v) => (/[",\r\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));

// headers: nhãn cột theo ngôn ngữ đang dùng; UTF-8 BOM + CRLF để Excel / Google Sheets đọc đúng tiếng Việt, Hàn
export function toCsv(rows, headers) {
  const lines = [headers, ...rows.map((r) => CSV_COLUMNS.map((c) => cell(r, c)))];
  return `\uFEFF${lines.map((l) => l.map(field).join(',')).join('\r\n')}\r\n`;
}

// F15: tóm tắt các dòng đang xem cho dải thẻ đầu tab Creative
export function summarize(rows) {
  const types = { A: 0, B: 0, C: 0 };
  const states = { delivered: 0, pending: 0, hooks: 0 };
  let seconds = 0;
  for (const r of rows) {
    const ty = typeOf(r);
    if (ty) types[ty] += 1;
    states[rowState(r)] += 1;
    seconds += Math.max(0, lenSec(r.timelineLen));
  }
  return {
    total: rows.length, types, states, seconds,
    films: new Set(rows.map(filmKey)).size,
    batches: new Set(rows.map((r) => `${filmKey(r)}|${r.batch}`)).size,
  };
}

// 4312.5 → "1:11:52"
export function clockLen(sec) {
  const s = Math.round(sec);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}
