# F03 · Builder EDL/SRT (port sang JS) + Plan validator, có golden test

## Mục tiêu
Lõi giá trị nhất làm sớm và chắc: từ `plan.json` ra EDL + SRT + CutPlan + Report **giống hệt** `engine-reference/build_cuts.py`.

## Làm
- `services/builder/{timecode,srt,edl,report,index}.js` port 1-1 từ `engine-reference/build_cuts.py`: per-clip fps, lead-in cho loại C, bodies B1/B2, scenario, wrap không mồ côi (`two_lines`, `chunks`, WEAK words), cảnh báo CLIPPED / dropped sliver / BODY < min / > max.
- `services/plan-validate.js`: JSON Schema (`schemas/plan.schema.json`) + luật nghiệp vụ: tập chỉ đi tới trong body, thời gian trong một tập chỉ tăng, body chỉ trong `bodyRange`, hook B chỉ trong `hookRange`, hook A chỉ trong `bodyRange`, OUT ≤ dur, body trong [min,max], tỉ lệ A:B:C khớp request, tên output không trùng. Trả danh sách lỗi dễ đọc (để gửi lại Claude).
- `fixtures/`: SRT thật Gold Digger (đã có trong repo), các plan mẫu (legacy, mixed fps, A/B/C + B1/B2), `fixtures/expected/` sinh bằng `python3 engine-reference/build_cuts.py`.
- Script `npm run golden:update` sinh lại expected (cần python3).

## Nghiệm thu
- [ ] Golden test: mọi file đầu ra khớp từng byte với expected (EDL CRLF, SRT UTF-8, CSV BOM).
- [ ] Test wrap: không dòng nào 1 chữ, không dòng > max_chars, câu dài tách cue thời gian theo tỉ lệ ký tự.
- [ ] Test validator: mỗi luật có ca đúng và ca sai.
