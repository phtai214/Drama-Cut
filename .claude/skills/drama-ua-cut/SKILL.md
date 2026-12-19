---
name: "drama-ua-cut"
description: "Cut HypeReels short-drama UA ads from episode videos + SRT into N creatives (A/B/C hook + shared body), delivering Premiere-ready XML (FCP7) + clean re-timed SRT + scenario report + AI-hook briefs, remembering the story across episodes. Works in Cowork, local Claude Code, and JOB mode for DramaCut Studio."
---

# Drama UA Cut: XML + SRT cho Premiere

Trace gửi (hoặc chỉ định folder) video tập + SRT (+ bảng phân cảnh md nếu có) và nói yêu cầu (ví dụ "Jared's Estranged Mate: 6 video, body tập 1–15, hook trả phí tập 20–25"). Mình trả về: **mỗi loại hook một body** (mặc định B1 cho A, B2 cho B, B3 cho C; thêm body được, LUẬT CỨNG 4) + N creative theo tỉ lệ **A:B:C**. Mỗi creative có 1 file `.xml` (Premiere import thẳng, giữ đúng điểm cắt) + 1 file `.srt` khớp timecode (sub sạch, không chữ mồ côi), kèm báo cáo scenario và brief hook AI có ảnh tham chiếu. Giao tiếp tiếng Việt, giọng thoải mái.

## Môi trường chạy (đọc trước): Cowork, Claude Code local, và JOB (mục riêng bên dưới)
| | **Cowork** (cloud + máy user qua bridge) | **Claude Code local** (chạy thẳng trên Mac) |
|---|---|---|
| Lệnh ffmpeg/ffprobe | `mcp__remote-devices__device_bash`, folder ở `$HOME/mnt/<Folder>` | Bash bình thường, dùng path thật của folder |
| Xem ảnh contact sheet | ghi ảnh vào `<folder>/_claude_tmp/` → `device_stage_files` → `cp` sang `/home/claude/...` → Read | Read thẳng file ảnh |
| Chạy `build_cuts.py` | cloud Bash (SRT upload nằm ở `/root/.claude/uploads/...`) | Bash local |
| Giao file | ghi `/mnt/user-data/outputs/...` → `device_commit_files` vào `~/Downloads/claude_output/` | ghi thẳng vào `~/Downloads/claude_output/` |
| Bộ nhớ truyện | Project: `claude/story-bible/<SHOW>-<slug>.md` **và** bản sao `.dramacut/story-bible.md` trong folder video | `.dramacut/story-bible.md` trong folder video (đọc cả Project nếu có tool Projects) |
| Hỏi user | AskUserQuestion | AskUserQuestion nếu có, không thì hỏi bằng chữ |

**Thư mục xuất (bắt buộc):** mọi file giao cho user để ở `~/Downloads/claude_output/<SHOW>_Batch<NN>/` (tên folder chỉ chữ Latin, không emoji/chữ Hàn). Lý do: Premiere báo "File Import Failure" khi import XML nằm trong đường dẫn có emoji/chữ Hàn. Chưa nối folder này thì nhờ user Add folder. Video gốc vẫn để nguyên chỗ cũ (XML trỏ tới bằng `srcdir`).

Mẹo Cowork: chưa có folder video → nhờ user bấm "Add folder". Tên folder có ký tự Hàn/emoji → `cd "$HOME/mnt/"Video*/` (glob); file stage về có thể nằm ở path unicode lạ → `cp /mnt/user-data/uploads/<Folder>*/...`. Không chạy job nền trên device (bị kill khi lệnh kết thúc): chạy song song bằng `&` + `wait` trong cùng 1 lệnh, mỗi lệnh dưới 180s. Không xóa được file trên máy user → nhắc user xóa `_claude_tmp/`.

## Chế độ JOB (DramaCut Studio gọi ngầm)
> **Từ F14 (06/11/2026)** Studio không gọi `/drama-ua-cut JOB` nữa mà nạp `JOB.md` (cùng thư mục) làm system prompt, kèm `digest.md` do server dựng sẵn: rẻ hơn nhiều usage. Mục dưới giữ để tham khảo khi chạy tay; luật trong `JOB.md` phải khớp LUẬT CỨNG + LUẬT HOOK ở file này.

Nhận diện: tham số bắt đầu bằng `JOB <đường dẫn job.json>` (có thể kèm `FIX <errors.json>`). Ví dụ server chạy: `claude -p "/drama-ua-cut JOB /…/.dramacut/jobs/<id>/job.json"`.
- **Không tương tác:** không hỏi user, không chờ. Gì chưa rõ thì tự quyết hợp lý và ghi vào `plan.assumptions`.
- **Không chạy máy móc:** tool đã đo sẵn (scene, đầu/đuôi tập, contact sheet, transcript) và sẽ tự build XML/SRT. Không chạy ffmpeg, Whisper, `build_cuts.py`, không ghi `claude_output/`. Chỉ ghi trong `cacheDir` (`.dramacut/`).
- **Đầu vào:** `job.json` (request: count, ratio A/B/C, bodies [{name, type, min, max, outputs, range}], bodyRange, hookRange, aiHookLen, timer, sub, intensityMax, notes; episodesToRead, episodesToView, show, batch, nextV, seqFps, outDir), `series.json`, `episodes/<E>.json` (cues, scenes, edges.headIn/tailOut/freeze/black/silence, sheets), `story-bible.md`. Định dạng chuẩn: `docs/02-DATA-SCHEMAS.md` của repo DramaCut Studio.
- **Các bước:**
  1. Đọc `story-bible.md` + `series.json` (tránh trùng hook/creative đã giao, lấy nhân vật, trang phục).
  2. Đọc `cues` mọi tập trong `episodesToRead` → ghi `summary` (1–2 câu) vào từng `episodes/<E>.json` và mục tóm tắt trong story bible.
  3. Xem contact sheet các tập trong `episodesToView` (Read ảnh). Tập body: ghi `beats` (`payoff`/`cliff`/`hook`/`dead`/`recap`, điểm 1–10, mô tả). Tập hook (cả A trong bodyRange lẫn B trong hookRange): chọn theo **LUẬT HOOK A/B** bên dưới, ghi 2–4 beat `hook` là đỉnh cao trào nhìn thấy được (hôn/cảnh nóng, đánh nhau gắt, sensational sexy khoe dáng/bikini, cứu người/đỡ đòn, vả mặt, bị bắt quả tang, VFX biến hình…), mỗi beat 15–20s, nằm gọn trong 1 tập. Hồi tưởng trong tập body ghi beat `flashback` (giữ trong body). Không ghi beat `hook` cho cảnh chỉ có thoại.
  4. Lên đúng các body trong `request.bodies` theo LUẬT CỨNG (chỉ trong bodyRange; body có `range` thì chỉ dùng tập trong `range` đó, `range: null` thì tự chọn đoạn tập trong bodyRange; tập đi tới, mỗi body trong [min, max] của nó), dùng `edges.headIn/tailOut` để cắt đầu/đuôi tập, bám `scenes` (OUT sớm ≥0.1s, IN muộn ≥0.05s), không cắt ngang câu trong `cues`.
  5. Chia creative đúng `ratio`, mỗi body đúng `outputs` video, **video loại nào gắn vào body có `type` đó** (body `type: "A"` chỉ nhận creative A…). Job cũ không có `type`: A/B/C chia đều giữa các body (lệch tối đa 1). Tên `<show>_V<nextV…>_E<từ>-<đến>`. A: đỉnh cao trào trong bodyRange. B: đỉnh cao trào trong hookRange. Hook A/B lấy trong **đúng 1 tập** (`hook.segments` chỉ 1 file, ưu tiên 1 đoạn liền). C: `ai_len = aiHookLen`, mức gợi cảm ≤ `intensityMax`.
  6. Ghi `<jobDir>/plan.json` (schema của `build_cuts.py` + `assumptions`, `edgeTrims`; `outdir` = `outDir`; `srcdir` = folder video tuyệt đối (`series.json`); `clips[*].frames` từ `episodes/<E>.json`; `clips[*].srt` = đường dẫn tuyệt đối; label tập dạng `E3`; `fps` = seqFps, clip lệch fps có `fps` riêng; `timer`, `sub` từ request; có 1 body thì `body_min`/`body_max` = min/max của body đó).
  7. Ghi `<jobDir>/hooks.json`: A/B (`source` 1 tập @ giây bắt đầu–kết thúc, `why` nêu rõ hành động/visual: hôn, đánh, cứu…, `scene` = loại cảnh đúng luật hook: `kiss` hôn/cảnh nóng · `fight` đánh nhau/VFX · `sexy` sensational sexy (khoe dáng/bikini) · `rescue` cứu người/đỡ đòn · `slap` vả mặt/trả thù · `caught` ghen/bị bắt quả tang · `other`), C (brief đủ mục ở Bước 6, `refs` = nhân vật/bối cảnh + tập @ giây, chưa xuất ảnh).
  8. Cập nhật `story-bible.md` (tóm tắt tập, beats chính, kế hoạch batch).
  9. Dòng cuối cùng in ra đúng: `PLAN_OK <đường dẫn plan.json>`. Lỗi không thể làm: `PLAN_FAIL <lý do ngắn>`.
- **FIX:** đọc `errors.json` (lỗi từ validator của tool), chỉ sửa `plan.json`/`hooks.json` cho hết lỗi, giữ nguyên phần đúng, in lại `PLAN_OK …`.
- Ngôn ngữ: mô tả trong plan/hooks bằng tiếng Việt, prompt gen bằng tiếng Anh.

## LUẬT CỨNG
1. **Tập chỉ đi tới** trong body (1→2→2.1→3…). Trong một tập, thời gian nguồn cũng chỉ tăng. Hook đứng trước body là ngoại lệ duy nhất được lấy từ chỗ khác (payoff/tập trả phí/AI).
2. **Miễn phí và trả phí:** body chỉ dùng các tập trong **khoảng body** user chỉ định (mặc định nửa đầu bộ phim). Các tập nửa sau **chỉ được dùng làm hook loại B**, không đưa vào body (tránh spoil nội dung trả phí).
3. **Thời lượng do user nhập là của BODY** (không tính hook, không tính end card), nhập riêng cho từng body. Mỗi body nằm trong [min, max] của nó. Script cảnh báo nếu lệch.
4. **Body theo loại hook** (Trace chốt 09/11/2026, thay luật 1/2 body ngày 02/11): mỗi body gắn **một loại** A, B hoặc C; mọi creative cùng loại dùng chung body đó, **chỉ khác hook** (A = hook từ tập miễn phí, B = hook từ tập trả phí, C = hook AI). Mặc định mỗi loại một body theo tỉ lệ A:B:C 4:3:3: 10 video → B1 (A) 4 video, B2 (B) 3, B3 (C) 3; 6 video → 2/2/2; 4 video → 2/1/1; loại 0 video thì không có body. Editor có thể thêm body (vd. 2 body cho A khi tăng số video): làm đúng danh sách body + `type` + số video của yêu cầu. Mỗi body có thể có khoảng tập riêng (`range`, nằm trong khoảng body) và độ dài riêng; không ghi khoảng thì tự chọn đoạn tập hợp với độ dài trong khoảng body. Các body khác nhau **điểm bắt đầu** và **cliffhanger**.
5. **Tỉ lệ A:B:C = 4:3:3** (theo lead). 10 → 4:3:3 · 6 → 2:2:2 · 4 → 2:1:1 · số khác: làm tròn theo 40/30/30, ưu tiên A. User sửa tay được.
   - **A:** hook = đoạn payoff/cao trào lấy từ **tập miễn phí** (trong khoảng body), đặt trước body.
   - **B:** hook = đoạn cao trào lấy từ **tập trả phí** (khoảng hook user chỉ định).
   - **C:** hook tạo bằng AI (không có trong phim, nhưng đúng nhân vật và bối cảnh). Timeline để trống `ai_len` giây đầu cho hook, mặc định **10s**.
6. **Body mở bằng cảnh hấp dẫn** từ tập miễn phí, rồi nối tiếp các tập. **Kết = cliffhanger** ở đỉnh căng thẳng, không kết giữa câu thoại.
7. **Không giật hình, không đứt mạch:** chỉ cắt ở điểm đổi shot, IN/OUT bám đúng frame đổi shot (không dính frame của shot bên cạnh; JOB thì tool tự căn). Không cắt ngang câu (script báo `CLIPPED`). Không jump-cut giữa một shot liên tục: bỏ thì bỏ trọn từ shot này sang shot khác. Nối hai tập qua âm thanh/câu thoại, không nối hai shot cùng góc máy cùng người.
8. **Cắt đầu và đuôi mỗi tập** (Bước 2b): frame đứng im hoặc chậm, khoảng lặng ở mép tập, màn đen/trắng, flash chuyển cảnh, cảnh recap lặp lại tập trước. Giữ cảnh cao trào và chữ cuối của câu thoại. Ghi lại phần đã cắt vào notes.
9. **Giữ khoảng lặng và hồi tưởng trong body** (Trace chốt 12/11/2026): lặng giữa tập (nhìn nhau, khựng lại, phản ứng) và hồi tưởng là đoạn hay, giữ nguyên. Chỉ bỏ: recap tập trước, cảnh chuyển trống > 3s (biển/tòa nhà không người), cảnh phụ lạc mạch hẳn.
10. **Nhánh bad ending / lựa chọn tương tác** → loại. Hỏi nếu chưa chắc.
11. **Luôn bám video thật** để đo. Bảng md của user hay lệch nhãn/timecode → chỉ tham khảo nội dung.
12. **Sub sạch:** không chữ mồ côi (mỗi dòng ≥2 chữ), tối đa 2 dòng, ≤32 ký tự/dòng (chỉnh `sub.max_chars`), câu dài tự tách cue. Có chế độ một dòng `sub.single_line`. Script tự làm.

## LUẬT HOOK A/B (mọi thể loại phim, Trace chốt 03/11/2026)
Hook là 15–20 giây quyết định người xem có ở lại không, nên **phải là đỉnh cao trào của tập, nhìn thấy được và visual đẹp**. Chọn bằng **mắt** (contact sheet), không chọn bằng sub. Sub chỉ dùng để định vị và đặt điểm cắt.
0. **Bám phim, đẩy cao trào** (Trace chốt 12/11/2026): hook phải là cảnh của **nhân vật chính và xung đột chính** của phim, để người xem vào body thấy đúng người, đúng chuyện đang dang dở. Không lấy cảnh của nhân vật phụ hay tuyến phụ không có trong body. Trong 15–20s nhịp phải dồn lên đỉnh (đòn nặng dần, nguy hiểm tăng dần, thân mật tăng dần), không chùng giữa chừng. `why` ghi rõ hook nối với mạch chính thế nào.
1. **Ưu tiên** (lấy cái mạnh nhất có trong tập; ba loại đầu ngang nhau và phải chia đều theo mục 1b):
   - **Đánh nhau quyết liệt / giật gân / VFX**: đấu tay đôi tới tận cùng, một chọi nhiều, đòn trúng thật, máu và thương tích, kề dao/súng, rơi từ cao, tai nạn, biến hình (hóa sói…), phép thuật, rượt đuổi. Combat nhẹ (đẩy, nắm cổ áo, đánh hụt) không đủ.
   - **Cảnh nóng gợi dục**: chỉ khêu gợi, kích thích: ánh mắt, môi sắp chạm, hôn sâu, tay lướt trên da, cởi cúc áo, đè lên giường/tường, tắm chung, đánh dấu cổ. Dừng trước khi lộ liễu, không khỏa thân. Phải là cảnh **có thật trong phim** của cặp chính, đúng mạch truyện (không lấy cảnh nóng của nhân vật phụ).
   - **Sensational sexy** (thêm 29/11/2026): khoe dáng, khoe outfit gợi cảm đập vào mắt ngay giây đầu: bikini/đồ bơi, váy bó, áo tắm, kéo kính/vuốt tóc nhìn camera, tạo dáng, nhiều mỹ nhân lên hình liên tục (montage bãi biển, hồ bơi, tiệc), slow-motion bước ra khỏi nước. Không cần cặp đôi hay xung đột, nhưng phải là nhân vật có trong phim (ưu tiên nhân vật chính); không khỏa thân, không góc máy dung tục. `scene: sexy`.
   - **Cứu người / đỡ đòn / cận chết**: lao ra đỡ dao, đỡ tên, nhảy xuống nước cứu, ôm người hấp hối.
   - **Vả mặt / trả thù / lộ thân phận trước đám đông**: tát, tạt nước, xé áo, bị lôi đi, kẻ ác bị bắt.
   - **Ghen / bị bắt quả tang / tình huống căng**: hôn người khác trước mặt người yêu, ép tường chất vấn, bị phát hiện.
1b. **Chia đều 3 kiểu hook** (Trace chốt 29/11/2026): ba kiểu chính là `fight` (combat căng não), `kiss` (hôn/cảnh nóng) và `sexy` (sensational sexy). Gộp mọi hook A/B của job (cả chế độ chỉ xuất hook) rồi chia luân phiên fight → kiss → sexy → fight…, số hook mỗi kiểu lệch nhau tối đa 1 (3 hook = 1/1/1, 4 = 2/1/1, 6 = 2/2/2). Áp riêng cho nhóm A và nhóm B rồi bù chéo để tổng vẫn đều. Phim không có cảnh nào đủ chuẩn cho một kiểu thì bù bằng kiểu mạnh nhất còn lại (rescue/slap/caught được dùng để bù) và ghi vào `assumptions` vì sao thiếu kiểu đó.
2. **Gợi ý theo thể loại** (vẫn theo thứ tự trên): BL/romance → hôn, cảnh nóng, ghen, đè giường. Harem/isekai/anime → bikini, bãi biển, hồ bơi, mỹ nhân tạo dáng. Werewolf/fantasy → biến hình, chiến đấu VFX, đỡ đòn. CEO/revenge/drama gia đình → vả mặt, xé áo, tạt nước, bị bắt, cảnh nóng. Action/mafia → đánh nhau, bắn súng, cứu con tin. Ma/kinh dị → jump scare, bị tấn công.
3. **Loại bỏ**: cảnh chỉ có thoại (cãi nhau nhẹ, nhận vơ, độc thoại, tỏ tình đứng yên), cảnh chuyển, hồi tưởng chậm không hành động, cảnh tối hoặc mờ không đọc được hình, cảnh lạc mạch (nhân vật phụ, tuyến phụ không vào body), combat nhẹ. Có lời thoại đắt mà hình tĩnh thì vẫn không đủ.
4. **1 hook = 1 tập.** Hook A và B đều lấy trong đúng 1 tập, ưu tiên 1 đoạn liền. Tối đa 2 đoạn cùng tập theo thứ tự thời gian, chỉ khi cần bỏ đoạn chết ở giữa. Không ghép 2 tập thành 1 hook.
5. **Độ dài 15–20s** (Trace chốt 12/11/2026: hook dài mất hay; quá 21s tool chặn). **Giây 0 là móc:** frame đầu tiên đã là khoảnh khắc có chiều sâu nhất (hành động hoặc biểu cảm mạnh ở cận cảnh: môi sắp chạm, tay vung, mặt sốc, máu), IN ở đầu shot đó, hoặc ngay trước 1 câu thoại đắt dẫn vào hành động. Không mở bằng cảnh rộng, cảnh thiết lập, chuyển cảnh, mặt quay đi. Đoạn đỉnh dài hơn 20s thì bỏ phần dạo đầu. OUT ở đỉnh: môi vừa chạm, đòn vừa trúng, người vừa gục, hoặc câu chốt. Bám điểm đổi shot, không cắt ngang câu.
6. **Quy trình quét (tiết kiệm token):** mỗi tập ứng viên làm **1 contact sheet** (0.5 fps, 108x192, tile 10x8, nhãn `<tập>@<giây>`), Read từng tấm, khoanh cửa sổ đỉnh → scene detect hẹp trong cửa sổ + đọc cue có ms để đặt IN/OUT → soi frame IN/OUT (Bước 5). Ứng viên = tập có beat hành động/thân mật trong story bible + quét nhanh cả khoảng tập.
```bash
for f in <các tập>; do ffmpeg -nostats -loglevel error -y -i EP$f.mp4 -vf "fps=0.5,scale=108:192,drawtext=text='$f@%{eif\:t\:d}':x=2:y=2:fontsize=18:fontcolor=yellow:box=1:boxcolor=black,tile=10x8" -frames:v 1 -q:v 4 _claude_tmp/<show>_s_$f.jpg & done; wait
```
7. **Ghi pool ứng viên** (cả cái chưa dùng) vào story bible: tập @ giây IN–OUT, loại cảnh, điểm 1–10, để batch sau dùng tiếp, không quét lại.
8. Ví dụ đã được duyệt (JEM, phim BL người sói): E9 hôn trên giường cởi trần · E10 hôn người khác trước mặt người yêu · E8 hóa sói bạc đánh bầy sói · E36 suối nước nóng hôn + đánh dấu · E14 một mình đánh bầy, bị cắn gục · E31 lao ra đỡ dao phù thủy. Ví dụ bị chê: cảnh đối thoại "why the hell you're still breathing", giáng chức bằng lời.

## Chế độ CHỈ XUẤT HOOK (khi user nói "chỉ xuất hook", "không cần body")
- Không dựng body. Mỗi hook 1 thư mục có `.xml` + `.srt` chỉ chứa đoạn hook đó, để editor tự ghép với body có sẵn. Tiết kiệm token.
- Thư mục: `~/Downloads/claude_output/<SHOW>_Hooks<NN>/`. Tên: `<SHOW>_Hook<A|B><n>_E<tập>_<Mo_ta_khong_dau>` (ví dụ `JEM_HookB1_E36_Suoi_nong`).
- Plan: `bodies: {}`, mỗi output dùng `"segments": [[file, in, out]]` (kiểu cũ), `hook.desc` mô tả cảnh. Không cần `body_min/max`.
- Xuất **dư hơn chỉ tiêu** (ví dụ chỉ tiêu A2 B2 thì xuất A4 B6) để editor chọn; ghi các ứng viên chưa xuất vào story bible.
- Báo cáo: bảng Hook · Tập @ giây · Dài · Cảnh.

## Bước 0: Đọc bộ nhớ truyện
- Tìm story bible của phim (Project và/hoặc `.dramacut/story-bible.md`). Nếu folder đã có cache của DramaCut Studio (`.dramacut/series.json`, `episodes/*.json`, `sheets/`) thì dùng lại luôn, không đo lại tập đã có. Có rồi thì dùng lại: map tập/file/sub/fps, nhịp truyện, shot cut, ứng viên hook/cliff, body và creative đã giao, ID file kế tiếp, hook AI đã đề xuất (để không trùng).
- User hỏi "ghép các tập trước làm output mới" → làm từ story bible, chỉ phân tích thêm tập mới. SRT tập cũ không còn trong session → tìm trong folder SRT/`claude_output/`/`EDL_Cuts/` (batch cũ) hoặc xin user gửi lại.

## Bước 1: Xác nhận đầu vào (gom 1 lần hỏi)
- Folder video, folder SRT (nếu khác), **khoảng tập body**, **khoảng tập hook trả phí**, số creative (→ tỉ lệ A:B:C), **body min/max**, độ dài hook AI dự kiến, có overlay timer ("Time") không.
- Map **tập ↔ file video ↔ file SRT**, bắt lỗi tên lệch (ví dụ `2_.mp4`, tập 2.1 = `2_A.mp4` nhưng sub là `2_2.srt`), nhánh phụ. Báo lại user tên file thật.
- **FPS:** ffprobe từng file. Tập khác fps → hỏi fps sequence, ghi `"fps"` riêng cho clip lệch. Lệch nhỏ (23.976 so với 24) → nhắc user Interpret Footage về fps sequence (ghi ở đầu CutPlan). **Lệch lớn (50/60 so với 24/25/30, 25 so với 30; lệch > 1,1 lần) → thêm `"realtime": true`**: Premiere tự chuyển frame theo thời gian thật, SRT tính theo thời gian thật, và dặn user **không** Interpret clip đó (Interpret sẽ làm clip chậm 2 lần). Ví dụ JEM EP9 là 50 fps.
- Thiếu SRT → xin user. Trong lúc chờ cứ đo video. **Ngoại lệ: phim sub cứng** (sub in sẵn trong hình, không có luồng sub trong file, vd. Bound by the Blood Pendant): không xin SRT, không chạy Whisper. Đọc thoại từ chữ trên hình (DramaCut Studio tự OCR; ngoài tool thì xem frame dải 50–90% chiều cao), cắt không ngang câu theo lúc chữ hiện/tắt, chỉ giao `.xml` (không `.srt`, không sub dịch vì sẽ đè lên sub cứng).
- **Cảnh báo sớm:** tổng thời lượng các tập body (sau khi trừ đầu/đuôi ~2–4s mỗi tập) không đủ body min → báo trước khi làm.

## Bước 2: Hiểu truyện rồi đo video (tiết kiệm token)
**2a. Đọc SRT cả bộ trước** (chỉ chữ): nắm cốt truyện, nhân vật, các bước ngoặt, kể cả tập không phân tích video. Ghi tóm tắt mỗi tập 1–2 dòng vào story bible.
**2b. Chỉ đo video các tập được chỉ định** (khoảng body + khoảng hook):
```bash
cd "<folder video>"   # Cowork: cd "$HOME/mnt/"Video*/
E="1 2 3"             # danh sách file tập cần đo (không .mp4)
for f in $E; do echo "== $f"; ffprobe -v error -show_entries format=duration:stream=codec_type,r_frame_rate -of compact $f.mp4; done
# scene changes
for f in $E; do ffmpeg -nostats -hide_banner -i $f.mp4 -vf "select='gt(scene,0.3)',showinfo" -an -f null - 2>&1 | grep -o 'pts_time:[0-9.]*' | cut -d: -f2 | tr '\n' ' ' > ~/scene_$f.txt & done; wait
# đầu/đuôi tập: freeze, đen, lặng (giây tương đối +offset)
for f in $E; do d=$(ffprobe -v error -show_entries format=duration -of csv=p=0 $f.mp4); s=$(python3 -c "print(max(0,$d-8))"); echo "== $f tail from $s"; ffmpeg -nostats -hide_banner -ss $s -i $f.mp4 -vf "freezedetect=n=0.003:d=0.4,blackdetect=d=0.1:pix_th=0.10" -af "silencedetect=n=-38dB:d=0.7" -f null - 2>&1 | grep -oE "(freeze|black|silence)_(start|end): ?[0-9.]+" | tr '\n' ' '; echo; echo "-- head"; ffmpeg -nostats -hide_banner -t 4 -i $f.mp4 -vf "freezedetect=n=0.003:d=0.4,blackdetect=d=0.1:pix_th=0.10" -an -f null - 2>&1 | grep -oE "(freeze|black)_(start|end): ?[0-9.]+" | tr '\n' ' '; echo; done
# contact sheet 1 frame/giây (12x6 = 72s mỗi tấm)
mkdir -p _claude_tmp; for f in $E; do ffmpeg -nostats -loglevel error -y -i $f.mp4 -vf "fps=1,scale=144:256,drawtext=text='%{eif\:t\:d}':x=4:y=4:fontsize=28:fontcolor=yellow:box=1:boxcolor=black,tile=12x6" -frames:v 3 _claude_tmp/sheet_${f}_%d.jpg & done; wait
```
Tập hook: quét bằng contact sheet 0.5 fps theo LUẬT HOOK A/B mục 6 (1 tấm/tập, rẻ hơn). Xem contact sheet (Cowork: stage rồi Read). Với **tập body**: shot nào ở giây nào, thoại ở đâu, đoạn dư, payoff (cho A), cliffhanger. Với **tập hook**: chỉ tìm 2–4 khoảnh khắc cao trào nhất theo LUẬT HOOK A/B, mỗi đoạn 15–20s trong 1 tập, tự đứng được không cần ngữ cảnh.
Đuôi tập: OUT đặt trước `freeze_start` (giữ tối đa ~0.5s hình đứng nếu đó là frame cliff cố ý). Đầu tập: IN sau màn đen/flash và sau đoạn recap.

## Bước 3: Lên plan
- **Body:** mỗi loại hook một body theo LUẬT CỨNG 4 (hoặc đúng danh sách body user yêu cầu, kèm loại + khoảng tập). Các body khác điểm bắt đầu và cliffhanger. Mỗi body trong [min, max] của nó (chỉ tính body).
- **Creative:** chia A:B:C, creative loại nào dùng body của loại đó (LUẬT CỨNG 4), mỗi creative 1 hook khác nhau. A lấy đỉnh cao trào trong khoảng body (khác cảnh mở body). B lấy từ khoảng hook. Cả A và B theo LUẬT HOOK A/B (1 tập, cảnh hôn/nóng/đánh nhau/cứu/vả mặt, visual đẹp). C để `ai_len`.
- **Nối tập:** OUT tập trước ngay sau beat cuối có ý nghĩa, IN tập sau ở shot mới đầu tiên (bỏ recap). Ưu tiên nối qua thoại/âm thanh (ví dụ giọng off "Sir! Where are you?" → "Not here either").
- **Lệch 1 frame của scene detect:** OUT sớm hơn ≥0.1s, IN muộn hơn ≥0.05s so với giá trị đo (chế độ JOB: ghi đúng số shot, tool tự căn về frame).
- **Tên:** body `<SHOW>_B1`, `<SHOW>_B2`, `<SHOW>_B3`… (thứ tự A → B → C). Creative `<SHOW>_V<n>_E<từ>-<đến>`, số V nối tiếp qua các batch (xem story bible). Label tập trong plan dạng `"E3"`, `"E2.1"` để scenario in đúng.
- Viết `plan.json` theo schema ở đầu script.

## Bước 4: Build
Lưu script dưới đây thành `build_cuts.py` (fade âm thanh ở điểm cắt mặc định tắt; `"afade": 2` để thử, chưa kiểm trong Premiere), chạy `python3 build_cuts.py plan.json`. Plan cần thêm `srcdir` (đường dẫn tuyệt đối folder video trên Mac) và `frames` mỗi clip (`ffprobe -count_packets`). Script tạo: `<SHOW>_All.xml` (cả batch, mỗi body một bin), `<SHOW>_B1/`, `<SHOW>_B2/`… (XML + SRT body chung, mỗi body một thư mục) và mỗi creative 1 thư mục (XML + SRT có sẵn hook A/B; loại C có khoảng trống đầu), `_Docs/<SHOW>_CutPlan.md`, `_Docs/<SHOW>_Report.csv`. In ra: scenario, độ dài body/timeline, warnings. Có `CLIPPED` hay `BODY ... < min / > max` thì sửa plan rồi chạy lại.
```python
#!/usr/bin/env python3
"""drama-ua-cut builder: plan.json -> per-output Premiere XML (FCP7 xmeml v4) + re-timed, re-wrapped SRT + CutPlan.md + Report.csv
plan.json = {
 "show": "GD", "fps": [24,1], "outdir": "out",
 "srcdir": "/Users/<user>/Videos/GD",                  # ABSOLUTE folder of episode videos on the editor's Mac (for <pathurl>)
 "width": 1080, "height": 1920,                       # optional
 "edl": false,                                        # optional: also write legacy CMX3600 .edl
 "sub": {"max_chars": 32, "single_line": false},      # optional; no-orphan wrapping is always on
 "timer": true,                                       # adds "+ Time" to scenario strings
 "afade": 0,                                          # optional: audio crossfade frames at every cut (default 0 = off, untested in Premiere)
 "clips": {"1.mp4": {"srt": "subs/1.srt", "dur": 87.40, "frames": 2096, "label": "E1", "fps": [24000,1001]}, ...},  # frames = ffprobe -count_packets; add "realtime": true for 50/60fps clips (no interpret)
 "bodies": {"B1": [["1.mp4", 12.90, 23.48], ...], "B2": [...], "B3": [...]},  # one body per hook type: B1=A, B2=B, B3=C
 "outputs": [
   {"name": "GD_V7_E1-5", "type": "A", "body": "B1",
    "hook": {"segments": [["3.mp4", 112.8, 126.3]], "desc": "Payoff E3: Victoria xé áo"},  # A/B: hook cut from episodes
    "cliff": "...", "notes": ["..."]},
   {"name": "GD_V8_E2-6", "type": "C", "body": "B3",
    "hook": {"ai_len": 8, "desc": "AI hook: ..."}}                                           # C: leaves an empty lead-in gap
 ]}
Times are source seconds. Per-clip "fps" for mixed-fps footage (source frames use clip fps; record uses sequence
fps -> user must Interpret Footage those clips to the sequence fps in Premiere).
Legacy plans with "segments" directly on an output (no bodies/type) still work.
Prints durations + warnings (CLIPPED = cue cut mid-line by an edit)."""
import json, math, re, sys, os, csv, uuid, urllib.parse
from xml.sax.saxutils import escape
P = json.load(open(sys.argv[1])); FPS = P["fps"][0] / P["fps"][1]
NB = round(FPS)
out = P.get("outdir", "out"); os.makedirs(out, exist_ok=True)
SUB = {"max_chars": 32, "single_line": False, **P.get("sub", {})}
fr = lambda t, f=None: round(t * (f or FPS))
cfps = lambda c: (lambda v: v[0]/v[1] if v else FPS)(P["clips"][c].get("fps"))
lab = lambda c: P["clips"][c].get("label") or os.path.splitext(c)[0]
def tc(f): return "%02d:%02d:%02d:%02d" % (f // (NB*3600), f // (NB*60) % 60, f // NB % 60, f % NB)
def hms(s): return f"{int(s//60)}:{s%60:05.2f}"
def srt_t(s):
    h, m, r = s.strip().split(":"); s2, ms = r.replace(".", ",").split(",")
    return int(h)*3600 + int(m)*60 + int(s2) + int(ms)/1000
def fmt(t):
    ms = int(round(max(t, 0)*1000)); return "%02d:%02d:%02d,%03d" % (ms//3600000, ms//60000 % 60, ms//1000 % 60, ms % 1000)
def parse(p):
    cues = []
    for b in re.split(r"\n\s*\n", open(p, encoding="utf-8-sig").read().replace("\r", "").strip()):
        L = b.split("\n"); i = next((k for k, l in enumerate(L) if "-->" in l), None)
        if i is None: continue
        a, z = L[i].split("-->"); cues.append((srt_t(a), srt_t(z), " ".join(x.strip() for x in L[i+1:] if x.strip())))
    return cues

# ---------- subtitle wrapping: never leave a 1-word line ----------
PUNCT = re.compile(r"[.,!?;:…—–-]$")
WEAK = {"a","an","the","to","of","on","in","at","and","or","but","my","your","his","her","our","their","for","with","from","by","is","are","was","i","you","we","this","that"}
def two_lines(words, mx):
    """best 2-line split, each line >=2 words and <=mx chars; prefer balanced + break after punctuation."""
    best = None
    for i in range(2, len(words) - 1):
        a, b = " ".join(words[:i]), " ".join(words[i:])
        if len(a) > mx or len(b) > mx: continue
        score = abs(len(a) - len(b)) - (6 if PUNCT.search(words[i-1]) else 0) + (5 if words[i-1].lower() in WEAK else 0)
        if best is None or score < best[0]: best = (score, [a, b])
    return best[1] if best else None
def chunks(words, limit):
    """split words into chunks <= limit chars, each >=2 words (when possible), preferring punctuation breaks."""
    res, cur = [], []
    for w in words:
        if cur and len(" ".join(cur + [w])) > limit:
            # back up to last punctuation inside cur if it keeps >=2 words on both sides
            k = max((j for j in range(2, len(cur)) if PUNCT.search(cur[j-1])), default=None)
            if k and len(cur) - k >= 1: res.append(cur[:k]); cur = cur[k:]
            else: res.append(cur); cur = []
        cur.append(w)
    if cur: res.append(cur)
    for j in range(len(res) - 1, 0, -1):          # fix 1-word chunks by borrowing from neighbour
        if len(res[j]) == 1 and len(res[j-1]) > 2: res[j].insert(0, res[j-1].pop())
        elif len(res[j]) == 1: res[j-1] += res.pop(j)
    if len(res) > 1 and len(res[0]) == 1: res[1] = res[0] + res[1]; res.pop(0)
    return res
def wrap_cue(x, y, text):
    """return list of (start, end, text_with_newlines)"""
    mx = SUB["max_chars"]; words = text.split()
    if not words: return []
    if len(text) <= mx or len(words) < 4: return [(x, y, text)]
    if not SUB["single_line"]:
        tl = two_lines(words, mx)
        if tl: return [(x, y, "\n".join(tl))]
    parts = chunks(words, mx if SUB["single_line"] else 2 * mx)
    tot = sum(len(" ".join(p)) for p in parts); res = []; t = x
    for p in parts:
        s = " ".join(p); d = (y - x) * len(s) / tot
        if not SUB["single_line"] and len(s) > mx: s = "\n".join(two_lines(p, mx) or [s])
        res.append((t, t + d, s)); t += d
    return res

if not P.get("srcdir"): sys.exit("plan.srcdir (absolute video folder on the Mac) is required for XML")
if any(ord(ch) > 127 for ch in P["srcdir"] + P.get("outdir", "")): print("WARNING: srcdir/outdir has emoji/non-ASCII chars - Premiere XML import may fail; prefer ~/Downloads/claude_output")
CUES = {c: parse(v["srt"]) for c, v in P["clips"].items() if v.get("srt")}
def merge(segs):
    m = []
    for c, a, b in segs:
        if m and m[-1][0] == c and abs(m[-1][2] - a) < 1e-6: m[-1][2] = b
        else: m.append([c, a, b])
    return m

# ---------- Premiere XML (FCP7 xmeml v4, same layout as Premiere's own export) ----------
XW, XH = P.get("width", 1080), P.get("height", 1920)
def xrate(f): return f"<rate><timebase>{round(f)}</timebase><ntsc>{'TRUE' if abs(f-round(f))>0.001 else 'FALSE'}</ntsc></rate>"
def xtc(f): return f"<timecode>{xrate(f)}<string>00:00:00:00</string><frame>0</frame><displayformat>NDF</displayformat></timecode>"
def xurl(c): return "file://localhost" + urllib.parse.quote(os.path.join(P["srcdir"], c), safe="/")
def nframes(c):
    v = P["clips"][c]; return v.get("frames") or round(v["dur"] * cfps(c))
XHEAD = '<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE xmeml>\n<xmeml version="4">\n'
# Optional audio crossfade at every cut (plan "afade", sequence frames, default 0 = off): no "pop" between segments.
# Off by default: Premiere placed audio wrongly next to the -1 start/end on the first real export (SWH 12/11/2026).
# Centered on the cut, so each side needs handle media: skipped at file edges / when a segment is shorter.
AF = P.get("afade", 0); AF_IN, AF_OUT = AF // 2, AF - AF // 2
def afades(ms):
    """indexes n (1-based) of segments followed by a crossfade into segment n+1"""
    if AF <= 0: return set()
    res = set()
    for n in range(1, len(ms)):
        (c, s, e), (c2, s2, e2) = ms[n - 1], ms[n]
        f, f2 = cfps(c), cfps(c2)
        d, d2 = round((fr(e, f) - fr(s, f)) * FPS / f), round((fr(e2, f2) - fr(s2, f2)) * FPS / f2)
        tail = nframes(c) - fr(e, f) >= math.ceil(AF_OUT * f / FPS)   # source handle after the outgoing OUT
        head = fr(s2, f2) >= math.ceil(AF_IN * f2 / FPS)              # source handle before the incoming IN
        if tail and head and d >= AF and d2 >= AF: res.add(n)
    return res
def xfade(at):
    return (f'<transitionitem>{xrate(FPS)}<start>{at - AF_IN}</start><end>{at + AF_OUT}</end><alignment>center</alignment>'
            '<effect><name>Cross Fade (+3dB)</name><effectid>KGAudioTransCrossFade3dB</effectid><effecttype>transition</effecttype>'
            '<mediatype>audio</mediatype></effect></transitionitem>')
def xstate(batch=False): return {"seq": 0, "seen": set(), "fid": {}, "batch": batch}   # batch: ids unique across the whole file
def seq_xml(name, segs, lead_in, xs):
    xs["seq"] += 1; q = xs["seq"]; cid = (lambda p, n: f"{p}-{q}-{n}") if xs["batch"] else (lambda p, n: f"{p}-{n}")
    rec = round(lead_in * FPS); V, A1, A2, seen, fid = [], [], [], xs["seen"], xs["fid"]
    ms = merge(segs); fades = afades(ms)
    for n, (c, s, e) in enumerate(ms, 1):
        f = cfps(c); i, o = fr(s, f), fr(e, f); d = round((o - i) * FPS / f)
        # Premiere reads clipitem in/out in the SEQUENCE timebase (SWH 12/11/2026: 24 fps clip in a 60 fps sequence opened
        # at 1428/60 s instead of 1428/24 s). Realtime clips: write in/out/rate/duration in sequence frames.
        # Interpreted clips (23.976 vs 24) keep source frames: after Interpret Footage source frame k = sequence frame k.
        if P["clips"][c].get("realtime"): ci = round(i * FPS / f); co, cr, cdur = ci + d, FPS, round(nframes(c) * FPS / f)
        else: ci, co, cr, cdur = i, o, f, nframes(c)
        fid.setdefault(c, f"file-{len(fid)+1}"); k = fid[c]
        if k in seen: fe = f'<file id="{k}"/>'
        else:
            seen.add(k)
            fe = (f'<file id="{k}"><name>{escape(c)}</name><pathurl>{xurl(c)}</pathurl>{xrate(f)}<duration>{nframes(c)}</duration>{xtc(f)}'
                  f'<media><video><samplecharacteristics>{xrate(f)}<width>{XW}</width><height>{XH}</height><anamorphic>FALSE</anamorphic>'
                  f'<pixelaspectratio>square</pixelaspectratio><fielddominance>none</fielddominance></samplecharacteristics></video>'
                  f'<audio><samplecharacteristics><depth>16</depth><samplerate>{P.get("samplerate", 44100)}</samplerate></samplecharacteristics><channelcount>2</channelcount></audio></media></file>')
        item = lambda st, en: (f'<masterclipid>masterclip-{k[5:]}</masterclipid><name>{escape(c)}</name><enabled>TRUE</enabled><duration>{cdur}</duration>{xrate(cr)}'
                               f'<start>{st}</start><end>{en}</end><in>{ci}</in><out>{co}</out>')
        base = item(rec, rec + d)
        lk = "".join(f'<link><linkclipref>{cid(p, n)}</linkclipref><mediatype>{mt}</mediatype><trackindex>{ti}</trackindex><clipindex>{n}</clipindex>'
                     + ('<groupindex>1</groupindex>' if mt == 'audio' else '') + '</link>'
                     for p, mt, ti in (("clipitem-v", "video", 1), ("clipitem-a1", "audio", 1), ("clipitem-a2", "audio", 2)))
        V.append(f'<clipitem id="{cid("clipitem-v", n)}">{base}<alphatype>none</alphatype>{fe}{lk}</clipitem>')
        # audio next to a crossfade: start/end = -1 (FCP7 xmeml: the transition defines that edge)
        abase = item(-1 if n - 1 in fades else rec, -1 if n in fades else rec + d)
        for ch, L in ((1, A1), (2, A2)):
            if n - 1 in fades: L.append(xfade(rec))
            L.append(f'<clipitem id="{cid(f"clipitem-a{ch}", n)}" premiereChannelType="mono">{abase}<file id="{k}"/>'
                     f'<sourcetrack><mediatype>audio</mediatype><trackindex>{ch}</trackindex></sourcetrack>{lk}</clipitem>')
        rec += d
    sr = xrate(FPS)
    trk = lambda items, extra="": f'<track{extra}>{"".join(items)}<enabled>TRUE</enabled><locked>FALSE</locked></track>'
    st = lambda i: f' PannerIsInverted="true" premiereTrackType="Stereo" currentExplodedTrackIndex="{i}" totalExplodedTrackCount="2"'
    return (f'<sequence id="sequence-{q}"><uuid>{uuid.uuid4()}</uuid><duration>{rec}</duration>{sr}<name>{escape(name)}</name>'
         f'<media><video><format><samplecharacteristics>{sr}<codec><name>Apple ProRes 422</name></codec><width>{XW}</width><height>{XH}</height>'
         f'<anamorphic>FALSE</anamorphic><pixelaspectratio>square</pixelaspectratio><fielddominance>none</fielddominance><colordepth>24</colordepth>'
         f'</samplecharacteristics></format>{trk(V)}</video>'
         f'<audio><numOutputChannels>2</numOutputChannels><format><samplecharacteristics><depth>16</depth><samplerate>48000</samplerate></samplecharacteristics></format>'
         f'<outputs><group><index>1</index><numchannels>1</numchannels><downmix>0</downmix><channel><index>1</index></channel></group>'
         f'<group><index>2</index><numchannels>1</numchannels><downmix>0</downmix><channel><index>2</index></channel></group></outputs>'
            f'{trk(A1, st(0))}{trk(A2, st(1))}</audio></media>{xtc(FPS)}</sequence>')
def write_xml(name, segs, lead_in, od):
    open(f"{od}/{name}.xml", "w", encoding="utf-8").write(XHEAD + seq_xml(name, segs, lead_in, xstate()) + "\n</xmeml>\n")
def write_batch_xml(groups):
    """one file for the whole batch: a bin per body (body master + its creatives), loose sequences after"""
    xs = xstate(True); kids = ""
    for bin_name, tls in groups:
        seqs = "".join(seq_xml(n, sg, ld, xs) for n, sg, ld in tls)
        kids += f'<bin><name>{escape(bin_name)}</name><children>{seqs}</children></bin>' if bin_name else seqs
    open(f"{out}/{P['show']}_All.xml", "w", encoding="utf-8").write(
        XHEAD + f'<project><name>{escape(P["show"])}_All</name><children>{kids}</children></project>\n</xmeml>\n')
def build(name, segs, lead_in=0.0):
    """write XML (+EDL if plan.edl) + SRT for one timeline; lead_in = empty seconds at start (AI hook slot)"""
    rec = round(lead_in * FPS); E = ["TITLE: " + name, "FCM: NON-DROP FRAME", ""]; S = []; W = []; rows = []
    for i, (c, a, b) in enumerate(merge(segs), 1):
        d0 = P["clips"][c].get("dur")
        if d0 and b > d0 + 0.01: sys.exit(f"{name}: {c} out {b} > dur {d0}")
        cf = cfps(c); fa, fb = fr(a, cf), fr(b, cf); RT = P['clips'][c].get('realtime'); n = round((fb - fa) * FPS / cf) if RT else fb - fa; k_ = 1.0 if RT else cf / FPS
        E += ["%03d  %-8s B     C        %s %s %s %s" % (i, os.path.splitext(c)[0][:8], tc(fa), tc(fb), tc(rec), tc(rec+n)), "* FROM CLIP NAME: " + c, ""]
        sa, sb, ra = fa/cf, fb/cf, rec/FPS
        for x, y, t in CUES.get(c, []):
            x2, y2 = max(x, sa), min(y, sb)
            if y2 <= x2: continue
            if y2 - x2 < 0.3 and (x2 > x + 0.01 or y2 < y - 0.01): W.append(f"dropped sliver '{t[:30]}' {c}@{x}"); continue
            if x2 > x + 0.05 or y2 < y - 0.05: W.append(f"CLIPPED '{t[:30]}' {c}@{x}")
            S += wrap_cue(ra + (x2 - sa)*k_, ra + (y2 - sa)*k_, t)
        rows.append(f"| {i} | {c} | {lab(c)} | {tc(fa)} | {tc(fb)} | {tc(rec)} | {tc(rec+n)} | {n/FPS:.2f} |")
        rec += n
    od = f"{out}/{name}"; os.makedirs(od, exist_ok=True)
    write_xml(name, segs, lead_in, od)
    if P.get("edl"): open(f"{od}/{name}.edl", "w", newline="\r\n").write("\n".join(E))
    S.sort()
    with open(f"{od}/{name}.srt", "w", encoding="utf-8") as f:
        for k, (x, y, t) in enumerate(S, 1): f.write(f"{k}\n{fmt(x)} --> {fmt(y)}\n{t}\n\n")
    return rec/FPS, rows, W, len(S)
def eps(segs):
    seen = []
    for c, _, _ in segs:
        if lab(c) not in seen: seen.append(lab(c))
    return seen
def seglen(segs): return sum((fr(b, cfps(c)) - fr(a, cfps(c))) * (FPS / cfps(c) if P['clips'][c].get('realtime') else 1) for c, a, b in segs) / FPS

md, report, groups = [], [], {}
DMIN, DMAX = P.get("body_min"), P.get("body_max")
for bn, bs in P.get("bodies", {}).items():           # master body timelines (reuse in Premiere)
    T, rows, W, nc = build(f"{P['show']}_{bn}", bs)
    groups[bn] = (f"{P['show']}_{bn}", [(f"{P['show']}_{bn}", bs, 0.0)])
    warn = W + ([f"BODY {hms(T)} < min {hms(DMIN)}"] if DMIN and T < DMIN else []) + ([f"BODY {hms(T)} > max {hms(DMAX)}"] if DMAX and T > DMAX else [])
    print(f"[{bn}] body {hms(T)}  eps {'→'.join(eps(bs))}  {nc} cues  warnings={warn}")
    md += [f"## {P['show']}_{bn} (body chung, {hms(T)})", f"- Tập: {' → '.join(eps(bs))}", "",
           "| # | File | Tập | Src IN | Src OUT | Rec IN | Rec OUT | s |", "|---|---|---|---|---|---|---|---|"] + rows + [""]
for o in P["outputs"]:
    typ = o.get("type", ""); hook = o.get("hook", {}) if isinstance(o.get("hook"), dict) else {"desc": o.get("hook", "")}
    body = P["bodies"][o["body"]] if o.get("body") else o["segments"]
    hsegs = hook.get("segments", []) if typ in ("A", "B") else []
    lead = float(hook.get("ai_len", 0)) if typ == "C" else 0.0
    T, rows, W, nc = build(o["name"], hsegs + body, lead)
    groups.setdefault(o.get("body") if o.get("body") in groups else None, (None, []))[1].append((o["name"], hsegs + body, lead))
    bodyT = seglen(body)
    time = " + Time" if P.get("timer") else ""
    if typ == "C": scen = f"Hook AI{time} + {eps(body)[0]}"
    elif typ in ("A", "B") and hsegs: scen = f"Pay Off {eps(hsegs)[0]}{time} + {eps(body)[0]}"
    else: scen = f"{eps(body)[0]}"
    used = eps(hsegs + body)
    print(f"{o['name']}: type {typ or '-'} | {scen} | timeline {hms(T)} (body {hms(bodyT)}) | {nc} cues | warnings={W}")
    report.append({"Output": o["name"], "Type": typ, "Scenario": scen, "Body": o.get("body", ""),
                   "Hook": hook.get("desc", ""), "Hook ep": ", ".join(eps(hsegs)) or ("AI" if typ == "C" else ""),
                   "Body eps": f"{eps(body)[0]}–{eps(body)[-1]} ({', '.join(eps(body))})", "Body length": hms(bodyT),
                   "Timeline length": hms(T), "Cliffhanger": o.get("cliff", "")})
    md += [f"## {o['name']}  (loại {typ or '-'} · {scen} · timeline {hms(T)} · body {hms(bodyT)})",
           f"- Hook: {hook.get('desc','')}" + (f" (để trống {lead:.0f}s đầu timeline cho hook AI)" if lead else ""),
           f"- Cliffhanger: {o.get('cliff','')}", f"- Tập dùng: {', '.join(used)}", "",
           "| # | File | Tập | Src IN | Src OUT | Rec IN | Rec OUT | s |", "|---|---|---|---|---|---|---|---|"] + rows + [""] + [f"- {n}" for n in o.get("notes", [])] + [""]
write_batch_xml(list(groups.values()))
os.makedirs(f"{out}/_Docs", exist_ok=True)
open(f"{out}/_Docs/{P['show']}_CutPlan.md", "w").write("\n".join(md))
if report:
    with open(f"{out}/_Docs/{P['show']}_Report.csv", "w", newline="", encoding="utf-8-sig") as f:
        w = csv.DictWriter(f, fieldnames=list(report[0])); w.writeheader(); w.writerows(report)
```
XML: FCP7 xmeml v4 theo đúng bố cục Premiere tự xuất (1 track video + 2 track audio mono của clip stereo, có link). `<in>/<out>` tính theo frame từ đầu file, `<pathurl>` = `file://localhost` + đường dẫn tuyệt đối (percent-encode). Đã kiểm chứng trên Premiere 26.5.2 (02/11/2026).
**Không dùng EDL nữa:** Premiere 26.5 import EDL → Link Media thì clip chạy từ đầu file (Media Start của clip offline = source IN), tick Align Timecode cũng không sửa được → lệch sub. Chỉ xuất `.edl` khi user yêu cầu (`"edl": true`).
**Dự phòng khi XML vẫn lỗi:** render sẵn mỗi output thành `.mov` (từng segment: `ffmpeg -ss <IN-0.004> -i <tập> -frames:v <N> -t <N/fps> -c:v libx264 -preset veryfast -crf 14 -pix_fmt yuv420p -r <fps> -c:a pcm_s16le -ar 48000 -ac 2`, rồi `-f concat -c copy`), đếm frame kiểm tra, đặt cạnh `.srt` cùng tên. Cowork: segment để ở `$HOME/parts` (ngoài mnt), chạy song song `&` + `wait`, mỗi lệnh dưới 180s.

## Bước 5: Soi điểm cut (bắt buộc)
Xuất frame ở mọi IN và OUT trừ 1 frame (0.04s), ghép tấm, xem:
```bash
L='12.90 1.mp4 1in;23.44 1.mp4 1out;...'
IFS=';'; for e in $L; do IFS=' ' read t f lab <<< "$e"; ffmpeg -nostats -loglevel error -y -ss $t -i "$f" -frames:v 1 -vf "scale=144:256,drawtext=text='$lab':x=4:y=4:fontsize=22:fontcolor=yellow:box=1:boxcolor=black" "_claude_tmp/C_$lab.jpg"; done
ffmpeg -nostats -loglevel error -y -pattern_type glob -i "_claude_tmp/C_*.jpg" -vf tile=10x4 -frames:v 1 _claude_tmp/CHK.jpg
```
OUT đã sang shot sau / IN còn dính shot trước → chỉnh rồi build lại. Frame đen/trắng ở IN → soi từng 0.3s. Dissolve không detect được → soi bằng frame. Kiểm tra frame cuối đúng cliffhanger, đuôi tập không còn hình đứng lâu.
Lưu ý: không xóa được file cũ trong `_claude_tmp/` → đặt tiền tố riêng cho mỗi lần soi (ví dụ `C_b03_*`) để glob không lẫn ảnh cũ.
Khi nghi sub lệch: dựng preview thấp (trim theo frame + `setpts=N/<fps>/TB` + `atempo` nếu interpret fps, `subtitles=` burn SRT) rồi xem frame ở vài câu thoại. Trích frame từ preview có burn sub thì dùng `-copyts -ss` để sub không bị lệch.

## Bước 6: Hook AI cho loại C (sau khi xong XML + SRT)
Mỗi creative loại C có 1 brief, độ dài ~`ai_len` giây:
- **Frame 0 đã là cao trào**, có 1 câu thoại đắt và 1 cú lật ở giây cuối. Dùng pattern thắng: cặp đôi quyền lực cấm kỵ, câu chiếm hữu, UI (livestream, đồng hồ đếm ngược…), lộ thân phận, tiền/hợp đồng, bị bắt quả tang. Kết hook bằng nhịp bị gián đoạn hoặc bị bắt gặp rồi cắt thẳng vào frame đầu của body.
- **Bám phim** (Trace chốt 12/11/2026): ý tưởng dựng từ xung đột chính và một cảnh/tình huống có thật trong phim (cùng nhân vật chính, trang phục, đạo cụ, địa điểm), đẩy lên cao trào hơn bản gốc: combat quyết liệt, giật gân (kề dao, rơi, bị bắt cóc, lộ thân phận), không bịa tuyến truyện mới.
- **Gợi cảm có kiểm soát** (feedback lead: creative quá nhạy cảm kéo click nhưng hại retention và payment). Cảnh nóng chỉ ở mức **khêu gợi, kích thích** (ánh mắt, môi sắp chạm, tay lướt, cởi cúc áo, đè tường), giữa nam chính và nữ chính (nhân vật trưởng thành, intimacy ngầm), dựa trên cảnh nóng có thật trong phim. Gắn tag mức độ: `romance` / `hot` / `very hot`. Không khoả thân lộ liễu.
- Các hook C khác nhau về địa điểm và mood, không trùng hook đã đề xuất trong story bible.
- Brief gồm: Tên · Loại C · Body dùng · Nối với cliffhanger nào · Ý tưởng (VN) · Start frame (VN) · Nhịp theo giây (có 1 câu thoại tiếng Anh) · Text overlay (nếu có) · Mức độ · Prompt gen tiếng Anh (`@Image1` = start frame, `@Image2`… = identity nhân vật, theo `claude/prompt-conventions-decisions.md`; có dòng "Implied intimacy, no explicit nudity" khi cần và dòng Negative).
- **Ảnh tham chiếu** (để gen AI giữ đúng người và dáng, Trace chốt 12/11/2026): mỗi nhân vật chính có **ít nhất 1 frame trung cảnh/toàn thân** (thấy từ đầu tới ít nhất ngang hông, tốt nhất cả người) chính diện hoặc 3/4, mặt rõ, đứng yên (không nhòe chuyển động), không bị người/vật/sub che, đủ sáng, đúng trang phục dùng trong hook; thêm 1 frame cận mặt nếu cần. Không lấy frame cắt nửa mặt, quay lưng, cảnh tối, cảnh rộng người quá nhỏ. Bối cảnh: 2–3 frame rộng, ít người. Chọn ở đầu hoặc giữa shot tĩnh, soi frame trước khi xuất. Xuất full-res vào `<batch>/_Refs/` (Studio tự lấy frame nét nhất trong ±4 frame cùng shot):
```bash
ffmpeg -nostats -loglevel error -y -ss <giây> -i <tập>.mp4 -frames:v 1 "<batch>/_Refs/<Nhan_vat>_E<tập>_<giây>.png"
```
  Ghi danh sách ảnh (nhân vật / bối cảnh / tập @ giây) trong brief.
- Lưu `<V>/<V>_Hook.md`, gộp `_Docs/<SHOW>_Hook_Ideas.md`.
- Loại A/B: ghi trong CutPlan hook lấy từ tập nào @ giây nào và vì sao chọn. **Theo LUẬT HOOK A/B**: cảnh cực cao trào nhìn thấy được (hôn/cảnh nóng, đánh nhau, cứu người, vả mặt, bị bắt…), trong 1 tập; cảnh chỉ có thoại không đủ làm hook. Luôn xem contact sheet trước khi chốt, vì sub có thể gây hiểu sai (ví dụ GD E21 "one-on-one" là bóng rổ, E29 người bị tạt là Victoria).

## Bước 7: Thư mục, giao file, báo cáo, ghi nhớ
```
~/Downloads/claude_output/<SHOW>_Batch<NN>/
  <SHOW>_B1/  <SHOW>_B2/            ← body chung (XML + SRT), dựng 1 lần trong Premiere
  <SHOW>_V7_E1-6/  …                ← mỗi creative: .xml  .srt  (_Hook.md nếu loại C; .mov nếu phải render dự phòng)
  _Refs/                             ← ảnh nhân vật + bối cảnh cho hook AI
  _Docs/  <SHOW>_CutPlan.md  <SHOW>_Report.csv  <SHOW>_Hook_Ideas.md
~/Downloads/claude_output/_archive_old_names/   ← file cũ chuyển vào bằng `mv -n`, không xóa
<folder video>/.dramacut/story-bible.md        ← bộ nhớ truyện (bản local)
```
- Cowork: build ở `/home/claude/<SHOW>_Batch<NN>` → copy `/mnt/user-data/outputs/<SHOW>_Batch<NN>/` → `device_commit_files` từng file. Ảnh `_Refs` xuất thẳng trên máy user bằng device_bash. Claude Code local: build thẳng vào folder.
- **Báo cáo cho user** (bắt buộc, để làm report nhanh): bảng mỗi creative gồm Tên · Loại A/B/C · Scenario (dạng `Hook AI + Time + E3`, `Pay Off E7 + Time + E1`) · Body (B1/B2) · tập body (E1–E6) · hook lấy từ tập nào @ giây · độ dài body · cliffhanger. Kèm khối text scenario để copy vào sheet. File `Report.csv` có sẵn.
- **Đặt tên video export** (khi user gửi folder Output): `video<ID>_hypereels_en_<giây làm tròn>s_1080x1920_<tên editor>_<ddmmyy>.mp4`, ID tăng dần, đổi tên bằng `mv -n`. Thứ tự theo số Output trong tên file (Finder có thể hiện lệch do sắp xếp). Muốn biết scenario của video đã export: so frame thu nhỏ (18x32 gray, 4fps, crop bỏ vùng sub) của output với các tập gốc bằng tương quan chuẩn hóa ≥0.8; đoạn không khớp ở đầu = hook AI, ở cuối = end card.
- **Cập nhật story bible** (cả Project và `.dramacut/`): map tập/file/sub/fps/thời lượng, tóm tắt mỗi tập (từ SRT), nhịp truyện + shot cut + đầu/đuôi đã cắt của tập đã đo, ứng viên hook/payoff/cliff, B1/B2 (segment), creative đã giao (loại, scenario, hook), hook AI đã đề xuất, ID export kế tiếp.
- Nhắc user xóa `_claude_tmp/`.

## Import vào Premiere (nhắc khi cần)
Import cả batch một lần: File > Import `<SHOW>_All.xml` → mỗi body một bin chứa body chung + các creative của nó. Hoặc từng file: File > Import `<tên>.xml` → Premiere tạo sẵn sequence đúng fps/kích thước, clip đã cắt đúng → kéo `.srt` cùng tên vào timeline, đầu file ở 00:00:00:00. Báo thiếu media → Locate 1 file tập, các tập khác tự nối, vẫn giữ điểm cắt. FPS lệch nhỏ (23.976): Interpret Footage về fps sequence trước khi import. Clip `realtime` (50/60 fps): không Interpret. Loại C: timeline đã chừa `ai_len` giây đầu, đặt hook AI vào đó.