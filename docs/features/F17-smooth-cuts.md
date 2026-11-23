# F17 · Cắt mượt: giữ khoảng lặng và hồi tưởng, không giật frame, hook 15–20s

Kế hoạch đã duyệt 12/11/2026. Trace góp ý:
- Body đang cắt mất khoảng lặng và hồi tưởng, mà đó là đoạn hay cần giữ.
- Chuyển đoạn chưa mượt, hay giật frame, xem bị hụt hẫng.
- Hook tối đa 15–20s, frame đầu phải là khoảnh khắc móc sâu nhất.

## Nguyên nhân tìm được
- **Giật frame**: `digest.md` làm tròn điểm đổi shot về 0,1s nên Claude đặt IN/OUT lệch tới 2 frame, dính frame của shot bên cạnh. Đo trên 4 job thật gần nhất (JEM, BIP, SWH, BID): 14–25 mép cắt lệch shot mỗi job, tối đa 6 frame.
- **Mất khoảng lặng**: skill bảo Claude "cắt phần dư trong tập: … đoạn lặng". Job SWH ngày 12/11 bỏ 10 đoạn không thoại ≥ 2s giữa tập.
- **Hook dài**: luật cũ 15–30s (tối đa ~35s). Hook thật trong 4 job trên dài 25–32s.
- Phim ngắn luôn có nhạc nền (SWH E1: trung bình −12dB, không đoạn nào dưới −28dB), nên "lặng" không đo được bằng âm lượng. F17 tính "lặng" là **khoảng không thoại** giữa hai câu.

## Làm
- **Căn điểm cắt về frame đổi shot** (`server/src/services/cuts/snap-plan.js`): sau khi Claude ghi plan (và sau lượt FIX), mép đoạn nào cách điểm đổi shot ≤ 0,3s được đặt lại thành IN = frame đầu shot mới + 1 frame, OUT = frame đầu shot mới − 1 frame (theo fps nguồn, cả clip 23.976 và realtime). Không dời khi sẽ cắt vào câu thoại, ra ngoài headIn/tailOut, hoặc khi đoạn nối liền đoạn kề cùng tập. Ghi lại `plan.json`, Hàng đợi hiện "căn điểm cắt về đúng frame đổi shot: n". Builder không đổi (golden giữ nguyên).
- **Digest**: `shots` 2 số lẻ, bỏ điểm cách nhau < 1 frame; dòng mới `quiet:` = đoạn không thoại ≥ 2s giữa tập (`quietGaps` trong `cuts/segments.js`).
- **Nhắc trong Studio** (`server/src/services/cuts/cut-checks.js`, chỉ nhắc, không chặn):
  - `cut-flash`: đoạn mở/đóng bằng < 6 frame của shot khác.
  - `cut-mid-shot`: bỏ khúc giữa cùng một shot (jump cut).
  - `body-drop-quiet`: body bỏ đoạn không thoại ≥ 1,5s hoặc beat `flashback` giữa tập.
  - `hook-in-shot`: hook mở giữa shot đã chạy > 0,5s, không ngay trước câu thoại.
- **Hook 15–20s**: `plan-validate` nhắc khi < 12s hoặc 20–21s, **chặn khi > 21s** (lượt FIX của Claude cắt lại, Studio báo đỏ). Studio chọn hook từ beat tối đa 20s, chữ hộp Đổi hook 15–20s (vi/ko/en).
- **Skill `drama-ua-cut`** (SKILL.md + JOB.md) và CLAUDE.md: giữ khoảng lặng và hồi tưởng trong body (beat `flashback`), chỉ bỏ recap / cảnh chuyển trống > 3s / mép tập; chỉ cắt ở đổi shot, không jump cut, nối tập qua âm thanh; hook 15–20s, "giây 0 là móc" (frame đầu là hành động hoặc biểu cảm mạnh ở cận cảnh, IN ở đầu shot, bỏ dạo đầu).

## Cách kiểm tra
- `npx vitest run` (645): `server/test/cuts.test.js` (căn frame 24 / 23.976 / realtime 50fps, không dời qua câu, đoạn liền, plan cũ không đổi, 4 luật nhắc, khoảng không thoại, digest), `plan-validate.test.js` (hook 22s chặn, 20,5s và 10s nhắc, 18s đạt), `plan-step.test.js` (căn shot ghi lại plan.json + sự kiện `snap`), `digest.test.js`.
- `npx playwright test web/e2e/studio*.spec.js web/e2e/queue.spec.js` (126): ảnh `studio-hook-*` có chữ 15–20s, 3 cỡ × sáng/tối × vi/ko/en.
- Chạy khô trên 4 plan thật (không tốn Claude): căn được 14–25 mép mỗi job, bắt đúng các đoạn không thoại bị bỏ ở SWH.

## Đợt 2 (Trace yêu cầu thêm 12/11/2026)
- **Clip realtime lệch đoạn trong Premiere** (Trace báo, sửa cùng ngày): Premiere đọc `<in>/<out>` của clipitem theo timebase của sequence, không theo `<rate>` của clipitem. SWH (sequence 60, tập miễn phí 24fps) mở hook E6 ở 23,8s thay vì 59,5s. Clip realtime giờ ghi in/out/rate/duration theo frame sequence (`<file>` giữ fps gốc); clip Interpret giữ frame nguồn. Scan gắn realtime cả khi clip chậm hơn sequence > 1,5 lần.
- **Fade âm thanh** (tắt mặc định, ban đầu nghi là nguyên nhân lệch nhưng không phải; bật bằng `"afade": 2` khi đã thử trong Premiere): `engine-reference/build_cuts.py` (và bản nhúng trong SKILL.md) + `server/src/services/builder/xml.js` thêm `<transitionitem>` Cross Fade (+3dB) dài `afade` frame (mặc định 2) căn giữa mỗi điểm cắt, trên cả 2 track audio; clip audio cạnh fade có `<start>`/`<end>` = -1 (xmeml FCP7). Bỏ fade khi bên nào không có media thừa (đoạn sau mở ở frame 0 file, đoạn trước đóng ở frame cuối) hoặc đoạn ngắn hơn fade. Video không đổi. Golden sinh lại bằng `npm run golden:update`, JS khớp từng byte.
- **Ảnh ref hook AI nét**: `hooks/refs.js` `sharpFrame` chạy `blurdetect` trên ±4 frame quanh giây Claude chọn, trong cùng shot (scenes của tập), lấy frame ít mờ nhất; editor đã chọn lại frame (`t0`) thì giữ đúng frame đó.
- **Luật hook** (SKILL.md, JOB.md, CLAUDE.md): hook A/B bám nhân vật và xung đột chính, nhịp dồn lên đỉnh; combat quyết liệt / giật gân ngang cảnh nóng; cảnh nóng chỉ khêu gợi, là cảnh có thật của cặp chính; loại cảnh lạc mạch và combat nhẹ. Hook C dựng từ cảnh có thật; ref nhân vật ≥1 frame trung cảnh/toàn thân rõ mặt, đứng yên, không bị che.
- **Skill Cowork**: SKILL.md chép vào 2 bản đồng bộ trên máy, bản cũ lưu ở `~/Downloads/claude_output/drama-ua-cut-skill/backup-cowork-20261103/`, zip để tải lên claude.ai ở cùng thư mục.
- Test: `builder-xml.test.js` (fade đúng chỗ, -1 ở audio, tắt bằng `afade: 0`, bỏ khi không có handle), `hook-refs-sharp.test.js` (đọc blurdetect, khoảng shot, ffmpeg thật chọn đúng frame nét, không vượt shot, chọn tay giữ nguyên).

## Ngoài phạm vi
- Job đã giao trước F17 không tự cắt lại: chạy lại job để áp luật mới. Mở job cũ trong Studio sẽ thấy hook > 21s báo đỏ.
