// Batch làm tay chỉ có _Docs/<SHOW>_CutPlan.md, không có Report.csv (vd. JEM_Batch01, nợ F11): dựng lại các cột
// Report.csv từ phần đầu mỗi output của CutPlan (cùng định dạng build_cuts.py, cả bản cũ "Ep1" lẫn bản mới "E1"):
//   ## GD_V10_E6-9  (loại A · Pay Off E7 + E6 · timeline 5:35.67 · body 5:29.04)
//   - Hook: …   - Cliffhanger: …   - Tập dùng: E7, E6, E8, E9
// Mục body chung ("## GD_B1 (body chung, 5:24.04)") cho biết output dùng body nào (so độ dài body).
const OUTPUT_HEAD = /^##\s+(\S+)\s+\(loại\s+([ABC-])\s+·\s+(.+?)\s+·\s+timeline\s+([\d:.]+)\s+·\s+body\s+([\d:.]+)\)\s*$/;
const BODY_HEAD = /^##\s+\S+?_(B\d+)\s+\(body chung,\s+([\d:.]+)\)\s*$/;
const FIELD = /^-\s+(Hook|Cliffhanger|Tập dùng|Tập):\s*(.*)$/;
// Câu builder thêm vào dòng Hook của loại C, không thuộc mô tả hook (Report.csv không có)
const AI_GAP = /\s+\(để trống [\d.]+s đầu timeline cho hook AI\)$/;

// "Pay Off E7 + Time + E5" → ["E7"]; "Hook AI + E5" → []
const hookEpsOf = (scenario) => {
  const m = /^Pay Off\s+(\S+)/.exec(scenario);
  return m ? [m[1]] : [];
};

export function readCutPlan(text) {
  const bodies = [];
  const outputs = [];
  let cur = null;
  for (const raw of String(text).replace(/^\uFEFF/, '').split(/\r?\n/)) {
    const line = raw.trim();
    const b = BODY_HEAD.exec(line);
    if (b) {
      cur = { body: true, name: b[1], length: b[2], eps: [] };
      bodies.push(cur);
      continue;
    }
    const o = OUTPUT_HEAD.exec(line);
    if (o) {
      cur = { Output: o[1], Type: o[2] === '-' ? '' : o[2], Scenario: o[3], 'Timeline length': o[4], 'Body length': o[5], Hook: '', Cliffhanger: '', used: [] };
      outputs.push(cur);
      continue;
    }
    if (line.startsWith('## ')) cur = null;
    const f = cur && FIELD.exec(line);
    if (!f) continue;
    if (cur.body) {
      if (f[1] === 'Tập') cur.eps = f[2].split('→').map((x) => x.trim()).filter(Boolean);
      continue;
    }
    if (f[1] === 'Hook') cur.Hook = f[2].replace(AI_GAP, '');
    else if (f[1] === 'Cliffhanger') cur.Cliffhanger = f[2];
    else cur.used = f[2].split(',').map((s) => s.trim()).filter(Boolean);
  }

  return outputs.map(({ used, ...o }) => {
    const hookEps = o.Type === 'A' || o.Type === 'B' ? hookEpsOf(o.Scenario) : [];
    // Tập body lấy từ mục body chung (đủ cả tập trùng với tập hook); không có thì "Tập dùng" bỏ tập hook đứng đầu
    const body = bodies.find((x) => x.length === o['Body length']);
    const bodyEps = body?.eps.length ? body.eps : hookEps.length && used[0] === hookEps[0] ? used.slice(1) : used;
    return {
      ...o,
      Body: body?.name ?? '',
      'Hook ep': hookEps.join(', ') || (o.Type === 'C' ? 'AI' : ''),
      'Body eps': bodyEps.length ? `${bodyEps[0]}–${bodyEps.at(-1)} (${bodyEps.join(', ')})` : '',
    };
  });
}
