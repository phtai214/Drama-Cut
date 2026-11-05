// Đọc Report.csv (builder ghi: UTF-8 BOM, QUOTE_MINIMAL, CRLF) và batch cũ làm tay (có thể LF, cột "EDL length").
// Trả mảng object theo tên cột; file sai định dạng (dấu nháy không đóng, thiếu cột Output) thì ném lỗi.

export function parseCsv(text) {
  const src = String(text ?? '').replace(/^\uFEFF/, '');
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"' && cell === '') quoted = true;
    else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else cell += ch;
  }
  if (quoted) throw new Error('unterminated quote');
  if (cell !== '' || row.length) rows.push([...row, cell]);
  return rows.filter((r) => r.some((c) => c.trim() !== ''));
}

// Cột chuẩn của bảng Creative; "EDL length" (trước F03b) đọc như "Timeline length"
const ALIASES = { 'EDL length': 'Timeline length' };

export function readReport(text) {
  const [head, ...body] = parseCsv(text);
  const keys = (head ?? []).map((k) => ALIASES[k.trim()] ?? k.trim());
  if (!keys.includes('Output')) throw new Error('missing Output column');
  return body.map((cells) => Object.fromEntries(keys.map((k, i) => [k, (cells[i] ?? '').trim()])));
}
