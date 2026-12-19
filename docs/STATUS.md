# STATUS

| Feature | Trạng thái | Ghi chú |
|---|---|---|
| F01 Nền tảng + design system + shell | ✅ xong, đã merge vào main 01/11/2026 | Hướng "Sổ dựng". Xem chi tiết bên dưới. |
| F02 Server + Cài đặt + env | ✅ xong, đã merge vào main 01/11/2026 | Xem chi tiết bên dưới. |
| F03 Builder EDL/SRT + validator | ✅ xong, đã merge vào main 02/11/2026 | Chỉ server, không có màn hình. Xem chi tiết bên dưới. |
| F03b Builder xuất XML (thay EDL) | ✅ xong, đã merge vào main 02/11/2026 | Thêm chọn định dạng XML/EDL/SRT (user yêu cầu 02/11/2026). Xem chi tiết bên dưới. |
| F04 Quét series + Thư viện | ✅ xong, đã merge vào main 03/11/2026 | Giao diện thêm mẫu shadcn (bản JS thuần, user yêu cầu 02/11/2026); hộp thoại Thêm series + Cài đặt gọn (03/11/2026). Xem chi tiết bên dưới. |
| F05 Wizard + job.json | ✅ xong, đã merge vào main 03/11/2026 | Kèm các việc của Quyết định 03/11/2026 (realtime, luật hook, chỉ xuất hook). Xem chi tiết bên dưới. |
| F06 Pipeline phân tích + Hàng đợi | ✅ xong, đã merge vào main 03/11/2026 | Xem chi tiết bên dưới. |
| F07 Claude runner (JOB mode) | ✅ xong, đã merge vào main 03/11/2026 | Chạy thật Gold Digger: plan đạt lần đầu. Xem chi tiết bên dưới. |
| F08 Studio xem | ✅ xong, đã merge vào main 03/11/2026 (kèm chỉnh màu, thanh cuộn, kéo tua) | Nghiệm thu thật Gold Digger + JEM. Xem chi tiết bên dưới. |
| F09 Studio chỉnh + QA + Xuất | ✅ xong, đã merge vào main 04/11/2026, Premiere import OK | Gồm mục "Bổ sung" của Trace. Preview tức thì khi sửa (04/11/2026). Xem chi tiết bên dưới. |
| F10 Hook Lab | ✅ xong, đã merge vào main 04/11/2026 | Xem chi tiết bên dưới. |
| F11 Báo cáo + đặt tên + quét ngược | ✅ xong, đã merge vào main 05/11/2026 | Kèm nợ kỹ thuật F11 (chỉ tiêu thật, cột Batch, dòng chỉ hook) + hoàn tác đổi tên, sửa tay quét ngược (Trace yêu cầu 05/11/2026). Xem chi tiết bên dưới. |
| F12 Hoàn thiện + đóng gói | ✅ xong, đã merge vào main 05/11/2026 | Kèm trả nợ kỹ thuật F01–F11 (Trace yêu cầu 05/11/2026). Xem chi tiết bên dưới. |
| F13 Làm mới giao diện | ✅ xong (2 đợt), đã merge vào main 07/11/2026 | Brand #0297DE/#D83995, sidebar rail kính + pet, Studio dựng, So sánh, Thư viện dashboard, Hook Lab ăn mừng, trang chọn phim. Xem chi tiết bên dưới. |
| F14 Giảm usage Claude | ✅ xong, đã merge vào main 07/11/2026 | Chạy thật bản sao JEM Batch02: 4,95 → 0,57 USD giá niêm yết, ~5,7M → ~0,36M token. Xem `docs/features/F14-claude-usage.md`. |
| F15 Model + effort từng việc, chỉnh giao diện | ✅ xong (4 đợt + sửa), đã merge vào main 08/11/2026 | Xem `docs/features/F15-model-effort-ui.md`. Chưa chạy thật Claude nhiều lượt (nợ kỹ thuật). |
| F17 Cắt mượt, giữ khoảng lặng, hook 15–20s | ✅ xong, đã merge vào main 23/11/2026 (cùng F18) | Xem `docs/features/F17-smooth-cuts.md`. |
| F18 Sub đa ngôn ngữ + chỉ phân tích tập đã chọn | ✅ xong, đã merge vào main 23/11/2026 | Xem `docs/features/F18-multilang-subs.md`. Dịch thật 2 tập Gold Digger qua Claude; sửa ghép SRT tên `EPn_EN.srt`. |
| F20 Phim sub cứng (không SRT, đọc sub bằng OCR) | ✅ xong trên nhánh `feat/F20-burned-subs`, chờ Trace duyệt | Xem `docs/features/F20-burned-subs.md`. Kèm `fix(scan)` 25 fps trong sequence 30 dựng thời gian thật. Chạy thật Bound by the Blood Pendant từ Wizard: plan đạt lần đầu, 0 cắt ngang câu, chỉ XML. Chưa import Premiere. |
| F16 Hook Lab thành xưởng hook AI (Claude chat + Higgsfield) | ✅ xong, đã merge vào main 09/11/2026 | Xem `docs/features/F16-hook-studio.md`. Chat, báo giá, gen ảnh/video, chấm điểm Virality Predictor đã chạy thật trên Higgsfield. Kèm nhiều body + xuất từng phần (mục 09/11/2026). |

## F01 · đã làm
- Hướng thể hiện đã chốt ghi ở cuối `docs/03-DESIGN-SYSTEM.md`, ảnh ở `docs/design-refs/`.
- `npm run dev` chạy server (`:4317`, chỉ `/api/health`) + web (`:5173`).
- Token SCSS `web/src/styles/tokens/`, theme `styles/themes/`, mỗi component một file `styles/components/`.
- `web/src/lib/` i18n · theme · motion · shortcuts · icons · dom; `state/` store + prefs; `router.js`.
- Shell `components/shell/`, component `components/ui/`, màn trống `screens/placeholder.js` (mỗi feature sau thay bằng thư mục `screens/<tên>/`), trang `#/dev/components`.

## F01 · cách kiểm tra
- `npm test` (20 unit test), `npm run lint`, `npm run e2e` (83 test, ảnh ma trận ở `web/test-results/shots/`).
- Playwright cần Chromium: `npx playwright install chromium` (một lần). Trong sandbox của Claude Code, Chromium chỉ chạy khi tắt sandbox cho lệnh đó.
- Tự kiểm: `npm run dev` → http://localhost:5173. Bấm nút mặt trời/mặt trăng trên top bar đổi Sáng/Tối/Hệ thống và Kính/Trong/Đặc; menu VI/KR/EN đổi ngôn ngữ; nút cạnh logo hoặc `[` thu gọn sidebar, `]` đóng inspector; `⌘1–7` chuyển màn; reload vẫn giữ lựa chọn. Mở `#/dev/components` xem mọi component.

## F02 · đã làm
- Server: `config.js` (cổng, `DRAMACUT_HOME`/`DRAMACUT_PORT` để test), `store.js` (ghi JSON nguyên tử, hàng đợi ghi), `http-error.js` (mọi lỗi `{error, code}`), `sse-hub.js` (heartbeat 15s).
- `GET/PUT /api/settings`: file ở `~/Library/Application Support/DramaCut/settings.json`; giá trị sai → 400 `VALIDATION` kèm danh sách trường; file hỏng → sao lưu `settings.json.bak-<thời gian>` rồi dùng mặc định (không xóa).
- `GET /api/system/env`: ffmpeg, ffprobe, whisper-cli, model Whisper, Claude Code (phiên bản + `claude auth status --json`, không tốn token). Timeout 5s mỗi lệnh, cache 60s, `?refresh=1`. Thiếu → `ok:false` + lệnh cài.
- `POST /api/system/pick-folder` (osascript, bấm Hủy trả `canceled`). `GET /api/media?path=` có Range, chỉ trong `knownSeries` (so realpath: chặn `..`, symlink, folder tên na ná).
- Web: `lib/api.js`, `lib/sse.js` (tự nối lại 1s → 30s), `state/settings-sync.js` (prefs ↔ server, gom PUT 300ms, phần chưa gửi giữ qua reload, lựa chọn F01 ở localStorage tự chuyển lên lần đầu), `state/env.js`.
- Màn **Cài đặt** `screens/settings/`: Hồ sơ (tên editor + ví dụ tên file, bảng chỉ tiêu sửa tại chỗ), Giao diện (theme, ngôn ngữ, hiển thị, độ trong suốt 0–100% → blur 32–12px, giảm trong suốt, mật độ, giảm chuyển động), Công cụ (bảng trạng thái, lệnh cài + nút sao chép, Inspector chi tiết, kiểm tra lại, timeout Claude, đường dẫn model). Tự lưu, trạng thái lưu ở đầu màn.
- Badge Claude trên thanh trên theo env-check (xanh/vàng/đỏ, bấm mở Cài đặt). Chỉ tiêu hiện ở cuối sidebar.

## F02 · cách kiểm tra
- `npm test` (70 unit test: 38 server + 32 web), `npm run lint`, `npm run e2e` (131 test, 186 ảnh ở `web/test-results/shots/`, gồm `settings-*` và `settings-missing-*`).
- E2E chạy cặp server riêng ở cổng 4319/5175 với settings tạm trong `$TMPDIR/dramacut-e2e`, không đụng settings thật và bản `npm run dev` đang mở. Test giao diện dùng server giả theo trang (`mockApi` trong `web/e2e/helpers.js`); test "server thật" ghi xuống đĩa rồi reload.
- Tự kiểm: `npm run dev` → http://localhost:5173/#/settings. Đổi tên editor, thêm chỉ tiêu, đổi theme: reload vẫn còn, file `~/Library/Application Support/DramaCut/settings.json` đổi theo. Tắt server: màn vẫn mở, báo không kết nối; bật lại thì tự gửi phần chưa lưu.

## F03 · đã làm
- `server/src/services/builder/`: `timecode.js` (làm tròn kiểu Python: `roundHalfEven`, `fixed`), `srt.js` (parse + wrap không mồ côi), `edl.js` (CMX3600), `report.js` (scenario, CutPlan.md, Report.csv), `index.js` (`buildPlan(plan, {baseDir})` → `{files, summary}` không ghi đĩa; `writeBuild(outDir, files)` ghi nguyên tử; `segmentsLength` dùng chung).
- `server/src/services/plan-validate.js` + `server/src/schemas/plan.schema.json` (ajv). `validatePlan(plan, {request})`, `request` = `job.request`; không có request thì chỉ kiểm cấu trúc + luật chung. Lỗi `{rule, path, params, message}`, `formatErrors()`.
- `store.js` thêm `writeFileAtomic` (writeJsonAtomic dùng lại).
- Fixture mới `fixtures/plans/abc_b1_b2_single.json` (B1 + B2, A/A/B/C, sub 1 dòng 28 ký tự, ai_len 6.5 để thử làm tròn) + đáp án sinh bằng python3. `scripts/golden-update.js` (`npm run golden:update`).

## F03 · cách kiểm tra
- `npm test` (122 unit test, gồm `builder-golden`, `builder-srt`, `builder-timecode`, `plan-validate`), `npm run lint`.
- `npm run golden:update` rồi `git status fixtures/` phải sạch: bản Python hiện tại vẫn cho cùng đáp án.
- Không có giao diện nên không có ảnh Playwright cho F03.

## Quyết định 02/11/2026: đầu ra chính là Premiere XML, không còn là EDL
- Premiere 26.5.2 import EDL rồi Link Media thì clip chạy từ đầu file, sub lệch. XML (FCP7) import đúng, đã thử thật với GD Batch03.
- Đường dẫn có emoji/chữ Hàn làm Premiere lỗi khi import XML, nên thư mục xuất mặc định là `~/Downloads/claude_output/` (tên ASCII).
- Skill `drama-ua-cut` v6 (`skills-src/`, đã chép vào `.claude/skills/`) xuất XML + SRT. Bản Python tham chiếu: `engine-reference/build_cuts_xml.py`, đáp án `fixtures/expected-xml/`.
- Builder JS (F03) vẫn xuất EDL cho tới khi xong F03b.

## F03b · đã làm
- `builder/xml.js`: port `write_xml` (FCP7 xmeml v4, 1 track hình + 2 track tiếng mono có link, `<file>` khai báo một lần, pathurl percent-encode như `urllib.quote`, record mixed fps đổi sang fps sequence, loại C bắt đầu ở `round(ai_len*fps)`).
- `buildPlan(plan, { formats })`: định dạng `xml` / `edl` / `srt`; không truyền thì như Python (XML + SRT, EDL khi `plan.edl`). Thiếu `srcdir` mà cần XML thì `BuildError`. `warnings: ['non-ascii-path']` khi `srcdir`/`outdir` có ký tự ngoài ASCII. Nhãn báo cáo "EDL length" → "Timeline length", `summary.edlLen` → `timelineLen`.
- Schema plan: `srcdir` bắt buộc, `frames`, `width`, `height`, `samplerate`, `edl`.
- `engine-reference/build_cuts.py` giờ là bản XML (bản EDL cũ trong lịch sử git). 5 plan mẫu ở `fixtures/plans/` (4 plan cũ có `srcdir` + `"edl": true`, thêm `gd_batch03`), đáp án gộp về `fixtures/expected/`. `golden:update` ghi `<uuid></uuid>` để sinh lại không làm đổi file.
- Settings: `outputRoot` (mặc định `~/Downloads/claude_output`, đổi thì server tạo thư mục và kiểm ghi được, không được → 400 `notWritable`), `exportFormats` (mặc định `["xml","srt"]`). `POST /api/system/reveal` chỉ mở đúng `outputRoot` trong Finder.
- Màn Cài đặt: mục **Xuất** giữa Hồ sơ và Giao diện (đường dẫn, Đổi thư mục, Mở trong Finder, cảnh báo vàng non-ASCII, lỗi không ghi được, 3 công tắc định dạng).

- **Bổ sung sau khi Trace duyệt (02/11/2026):**
  - Số body theo số video (`server/src/services/body-plan.js`): ≤4 video 1 body ~4:00; từ 5 video B1 3:00–3:30 + B2 6:15–6:45, chia đôi số video, A/B/C chia đều (`spreadTypes`). Validator dùng `request.bodies` [{name, min, max, outputs}] thay cho `bodyMin/bodyMax` + luật "đúng 2 body": luật mới `bodies-match`, `body-outputs`, `body-types`, độ dài theo từng body.
  - Luật `name-eps`: tên `<SHOW>_V<n>_E<từ>-<đến>` phải khớp tập đầu/cuối của body.
  - `<SHOW>_All.xml`: cả batch một file, mỗi body một bin (body chung + creative của nó), video khai báo một lần, id clip không trùng. Thêm vào cả `build_cuts.py` và script trong skill (giống hệt); XML từng timeline không đổi byte nào.
  - Hook AI mặc định 10s (docs, skill). Fixture Batch03 giữ 8s vì là dữ liệu đã giao.
  - Sửa lỗi lưu Cài đặt: server từ chối trường nào (400) thì bỏ trường đó, trả giá trị cũ, phần còn lại gửi tiếp, không lặp lại.
  - Skill `drama-ua-cut` sửa luật 3, 4, các bước JOB, Bước 3, Bước 4, Import cho khớp.

## F03b · cách kiểm tra
- `npm test` (161 unit test), `npm run lint`, `npm run e2e` (153 test; ảnh mới `settings-output-*` ở `web/test-results/shots/`).
- `npm run golden:update` rồi `git status fixtures/` phải sạch. Sau khi chuyển: mọi `.edl` và `.srt` cũ không đổi một byte (đã kiểm), chỉ CutPlan/Report đổi nhãn và có thêm `.xml`.
- E2E đặt `DRAMACUT_OUTPUT_ROOT` vào thư mục tạm, không tạo `~/Downloads/claude_output` thật.
- **Premiere (Trace kiểm 02/11/2026):** import XML do builder JS xuất (`~/Downloads/claude_output/GD_Batch03_tool_check/`) vào Premiere 26.5 chạy đúng.
- **Premiere, file gộp (Trace kiểm 02/11/2026):** import `GD_All.xml` (`~/Downloads/claude_output/GD_Batch03_all_check/`) vào Premiere 26.5 ổn.

## F04 · đã làm
- Server `services/scan/`: `labels.js` (tên → E2.1, sắp tự nhiên), `pair-srt.js` (ghép SRT theo số tập; nhóm cùng số thử mọi cách ghép, chọn cách câu thoại cuối không vượt thời lượng video: Gold Digger `2_A` ↔ `2_2.srt`, `2_B` ↔ `2_1.srt`), `warnings.js` (unlabeled, dup-number, probe-failed, no-srt, name-mismatch, srt-too-long, fps-differs; fps số đông; SRT thừa), `index.js` (quét cấp đầu, tự tìm folder SRT cạnh bên, đoán tên phim + mã, quét lại giữ chỗ sửa tay và số đo file không đổi).
- `probe.js` (ffprobe ≤3 song song, `mapLimit`), `analyze/sheets.js` (thumbnail 144×256 mỗi tập + poster 360×640 ở 40% tập giữa nửa đầu; tạm tới F06), `series-store.js` (ajv `schemas/series.schema.json`, hàng đợi theo folder, file hỏng thì sao lưu), `series-service.js` + `routes/series.js`: `GET /api/series`, `POST /scan`, `GET/PUT /:id`, `PUT /:id/mapping`, `POST /remove`. SSE `series`, `series-scan`, `series-thumbs`.
- Quét thêm folder vào `settings.knownSeries`; chỉ tiêu có `seriesId` (gắn khi bấm "Quét folder" ở hàng chỉ tiêu, chưa gắn thì ghép theo tên).
- Web: component mới theo mẫu shadcn (skill `shadcn-patterns`): `data-table` (sort theo cột, roving tabindex, ↑↓/Enter), `table-toolbar` (tìm + lọc nhiều lựa chọn có số đếm + Xóa lọc), `hover-card`, `item`, `alert`, `progress`, badge `outline`; `episode-ruler` (thước tập, mốc đổi fps, hover card có thumbnail). `lib/format.js`, `lib/watch.js`, `state/series.js`. Popover lật lên khi dưới không đủ chỗ.
- **S1 Thư viện** `screens/library/`: bảng phim + chỉ tiêu chưa có folder + folder mất, Inspector (thước tập, Cần chú ý, batch, Tạo output / Quét lại / Bỏ khỏi Thư viện), nền poster mờ 60px theo hàng đang rê/chọn, màn trống, dải tiến độ quét.
- **Wizard bước 1** `screens/wizard/` (`#/wizard`, `#/wizard/:id`): thanh 4 bước (2–4 khóa), folder video/SRT bằng hộp thoại macOS, tên + mã + Original/Supplied (tự lưu), thước tập, Alert tóm tắt cảnh báo, bảng ghép (sửa nhãn, menu SRT, ô tick nhánh phụ, ô vàng đúng ô lỗi + tooltip), Inspector từng tập giải thích cảnh báo bằng số thật.
- Cài đặt › **Dữ liệu**: danh sách phim đã biết, Bỏ khỏi Thư viện (không xóa file).
- Fixture `fixtures/gd/series.json` + `fixtures/gd/thumbs/` lấy từ lần quét thật (đường dẫn đổi sang `/Users/trace/…`, 2_B đánh dấu nhánh phụ).

- **Bổ sung sau góp ý (03/11/2026):**
  - Hộp thoại **Thêm series** ở Thư viện (nút hoặc phím N) thay cho việc sang Wizard: ô tên có gợi ý (`ui/combobox.js`, `lib/fuzzy.js`) gồm folder phim trong `~/Downloads` (`services/folder-suggest.js`, `GET /api/series/folders`: ≥3 file tên theo số tập, bỏ folder xuất/poster/app, folder đã quét dùng lại tên/mã trong series.json) và tên đã dùng (`settings.recentTitles`); số video 4/6/10 + luật body lấy từ `body-plan.js`; mã + loại; thêm xong ở lại Thư viện.
  - Chỉ tiêu chuyển về Thư viện: sửa tại chỗ trong Inspector, menu "…" (`ui/dropdown-menu.js`): mở bảng ghép, quét lại, xóa chỉ tiêu, bỏ khỏi Thư viện. Hàng chỉ tiêu "Quét folder" mở hộp thoại với tên + số + folder trùng tên chọn sẵn.
  - Cài đặt gọn: thanh mục trái (thành tab ngang khi hẹp), Hồ sơ chỉ còn tên editor + lối tắt chỉ tiêu, bỏ bảng chỉ tiêu và mục Dữ liệu, định dạng xuất thành nhóm nút bật/tắt một hàng. Phần Xuất giữ ở Cài đặt làm mặc định (user chốt 03/11/2026).
  - Component mới: `ui/modal.js` (dialog gốc), `ui/combobox.js`, `ui/dropdown-menu.js`.
- **Bổ sung lần 2 (03/11/2026):**
  - Tạo output từ thanh bên (`#/wizard`) là trang chọn phim (`screens/wizard/series-picker.js`): phim mở gần nhất lên đầu (`settings.recentSeries`), tìm theo tên/mã, không có nút Thêm series. Bước 1 có tên phim + "Đổi phim" và dòng **Chỉ tiêu** sửa được kèm luật chia body (`library/quota-control.js` dùng chung với Inspector).
  - Thư viện: nút "Tạo output" trên từng hàng (double click giữ nguyên); toast thêm phim có nút "Tạo output" (`toast({ action })`).
  - Thước tập gọn: chỉ đánh dấu đoạn lệch fps so với số đông bằng vạch vàng mảnh + nhãn "E9 · 50 fps", nhãn gần nhau chỉ giữ một (`fpsRuns`).
  - Gợi ý Thêm series: danh sách không che nút ở chân hộp thoại; chưa gõ gì thì folder không có SRT gom vào "Folder khác (n)".
  - Cài đặt › **Dữ liệu** trở lại: bảng phim (Mở Finder qua `POST /api/series/reveal`, Quét lại, Bỏ có hộp xác nhận), tên đã lưu, nơi tìm gợi ý + Tìm lại.
  - Quét: chọn nhầm folder cha (vd. `6.🟢Jared's Estranged Mate`) thì tự quét folder con chứa tập (`episodeDir`). Thư viện thật của Trace còn một mục Jared trỏ vào folder cha (1 tập, id `jem`, chỉ tiêu đang gắn vào mục này): bỏ ở Cài đặt › Dữ liệu rồi sửa chỉ tiêu ở mục `…/video`.

## F04 · cách kiểm tra
- `npm test` (227 unit test: thêm `scan`, `series-route`, `probe-sheets`, `folder-suggest`, `web/test/library`, `web/test/add-series`), `npm run lint`, `npm run e2e` (272 test, thêm ảnh `pick-*` (trang chọn phim); `library.spec.js` (gồm hộp thoại Thêm series) + ảnh `add-series-*-suggest/filled`, `shell-*` (Thư viện có dữ liệu), `wizard-*`, `library-empty-*`, `library-hover-*`, `wizard-episode-*` ở `web/test-results/shots/`).
- **Folder thật (02/11/2026):** quét `~/Downloads/4. 🟢[실사]Mistaken for a Gold Digger/Video(영상)` mất 0,9s: 35 tập, SRT tự tìm ở `Subtitle(자막[srt])`, ghép đúng 2_↔2_0, 2_A↔2_2, 2_B↔2_1; E1–E5 báo 23.976 fps (số đông 24); 35 thumbnail + poster trong `.dramacut/thumbs/`; `story-bible.md` có sẵn không bị đụng. id của phim là `mgd` (mã đoán MGD lúc quét đầu, đã đổi mã thành GD; id giữ nguyên).
- Tự kiểm: `npm run dev` → `#/library` → "Thêm series" → chọn folder video → bảng ghép; sửa SRT/nhánh phụ rồi reload vẫn còn.

## F05 · đã làm
- **Quyết định 03/11/2026 (làm trước, commit riêng):**
  - Builder JS đọc `clips[*].realtime` giống hệt `build_cuts.py` (record + SRT theo thời gian thật, `segmentsLength` có hệ số). Plan mẫu mới `fixtures/plans/realtime_50fps.json` (E7 50 fps, E9 60 fps cạnh E5 23.976). XML không đổi vì bản Python vốn đã đổi record sang fps sequence.
  - Scan tự gắn `episodes[*].realtime` khi fps > 1.5 × `seqFps`, cảnh báo `fps-realtime` (không Interpret) thay cho `fps-differs`; Thư viện/Wizard bước 1 có dòng riêng.
  - Validator: luật `hook-one-episode` (hook A/B chỉ 1 file), nhắc `hook-length` ngoài 8–40s (`level: 'warning'`, không chặn; `formatErrors` ghi "(nhắc)"). `request.mode = 'hooks'`: bỏ luật body, kiểm tên `<SHOW>_Hook<A|B><n>_E<tập>_<Mo_ta>` (`hook-name`), loại chỉ A/B (`hooks-type`), khoảng tập, số hook ≥ chỉ tiêu (xuất dư được). Schema plan: A/B chỉ bắt buộc `hook.segments` khi có `body`.
- Server: `body-plan.js` thêm `defaultRatio` (4:3:3, phần dư lớn nhất, hòa ưu tiên A rồi B). `services/jobs/`: `episodes.js` (tập dùng được, khoảng, mặc định nửa đầu, `jobEpisodes`), `request.js` (`requestErrors` → `{step, field, code}`, `normalizeRequest`; web dùng chung), `estimate.js`, `hook-sheet.js`, `index.js` (preview + create, giữ số Batch/Hooks/V trong hàng đợi của folder phim, không ghi đè folder batch đã có). `schemas/job.schema.json`. `routes/jobs.js`: `POST /api/jobs/preview`, `POST /api/jobs`. `builder/formats.js` tách `FORMATS` cho web.
- Web: component `ui/range-dual.js` (kéo trên rãnh, hai tay nắm role=slider, phím ←→/Shift/Home/End/Delete), `ui/donut.js` (A:B:C kéo hai mốc, phím), `ui/stepper.js`; `_chip-group.scss` tách từ Cài đặt.
- Wizard: `wizard-model.js` (hàm thuần), `state/drafts.js` (nháp localStorage theo phim, có try/catch), `step-source.js` (bước 1 tách khỏi index), `step-episodes.js`, `step-request.js` + `body-table.js` + `sub-preview.js` (wrap thật của builder trên câu Gold Digger E3), `step-review.js`. Thanh bước bấm được, ✓ bước đã qua; chuyển bước trượt 24px + fade (`slideIn`, giảm chuyển động chỉ fade). Phim không còn cảnh báo thì mở thẳng bước 2. Tạo job xong xóa nháp, sang Hàng đợi.

## F05 · cách kiểm tra
- `npm test` (286 unit test: thêm `jobs.test.js` (tỉ lệ 10/6/4/7/3/1, chọn tập, mã lỗi, ước tính, route ghi job.json hợp lệ schema, giữ số Batch/V, chế độ hook), `plan-validate` (luật hook), `scan` (realtime), `web/test/wizard.test.js`), `npm run lint`.
- `npm run golden:update` rồi `git status fixtures/` phải sạch (gồm plan realtime).
- `npm run e2e` (333 test): `wizard.spec.js` (đi hết 4 bước bằng chuột + bàn phím, khóa bước, nháp qua reload, chỉ xuất hook), ảnh `wizard-{episodes,request,review}-{1280,1440,1920}-{light,dark}-{vi,ko,en}` + `wizard-request-*-bottom`, `wizard-hooks-*` ở `web/test-results/shots/`.
- Tự kiểm: `npm run dev` → Tạo output → Gold Digger → Tiếp → kéo làn Hook trả phí → Tiếp → đổi số video / kéo donut → Tiếp → Phân tích & tạo output → file `<folder video>/.dramacut/jobs/<jobId>/job.json`, `series.json` tăng `nextBatch`/`nextV`.

## F06 · đã làm
- **Pipeline** (`server/src/services/`): `tool-run.js` (spawn ffmpeg/whisper-cli không qua shell, hủy bằng AbortSignal, % từ `-progress pipe:1` / `-pp`), `analyze/edges.js` (freezedetect n=0.003 d=0.4, blackdetect d=0.1 pix_th=0.10, silencedetect −38dB d=0.7 ở 4s đầu + 8s cuối → `headIn/tailOut`, kẹp theo cue để không cắt vào thoại), `analyze/scenes.js` (scene 0.3 trên ảnh 144×256), `analyze/contact-sheet.js` (1 fps 144×256 lưới 12×6 + sheet quét hook theo `job.hookScan`; số giây / `E3@42` vẽ bằng **sharp** vì ffmpeg brew không có drawtext; chọn frame đầu mỗi ô giây bằng `select` vì bộ lọc `fps` lấy lệch ~¼ giây), `analyze/frame-score.js` (thumbnail + poster: frame nét, tương phản, sáng vừa trong 20–70% tập, tránh điểm đổi shot), `analyze/transcript.js` (SRT → cues; thiếu SRT: WAV 16 kHz → `whisper-cli -l en -osrt` → `transcripts/Ex.srt`), `analyze/episode-file.js` (ghi `episodes/Ex.json` theo phần, schema `episode.schema.json`, cache theo `size:mtime` + `STEP_VERSION`), `probe.js` `countFrames` (`-count_packets` → `frames`).
- `pipeline/index.js` chạy một bước (Đo / Frame / Thoại) của một tập, bỏ qua khi cache còn; cập nhật `series.json` (status, thumb, poster). `pipeline/job-state.js` (`state.json`), `pipeline/eta.js` (giây/phút video, tự học theo bước vừa chạy).
- **`server/src/queue.js`**: hàng đợi bền (đọc `jobs/*/state.json` của mọi phim trong Thư viện lúc khởi động, bước dở chạy lại), 1 bước nặng một lúc trên cả máy, job cũ trước, bước lỗi không chặn tập khác; tạm dừng / tiếp tục / hủy (dừng ngay ffmpeg) / chạy lại bước lỗi; log `analyze.log`; SSE `job`, `job-progress` {jobId, ep, step, pct, eta}, `job-log`, `job-done`; thông báo macOS khi xong (`notify.js`, tắt khi chạy với `DRAMACUT_HOME` như e2e). Job chưa có state.json (tạo trước F06) hiện "Tạm dừng", không tự chạy.
- Hiệu năng: `-threads 2` đặt trước `-i` (trước đây chỉ giới hạn phần mã hóa: CPU 948%), `-filter_threads 2`, giải mã VideoToolbox, sharp 2 luồng → Gold Digger E1–E4 82s, CPU trung bình ~40%. Hằng số ước tính (`jobs/estimate.js`, `pipeline/eta.js`) chỉnh theo số đo thật.
- Route: `GET /api/jobs`, `GET /api/jobs/:id`, `POST /:id/pause|resume|cancel|retry`, `POST /api/jobs` đưa vào hàng đợi, `POST /api/series/:id/clear-cache` (409 khi phim đang có job).
- **S3 Hàng đợi** `screens/queue/`: bảng job (mới nhất trên, tiến độ, còn lại), chi tiết job (thanh tổng có dải sáng, nút theo trạng thái, hủy có xác nhận), bảng tập với 4 chấm Đo → Frame → Thoại → Claude (`ui/step-dot.js`: chờ/chạy + %/xong/cache/lỗi/không cần/chưa bật) và thời gian máy chạy, bảng cuộn trong khung; log terminal thu gọn, bấm tập để lọc; Inspector: yêu cầu, thư mục xuất, thời gian, bước lỗi kèm lý do. `#/queue/<jobId>` (Wizard tạo job xong và toast mở đúng job). `state/jobs.js` nhận SSE, % sửa tại chỗ.
- Top bar: chấm job theo hàng đợi (xanh nhấp nháy đang chạy, đỏ lỗi, vàng tạm dừng), bấm mở Hàng đợi. Toast khi job xong ở mọi màn.
- Thư viện: menu "…" có **Xóa cache phân tích** (hộp xác nhận nói rõ xóa gì, giữ gì) khi phim đã có kết quả đo.
- Fixture `fixtures/gd/queue/` (state, job, log của lần chạy thật Gold Digger E1–E4 + E20–E21).

## F06 · cách kiểm tra
- `npm test` (319 unit test: thêm `analyze.test.js` (clip mẫu tạo bằng ffmpeg: 0.2s đen đầu, 1s đứng hình cuối → headIn ≈ 0.2, tailOut ≈ 3.17; scene, đếm frame, contact sheet + sheet hook, chọn frame, Whisper giả), `queue.test.js` (thứ tự, 1 việc một lúc, tạm dừng/hủy/chạy lại, khởi động lại chạy tiếp, pipeline thật trên clip: lần 2 lấy cache, video đổi thì đo lại), `jobs.test.js` (route hàng đợi, xóa cache), `web/test/queue.test.js`), `npm run lint`.
- `npm run e2e` (360 test): `queue.spec.js` (đang chạy, lọc log, tạm dừng/tiếp/hủy, lỗi, trống, chấm top bar, Xóa cache phân tích) + ảnh `queue-{1280,1440,1920}-{light,dark}-{vi,ko,en}`, `queue-error-1440-*`, `queue-empty-1440-*` ở `web/test-results/shots/`.
- **Chạy thật (03/11/2026)**: Gold Digger E1–E4 (sheet hook E3–E4) lần 1 82s, lần 2 0.0s (mọi bước "có sẵn"). E3: 57 shot, đuôi 2.2s đứng hình → `tailOut` 130.839 (câu cuối hết ở 130.588). Whisper thật trên E2 (19s) mất 9.4s. Job đầy đủ E1–E4 + E20–E21 (51 bước) qua màn Hàng đợi trên bản sao folder (video symlink, settings tạm), không đụng dữ liệu thật.
- Tự kiểm: `npm run dev` → Tạo output → … → "Phân tích & tạo output" → màn Hàng đợi mở đúng job; xem chấm từng tập chạy, bấm Tạm dừng / Tiếp tục; xong có toast + thông báo macOS; tạo lại job cùng khoảng tập thì chạy gần như tức thì. File ở `<folder video>/.dramacut/episodes/`, `sheets/`, `jobs/<jobId>/state.json`.

## F07 · đã làm
- `services/claude-stream.js`: stream-json → sự kiện (`read`/`view` tập nào, `write`, `say`, `result` với `PLAN_OK`/`PLAN_FAIL`, nhận ra chưa đăng nhập). `services/claude-runner.js`: đọc cờ từ `claude --help` (thiếu cờ bắt buộc → `CLAUDE_FLAGS`), spawn không qua shell, `cwd` = repo, giải mã UTF-8 theo dòng chảy, timeout `claudeTimeoutMin` (SIGTERM rồi SIGKILL), hủy ngay khi tạm dừng/hủy, stream thô vào `claude.log.ndjson`.
- **Quyền**: `--add-dir <.dramacut>`, `--permission-mode default`, Write/Edit chỉ trong `//<.dramacut>/**` (escape ký tự glob như `[실사]`), cấm Bash/WebFetch/WebSearch, `--strict-mcp-config`. Đã thử thật: ghi ngoài luật bị từ chối.
- `pipeline/plan-step.js`: kiểm `claude` đã cài + đăng nhập (không tốn token) → JOB → `validatePlan` (mục `warning` chỉ nhắc) → lỗi chặn thì `errors.json` + FIX đúng 1 lần → vẫn lỗi: `review` → đạt: `buildPlan` theo `request.formats` vào `jobs/<id>/build/` + `result.json` (summary, CLIPPED). Plan cũ đổi tên `plan.prev.json`, `result.json` cũ bỏ trước khi chạy.
- Hàng đợi: bước Claude là task cuối của job (`{ep: null}`, trạng thái `state.claude`), chỉ chạy khi bước máy không lỗi; chấm Claude từng tập theo tập Claude đọc/xem; job `done` / `review` / `error`; Chạy lại từ `review` và từ job cũ `analyzed` (state trước F07 tự chuyển định dạng). Log `claude-read|view|write|say|fix|built`. `GET /api/jobs/:id` trả thêm `result`. Thông báo macOS theo trạng thái mới.
- Màn Hàng đợi: "Claude đang xem E3…", khối báo chưa đăng nhập / chưa cài / bản cũ (nút Mở Cài đặt), khối "Cần xem" liệt kê lỗi validator (≤5), cảnh báo CLIPPED; nút Mở Studio / Chạy lại Claude / Lên plan với Claude; Inspector mục Claude (số lần chạy, lượt, thời gian, thư mục build). Toast "Plan xong" có nút Mở Studio.
- `--max-turns 120` (Trace chốt 03/11/2026, spec ghi 60).
- Skill `drama-ua-cut` không đổi (bản trong `.claude/skills/` giống `skills-src/`, đã có Chế độ JOB).

## F07 · cách kiểm tra
- `npm test` (350 unit test: thêm `claude-stream` (gồm mẫu stream thật 2.1.316 `fixtures/claude/real-max-turns.ndjson`), `claude-runner`, `plan-step` (Claude giả `fixtures/claude/fake-claude.js`: đạt, sửa 1 lần, vẫn sai, JSON hỏng, PLAN_FAIL, chưa đăng nhập, không ra plan, timeout, hủy, dòng dài chữ Việt/emoji), `queue` (bước Claude, khởi động lại, ETA), `web/test/queue`), `npm run lint`.
- `npm run e2e` (397 test): `queue.spec.js` thêm Claude đang xem / plan đạt / cần xem / chưa đăng nhập / job cũ; ảnh `queue-claude-{1280,1440,1920}-{light,dark}-{vi,ko,en}`, `queue-review-1440-*`, `queue-login-1440-*`, `queue-done-1440-*`.
- **Chạy thật (03/11/2026)** trên bản sao Gold Digger (video symlink, `.dramacut` copy, settings tạm): 4 video, body E1–E8, hook trả phí E20–E22. Máy 3,5 phút, Claude 8 phút (98 turn trong stream, quy đổi ~$3,2 theo giá API, chạy bằng tài khoản đăng nhập). Plan đạt ngay lần đầu, không cần FIX: 1 body B1 4:13.54 (trong 3:45–4:15), A/A/B/C = GD_V1 (Pay Off E8), GD_V2 (Pay Off E7), GD_V3 (Pay Off E22), GD_V4 (Hook AI), không CLIPPED, không `permission_denials`, 13 file build. Folder phim thật không đổi file nào (so `stat` trước/sau), repo không đổi, thư mục xuất trống. `episodes/*.json` Claude ghi summary/beats vẫn đúng schema và giữ cache.
- Tự kiểm: `npm run dev` → Tạo output → … → "Phân tích & tạo output" → màn Hàng đợi: máy xong thì chấm Claude chạy, dòng "Claude đang xem …", xong có toast "Plan xong" + Mở Studio; file ở `<folder video>/.dramacut/jobs/<jobId>/` (`plan.json`, `hooks.json`, `result.json`, `claude.log.ndjson`, `build/`).

## F08 · đã làm
- **Server**: `builder/index.js` trả thêm `timelines` (đoạn: clip, tập, hook/body, frame nguồn `fa/fb`, giây nguồn, rec IN/OUT, realtime; câu sub đã re-time + cờ CLIPPED) lấy thẳng từ vòng dựng nên khớp byte với SRT/EDL (output builder không đổi, golden giữ nguyên). `services/results/index.js` (plan + result.json + timeline + episodes/Ex.json gọn; `clipPath` chỉ nhận clip có trong plan), `results/peaks.js` (đỉnh mỗi 10ms, cache `.dramacut/peaks/`), `results/frame-grab.js` (1 frame 270px, cache `.dramacut/frames/`), `preview/graph.js` (lệnh ffmpeg: trim theo frame + `setpts=N/(fps*TB)`, `atempo` cho Interpret, `fps=` cho realtime, màn đen `ai_len` cho loại C, `subtitles=` burn SRT của builder), `preview/index.js` (cache theo hash đoạn + sub + size:mtime video → `previews/<name>.<hash>.mp4`, mỗi lần một render, SSE `preview-progress` / `preview-done`, xóa bản cũ của cùng timeline), `preview/ffmpeg-full.js` (tìm ffmpeg có libass: `DRAMACUT_FFMPEG`, `/opt/homebrew/opt/ffmpeg-full/bin/ffmpeg`, rồi `ffmpeg`; thiếu → 503 `PREVIEW_NO_LIBASS` + hint). `routes/results.js`: `GET /api/results/:jobId` (kèm trạng thái preview từng timeline), `GET …/peaks/:clip`, `GET …/frame?clip&f`, `POST …/preview/:name`.
- **Web** (`screens/studio/`): `studio-model.js` (TC như builder, màu tập, đoạn/câu tại t, giây nguồn, điểm cắt, zoom quanh chuột, ô contact sheet, lý do), `timeline-draw.js` + `timeline-view.js` (canvas DPR, chỉ vẽ phần thấy, rAF khi đổi, vẽ dần 600ms, đọc lại token khi đổi theme), `timeline-hover.js`, `player.js` (J lùi bằng tua theo rAF vì Chrome không phát lùi), `deck.js` (player + timeline, tự xin render), `studio-inspector.js`, `studio-keys.js`, `studio-data.js`, `index.js`. `ctx.events` thêm cho màn. Icon thêm SkipBack/SkipForward/ZoomIn/ZoomOut/Columns2/MoveHorizontal.
- ffmpeg-full 9.0.2 đã cài trên máy Trace (keg-only, không thay `ffmpeg` của pipeline). README + SETUP-GUIDE thêm dòng cài.

- **Chỉnh sau góp ý Trace (03/11/2026)**: thanh cuộn chung cả app mảnh, bo, theo theme (`base/_scrollbar.scss`, token `--scroll-thumb`); bảng màu tập mới = 10 màu nhãn kiểu Premiere đủ sắc (không xanh dương/magenta/màu trạng thái, có `--ep-inkN` cho chữ), hook là màu rực nhất: A `--hook-a` xanh điện, B `--hook-b` magenta, C sọc đậm `--hatch-ink`; áp cho timeline, vòng A:B:C + bảng body ở Tạo output, ô A/B/C, thước tập Thư viện, khoảng hook ở Wizard (docs/03 đã sửa). **Kéo tua**: nhấn trên thước là tua ngay, kéo > 4px trên track là tua (bấm không kéo vẫn chọn đoạn), một seek một lúc; so sánh B1 | B2 tua một bên thì bên kia theo.

## F08 · cách kiểm tra
- `npm test` (375): thêm `builder-timeline.test.js` (mọi golden plan: câu sub = SRT builder từng byte, rec IN/OUT = EDL), `preview.test.js` (lệnh ffmpeg, đỉnh sóng âm, results/clipPath, ảnh frame, render thật trong folder có emoji/chữ Hàn/dấu nháy: 540×960, số frame = len×24, cache, SSE), `web/test/studio-model.test.js`.
- `npm run e2e` (431): `studio.spec.js` (click đoạn → player tua đúng, ↑/↓, đổi timeline, đang render, thiếu libass, so sánh, không id, job lạ) + ảnh `studio-{1280,1440,1920}-{light,dark}-{vi,ko,en}`, `studio-{seg,compare,render}-{1280,1440}-{light,dark}-vi`. Dữ liệu: plan Gold Digger Batch03 thật, sheet/sóng âm/preview cắt từ lần chạy thật (`fixtures/gd/studio/`, 684 KB).
- **Chạy thật (03/11/2026)**: job JEM_b02 thật (8 timeline, EP9 50 fps realtime, folder `Jared's` có emoji): preview 4:03 dựng 14s, 5847 frame đúng, sub in đúng ở 6 câu. Gold Digger Batch03 trên bản sao symlink (folder phim gốc không bị ghi): 4 timeline khớp đúng từng frame với `fixtures/expected/gd_batch03/*.xml`; Whisper nghe lại audio preview GD_V7, 6 câu rải đều lệch 0,02–0,22s so với sub.
- Tự kiểm: `npm run dev` → Hàng đợi → job xong → Mở Studio.

## F09 · đã làm
- **Server**: builder trả thêm `timelines[*].pieces` (đoạn chưa gộp của plan, `path` trỏ vào plan, rec IN/OUT; file xuất không đổi byte, golden giữ nguyên). `results/index.js` trả thêm `rev` (hash plan), `errors` (validatePlan theo `job.request` + CLIPPED thành luật nhắc `cut-dialogue`), `edit` (bodies, outputs, sub, khoảng tập, `hasOriginal`), số đo cả các tập job đã xem (cues, scenes, beats). `results/plan-edit.js`: `PUT /api/results/:jobId/plan` (kèm `rev`, sai → 409 `PLAN_CHANGED`; job đang chạy → 409 `JOB_STATE`; sai cấu trúc → 400; tự thêm `clips[...]` cho tập mới chèn từ `episodes/Ex.json` + series; lần đầu chép `plan.claude.json`; lưu lần lượt theo job), `POST …/plan/restore`. `services/qa.js` + `GET …/qa/:name`. `services/export.js` (+ `export-hooks.js`, `export-bible.js`): `POST …/export/check`, `POST …/export` (`{outRoot?, hooksOnly?, newFolder?}`; lỗi chặn → 422 `EXPORT_BLOCKED`; folder có rồi → 409 `EXPORT_EXISTS` + `suggestion`), `POST …/export/reveal` (chỉ thư mục job đã xuất, ghi ở `jobs/<id>/exports.json`). Preview: bản cũ của cùng timeline còn chờ trong hàng thì bỏ.
- **Web** (`screens/studio/`): `edit-model.js` (hàm thuần: bám shot, chặn câu, cắt, xóa, chèn, đổi hook/body, sub), `state/undo-redo.js`, `edit-session.js` (gom PUT 300ms, rev, mất kết nối thì thử lại, xung đột thì báo), `edit-errors.js`, `timeline-edit.js` (kéo mép, vạch hút, nhãn TC, đường nối giữa các piece, badge lỗi/QA, gợi ý phím), `studio-edit.js` (điều khiển), `studio-toolbar.js`, `inspector-edit.js`, `qa-section.js`, `insert-model.js`, `add-segment-dialog.js`, `hook-picker.js`, `export-dialog.js`. `timeline-view.js` thêm `update()` (giữ zoom/playhead) và lớp chỉnh; `deck.js` thêm `update()`, bỏ sự kiện preview của bản cũ. Icon thêm Undo2, Redo2, Scissors, Replace, FolderOutput. Style `screens/_studio-edit.scss`; thanh trên tự gọn ở 1280 khi mở Inspector (container query).
- So sánh B1 | B2 chỉ xem (không sửa).
- **Sửa sau review độc lập (04/11/2026)**: phiên lưu giữ bản server nhận gần nhất; server từ chối thì quay về bản đó (không gửi lại bản hỏng, không mất bước); trong lúc chờ lưu không nhận thao tác theo vị trí đoạn (tắt kéo mép, B/Delete bị bỏ qua) vì timeline chưa theo bản đang sửa; `flush()` chờ lưu xong thật, Xuất / Về bản Claude chỉ chạy khi đã lưu. Xuất: giữ chỗ thư mục bằng `mkdir` không recursive (hai lần xuất cùng lúc không ghi chung), xuất lần lượt theo job, story bible chỉ coi "chưa có file" là trống và ghi trong hàng đợi của folder phim, bỏ qua `#` trong khối code. Schema plan: tên body chỉ chữ/số/_/-, tên creative không được toàn dấu chấm; `writeBuild` từ chối đường dẫn ra ngoài thư mục. Claude chạy lại thì bỏ `plan.claude.json`. Về bản Claude cần `rev`. Tiến độ preview có `key`. Chèn giữa hai đoạn cùng tập: OUT không vượt IN của đoạn sau.

## F09 · cách kiểm tra
- `npm test` (417): thêm `web/test/edit-session.test.js` (từ chối khi đang có thao tác sau, gom rồi bị từ chối, flush chờ, ngoại tuyến), `plan-edit.test.js` (rev, giữ bản Claude, thêm clip tập mới có fps riêng/realtime, lưu song song, về bản Claude, bỏ render cũ), `export.test.js` (SRT + XML giống từng byte bản dựng trên cùng plan, folder có rồi → `_2`, đổi gốc, chặn khi lỗi, bộ đếm chỉ tăng, story bible chỉ chèn, chỉ xuất hook, mở Finder, QA đen/trắng/ngắn/đứng hình), `builder-timeline` (pieces), `web/test/edit-model.test.js` (bám shot, chặn câu, **undo/redo đúng qua 20 thao tác**), `web/test/insert-model.test.js`.
- `npm run e2e` (454): `studio-edit.spec.js` chạy service server thật trên thư mục tạm (điểm đổi shot đo thật của Gold Digger E8–E11 ở `fixtures/gd/studio/scenes.json`): kéo mép bám đúng scene − 0.1s, B/⌘K/Delete, undo/redo, đổi hook, thêm đoạn, về bản Claude, xuất + `_2` + khóa khi lỗi. Ảnh `studio-edit-*` và `studio-export-*` (1280/1440/1920 × sáng/tối × vi/ko/en), `studio-hook-1440-*`, `studio-add-1440-*`.
- **Chạy thật (03/11/2026)**: job JEM_b02 trên bản sao (video symlink, `.dramacut` chép, đường dẫn đổi sang bản sao, folder phim thật không bị ghi): kéo mép B1 3:36.63 → 3:24.88 (3 creative dùng B1 đổi theo), ⌘Z trả lại; B cắt tại 26.167s + Delete, câu bị cắt hiện đỏ; đổi hook V1 sang E8; thêm đoạn E3; Về bản Claude ra đúng plan gốc. Xuất 19 file: so với `jobs/2026-11-03_JEM_b02/build/` của F07 giống từng byte (XML bỏ `<uuid>`).
- **Premiere (Trace kiểm 04/11/2026)**: import batch xuất từ Studio vào Premiere OK.
- Tự kiểm: `npm run dev` → Hàng đợi → job xong → Mở Studio → chọn đoạn, kéo mép, B, Delete, ⌘Z → Xuất.

## F09 · Preview tức thì khi sửa (Trace yêu cầu 04/11/2026)
- Studio không còn dựng preview 540p bằng ffmpeg để xem. `screens/studio/live-video.js` là "video ảo": hai thẻ `<video>` phát thẳng video gốc qua `/api/media` theo các đoạn của timeline (thẻ chờ tua sẵn đầu đoạn kế, tới điểm cắt thì đổi thẻ, sớm nửa frame), Interpret 23.976 phát `playbackRate` 1.001×, realtime 1×, hook AI loại C là màn đen "AI hook Ns" chạy theo đồng hồ, sub vẽ chồng theo câu đã re-time của builder (chữ trắng viền đen, cỡ/lề như sub burn cũ). `currentTime` của nó là giây timeline nên `player.js` dùng như `<video>`.
- Sửa plan: `deck.update()` nạp danh sách đoạn mới ngay, giữ vị trí; đoạn đang phát không đổi (cắt/sửa ở đoạn khác, hoặc B cắt ngay đoạn đang phát vì builder gộp lại) thì không tua lại, phát liền. Trình duyệt chặn phát (chưa có thao tác) thì báo dừng.
- `results/index.js` trả `plan.clips[*].path`; `GET/PUT /api/results/:jobId` thôi tính trạng thái preview từng timeline (mỗi lần lưu nhanh hơn). Route render preview ffmpeg (`POST …/preview/:name`) giữ cho bản kiểm cuối, web không gọi nữa; ffmpeg-full (libass) không còn cần để xem Studio.
- Bỏ ở web: lớp "Đang dựng preview", lỗi thiếu libass, `setSource/setOverlay` của player, `requestPreview/onPreview`.

## F09 · Preview tức thì · cách kiểm tra
- `npm test` (420): thêm `web/test/live-video.test.js`.
- `npm run e2e` (451): `studio.spec.js` (player phát thẳng file gốc, sub đúng câu, màn hook AI), `studio-edit.spec.js` (đang phát bấm B: vẫn phát tiếp, thời gian vẫn chạy, không có màn chờ).
- **Chạy thật (04/11/2026)** trên bản sao JEM_b02 (các tập dùng trong plan chép thật vào bản sao vì `/api/media` chặn symlink ra ngoài thư viện): qua điểm cắt EP1 58.6 → 92.13 đổi thẻ đúng lúc, phát liền; đang phát bấm B: tốc độ giữ ~1× suốt lúc lưu, "Đã lưu" sau ~0.4s, không khựng.

## F10 · đã làm
- **Server** `services/hooks/`: `index.js` (`GET /api/hooks` đọc `hooks.json` mọi job done/review, mặc định `status: idea`, `used: false`; sửa `status`/`tag`/`used`/`scene` bằng `PUT /api/hooks/:jobId/:hookId`, giữ nguyên mọi trường Claude ghi, ghi nối tiếp theo job, job đang chạy → 409; `hooks.json` hỏng của một job không làm mất cả bảng), `refs.js` (PNG full-res bằng ffmpeg, seek lùi nửa frame như frame-grab, vào `jobs/<id>/refs/` rồi chép sang `<batch>/_Refs/` nếu batch đã xuất; tên `<Ten>_E8_110.5.png` ASCII; ảnh xem trước 270px dùng lại frame-grab), `docs.js` (`<V>/<V>_Hook.md` cho mỗi C, `_Docs/<SHOW>_Hook_Ideas.md` gộp cả A/B; prompt/negative trong khối code giữ nguyên văn), `scene.js` (đoán loại cảnh A/B từ `why`: hôn/cảnh nóng, đánh nhau/VFX, cứu, vả mặt/trả thù, ghen/bắt quả tang; lấy hành động đứng đầu câu). Schema `schemas/hooks.schema.json`, `routes/hooks.js`.
- **Xuất ở Studio** (`export.js`): batch đầy đủ tự kèm tài liệu hook + ảnh ref đang chọn (ảnh của lần chọn cũ không giao). Chỉ xuất hook thì không. `export-hooks.js` tách `asciiSlug` dùng chung.
- **Web** `screens/hook-lab/`: `hook-model.js` (hàm thuần: lọc không dấu, số đếm theo bộ lọc, cột, ⌥←/→, ảnh thẻ, khoảng ±3s), `hook-data.js` (sửa lạc quan, lỗi thì trả lại), `board.js` (Kanban; kéo bằng pointer: thẻ cầm thành lớp kính theo con trỏ, cột đích sáng, thả xong spring về chỗ mới; phím ↑↓←→, ⌥←/→, Enter), `hook-card.js` (dải màu loại ở mép trái như nhãn clip, độ nóng 3 vạch, ảnh ref thu nhỏ, loại cảnh + độ dài đoạn A/B, "Đã dùng"), `hook-inspector.js` (trạng thái, mức độ C / loại cảnh A/B có nhãn "đoán từ lý do chọn", đã dùng, ý tưởng, start frame, nhịp cột giây thẳng hàng, overlay, prompt + negative có nút Sao chép, lưới ảnh ref có dấu đã xuất, nối với; A/B: player đoạn nguồn, vì sao chọn, **Mở creative trong Studio**), `source-player.js` (phát thẳng tập gốc chỉ trong [t, end]), `ref-picker.js` (hộp chọn lại frame: ảnh 9:16, thanh ±3s bước 1 frame, Shift 10 frame, Về frame Claude chọn, Xuất PNG). Bộ lọc toolbar nhận nhãn có sẵn (tên phim). Studio có `focusStudio(jobId, name)`. Icon thêm Image, ImageDown, Film.
- Fixture `fixtures/hooks/jem_b02.json` (hooks.json thật của lần chạy Claude 03/11/2026) + `gd_b03.json` (Gold Digger Batch03: hook A E8 cứu ở hồ bơi theo plan thật, brief C dựng từ story bible).

## F10 · cách kiểm tra
- `npm test` (446: thêm `server/test/hooks.test.js` (đoán loại cảnh trên why thật, tên ảnh ref, prompt nguyên văn trong md, lưu trạng thái mở lại vẫn còn + giữ trường Claude, sửa song song, 400/404/409, chọn lại ±3s + `t0`, chép vào `_Refs/`, tài liệu khi chưa/đã xuất, **PNG đúng frame bằng ffmpeg thật** (clip có độ sáng = số frame), Xuất ở Studio kèm hook), `web/test/hook-lab.test.js`), `npm run lint`.
- `npm run e2e` (493): `hook-lab.spec.js` (3 cột, copy prompt đọc lại clipboard đúng từng ký tự, kéo thẻ sang cột → PUT + reload vẫn còn, ⌥→ / ↓ / Inspector đổi trạng thái + đã dùng, lọc Loại/Mức độ có số đếm + Xóa lọc, chọn lại frame ±3s → POST đúng giây, A/B player + đổi loại cảnh + mở Studio, khóa ghi tài liệu khi chưa xuất, màn trống). Ảnh `hooks-{1280,1440,1920}-{light,dark}-{vi,ko,en}`, `hooks-ab-1440-*`, `hooks-pick-1440-*`, `hooks-drag-1440-{light,dark}-vi` ở `web/test-results/shots/`.
- **Chạy thật (04/11/2026)** trên bản sao job JEM_b02 (video symlink, `.dramacut` chép, thư mục xuất tạm, settings tạm): danh sách 6 hook, loại cảnh đoán đúng cả 4 A/B; lưu trạng thái vào hooks.json của bản sao; xuất 6 ảnh ref của C1 mất 4,7s, PNG 1080×1920 đúng nhân vật; chọn lại E2 64 → 65.5 lưu `t0: 64`, chọn 70 bị chặn; ghi `JEM_V3_E1-3_Hook.md`, `JEM_V6_E1-7_Hook.md`, `_Docs/JEM_Hook_Ideas.md`. Folder phim thật và `~/Downloads/claude_output/JEM_Batch02` không đổi.
- Tự kiểm: `npm run dev` → Hook Lab (⌘5) → kéo thẻ, bấm Sao chép ở Prompt, bấm ảnh ref → kéo thanh → Xuất PNG.

## F11 · đã làm
- **Quyết định (Trace chốt 05/11/2026)**: ID video export là **một bộ đếm chung** `settings.nextExportId` (không theo phim); "đã làm" trong chỉ tiêu = creative **đã giao** (đã Xuất / batch cũ), không tính chỉ xuất hook; quét ngược có ô "Có overlay Time" bật sẵn.
- **Server**:
  - `services/reports/`: `index.js` gom dòng creative (Report.csv dựng lại từ plan.json của job done/review bằng chính builder, `readFile` rỗng vì không cần sub; batch cũ `EDL_Cuts/*` + `<outputRoot>/<MÃ>_*` có `_Docs/*_Report.csv`, bỏ thư mục đã thuộc job, bỏ `_archive_old_names`; cache theo rev plan), `csv-read.js`, `stats.js` (tuần ISO, chỉ tiêu ghép seriesId **hoặc** tên như `findQuota`, theo phim / theo tuần).
  - `export-rename.js` (xem trước: sort tự nhiên bỏ `_`, ffprobe làm tròn giây, `<w>x<h>` từ ffprobe, ID từ `startId`/`nextExportId`; đổi: tính lại + `token`, link rồi xóa tên cũ (ổ không có hard link: kiểm rồi rename), bộ đếm chỉ tăng; hoàn tác không ghi đè, bộ đếm lùi khi là lần mới nhất), `rename-history.js` (`export-renames.json` + story bible "File export đã đặt tên"). `export-bible.js` tách `insertUnder` dùng chung.
  - `match-outputs.js` + `match/`: port `match_outputs.py` (`frames.js` ffmpeg 4fps crop 10–70% 18×32, cache `.dramacut/match/`; `correlate.js` ngưỡng 0.8, gộp nhiễu như Python, **tách đoạn khi giây nguồn lùi > 4s / tới > 15s**, so 2 tầng 6×8 → 64 ứng viên; `scenario.js` vai trò + chuỗi như builder; `worker.js` worker_threads). Lần quét chạy nền lần lượt, SSE `match-progress`/`match-done`, hủy được, sửa tay vai trò / chữ scenario (giữ `auto`).
  - `routes/reports.js`: `/api/reports`, `/api/exports/*` (bảng API ở docs/01). `settings.nextExportId` (null | số).
- **Web** `screens/reports/`: `index.js` (4 tab, tab nhớ trên URL `#/reports/<tab>` bằng `replaceState`), `creative-tab.js` + `creative-model.js` + `creative-inspector.js` (bảng + lọc Phim/Tuần/Loại/Trạng thái có số đếm, Copy cột Scenario, Xuất CSV đúng dòng đang xem, cột phụ ẩn khi vùng làm việc < 760px), `rename-tab.js` + `rename-model.js`, `match-tab.js` + `match-strip.js` + `match-inspector.js` + `match-model.js` (dải scenario theo màu tập, payoff viền magenta, hook AI sọc), `stats-tab.js` (thanh chồng A/B/C theo phim, cột 12 tuần, tiến độ chỉ tiêu; màu A/B/C kiểm bằng validator dataviz, C là sọc nên kèm chú giải + tooltip + số). `state/reports.js` dùng chung.
- **Nợ F11 đã trả**: sidebar chỉ tiêu hiện số thật (✓ khi đủ, bấm mở Thống kê); Thư viện + Inspector + bước 1 Tạo output hiện `đã làm/chỉ tiêu`; cột **Batch** ở Thư viện (batch đã giao gần nhất + số batch); dòng "chỉ xuất hook" có nhãn riêng ở bảng Creative và không tính chỉ tiêu (builder giữ nguyên để golden khớp Python).
- **Thêm theo Trace (05/11/2026)**: hoàn tác đổi tên (toast + lịch sử), sửa tay kết quả quét ngược.
- **Sửa sau review độc lập (05/11/2026)**: đổi tên + hoàn tác chạy lần lượt (hai cửa sổ không cấp trùng ID); web chỉ gửi ID bắt đầu khi user tự gõ, ID nhỏ hơn bộ đếm → 400 `START_ID_USED`; lịch sử ghi trước bộ đếm, story bible lỗi chỉ là cảnh báo (file đã đổi luôn hoàn tác được); hoàn tác thiếu file thì giữ phần còn lại để bấm lại; "Không gắn phim" giữ null; so trùng tên không phân biệt hoa thường. Quét ngược: worker chết / hủy giữa lúc so không treo hàng đợi (terminate + reject), bản ghi còn running sau khi server tắt → `INTERRUPTED`, sửa tay xếp hàng theo bản ghi, chỉ giữ 50 lần quét, bộ khung gửi worker bằng transfer. Báo cáo: mục exports.json / series thiếu trường không làm hỏng cả bảng, store web tải thêm một lần nếu có yêu cầu trong lúc tải, trình nghe SSE tự hủy khi rời màn, Thư viện chỉ vẽ lại khi số đã làm / batch đổi (trước đây đóng menu đang mở).

## F11 · cách kiểm tra
- `npm test` (486): `server/test/reports.test.js` (Report.csv builder đọc lại đúng từng ô, batch cũ LF + EDL length, tuần ISO, chỉ tiêu, gom job + batch cũ không trùng, file hỏng), `export-rename.test.js` (**Output_6 vs Output1**, bảng 90035–90040 như story bible, không ghi đè kể cả tên đích có sẵn / xuất hiện giữa chừng, folder đổi → 409, hoàn tác + bộ đếm), `match.test.js` (6 kịch bản theo bảng story bible, so khung, ffmpeg thật trên video tổng hợp: hook AI + payoff + body + end card, SSE, sửa tay), `web/test/reports.test.js`.
- **Nghiệm thu quét ngược thật**: `DRAMACUT_REAL=1 npx vitest run test/match-gd.real.test.js` (trong `server/`) quét 6 video `Output_v2/video90035…90040` với 35 tập GD: **ra đúng cả 6 scenario + tập body** như `fixtures/gd/match-expected.json` (chép từ story bible). Lần đầu ~8 phút (đọc khung 35 tập), có cache ~2,8 phút (giải mã 6 video export là phần chậm). So 2 tầng giống so hết từng khung (0 khung khác trên 90036, nhanh ~9×). Kết quả thật lưu ở `fixtures/gd/match-real.json` cho e2e.
- **Nghiệm thu đổi tên thật**: bản clone APFS (`cp -c`) 6 video `product/Output1…Output_6`, ffprobe thật, settings tạm: ra đúng `video90035_…_212s…` → `video90040_…_412s…` như story bible, hoàn tác trả đủ 6 tên gốc. Folder phim thật không đổi.
- `npm run e2e` (535): `reports.spec.js` (bảng 14 creative thật GD + JEM, lọc có số đếm, Inspector, chỉ tiêu sidebar 8/4 ✓ 6/6, copy cột Scenario đọc lại clipboard, CSV tải về đúng dòng + BOM, đặt tên → đổi → hoàn tác, quét ngược 6 video thật + sửa vai trò + quét mới, thống kê, màn trống). Ảnh `reports-{1280,1440,1920}-{light,dark}-{vi,ko,en}`, `reports-{rename,match,stats}-1440-*` ở `web/test-results/shots/`.
- Tự kiểm: `npm run dev` → Báo cáo (⌘6) → Creative (lọc, Copy cột Scenario, Xuất CSV) · Đặt tên export (Chọn folder → xem bảng → Đổi tên → Hoàn tác) · Quét ngược (Chọn folder video export → Chọn phim → Quét) · Thống kê.

## F12 · đã làm
- **Quyết định (Trace chốt 05/11/2026)**: ⌘K là bảng lệnh ở mọi màn (Studio cắt chỉ bằng `B`); được sửa skill `drama-ua-cut` để ghi `scene`; bỏ xuất MOV (ngoài phạm vi docs/00, thay bằng **Bản kiểm** 540p).
- **Bảng lệnh ⌘K** `components/ui/command-palette.js` (mẫu shadcn CommandDialog, kính nổi, nhóm có tiêu đề, phần khớp tô xanh, phím tắt bên phải, Gần đây, combobox ARIA) + `lib/commands.js` (sổ lệnh, xếp hạng dùng `lib/fuzzy.js`, gõ đúng mã phim xếp đầu) + `components/shell/app-commands.js` (Thêm series, chuyển màn, theme/ngôn ngữ/hiển thị/mật độ, **Tạo output · phim**, **Mở batch**, **Copy scenario / Mở creative trong Studio**) + `screens/studio/studio-commands.js` (Render bản kiểm, Copy scenario, Xuất của timeline đang mở). Ô tìm trên thanh trên mở palette.
- **Phím tắt** `lib/shortcuts.js` thành sổ đăng ký (`defineShortcut`, `shift+`, `anywhere`, `when`); bảng `?` (`components/ui/shortcut-sheet.js`) đọc cùng sổ, nhóm của màn đang mở đứng đầu.
- **Toast** một kiểu: tối đa 3, cùng câu gộp ×2, lỗi có nút thì không tự đóng, lỗi có đường gỡ kèm nút (JOB_RUNNING → Hàng đợi…). Lỗi tải dữ liệu ở 6 màn có nút **Thử lại** (`loadError`). Thông báo macOS bật/tắt trong Cài đặt › Giao diện (`settings.notifyDone`).
- **Liquid Glass** `lib/liquid.js`: dải sáng theo con trỏ trên mọi lớp kính (khung, palette, modal, toast), viền sáng mép trên, khúc xạ SVG `#dc-refract` cho logo + ánh trên nút chính (không có `filter:url()` thì kính thường), thẻ hook phồng lò xo, nền poster mờ theo phim ở Wizard/Hàng đợi/Studio, **cửa sổ không được chọn thì dừng mesh + dải sáng** (`data-idle`). Popover trong hộp thoại dùng nền đặc (≤2 lớp kính).
- **A11y**: `@axe-core/playwright` trên 7 màn × sáng/tối × Kính/Trong/Đặc + palette + bảng phím tắt: 0 lỗi serious/critical. Sửa: số phím tắt sidebar, chữ trạng thái xanh (`--ok-text`), nhãn tập teal/olive tối 3–5% (`#28837F`, `#767B38`) cho chữ trắng 4.5:1, thanh tiến độ Hàng đợi có nhãn, cột biểu đồ có viền focus, link **Bỏ qua tới nội dung**, tooltip tự lật khi sát mép (`lib/tooltip-edge.js`), Hook Lab ⌥↑/⌥↓ đổi thứ tự.
- **Server**: `host-guard.js` (Host/Origin chỉ máy này → 403 `BAD_HOST`/`BAD_ORIGIN`), phục vụ `dist/web` khi đã build (một cổng 4317), `heavy-lock.js` (khe việc nặng chung: bước máy của hàng đợi, Bản kiểm, quét ngược lần lượt), validator đọc `series.json` (tập nhánh vào body/hook A → `branch-episode`, thứ tự theo map), nhắc `hook-duplicate`, QA so hai frame liền kề ở IN/OUT (`freeze-in`/`freeze-out`) + hủy lần QA cũ (`QA_SUPERSEDED`) + cache có trần, SSE `plan-saved`, `settings.claudeMaxTurns` (30–300, mặc định 120), Hàng đợi `POST /api/jobs/:id/hide`.
- **Báo cáo**: batch làm tay chỉ có `CutPlan.md` vẫn lên bảng (`reports/cutplan-read.js`, ra đúng cột như Report.csv của build_cuts.py), bỏ trùng batch theo nội dung Report, chỉ tiêu gắn id cũ tự gắn lại theo tên (`relinkQuotas`), quét ngược tách A/B theo khoảng trả phí của job gần nhất.
- **Hook Lab**: skill ghi `scene` cho A/B (job cũ vẫn đoán từ `why`), chọn lại frame theo fps gốc của tập (ref kèm `fps`, `dur`), kéo / ⌥↑↓ đổi thứ tự trong cột (`order` trong hooks.json).
- **Studio**: nút **Bản kiểm** (540p có sub, tiến độ SSE, thiếu libass có lệnh cài), báo rõ khi trình duyệt không phát được file gốc (HEVC) ở Studio + Hook Lab, thẻ rê chuột đổi sang frame thật sau 250ms, `B` rồi `Delete` liền tay được xếp hàng thay vì bỏ qua, tab khác lưu plan thì tab này tự tải lại khi không có sửa dở.
- **Wizard** bước 2–4 có Inspector (tóm tắt nháp; rê dải thumbnail bước 2 → xem tập).
- **Đóng gói**: `DramaCut.command` (kiểm tra máy → lần đầu `npm install` + build → bật server → mở trình duyệt; đã chạy thì chỉ mở trình duyệt), `scripts/doctor.js` (`npm run doctor`, chỉ đọc, ✓/✗ kèm lệnh sửa, dùng lại env-check), `npm start`, README viết lại cho người mới (cài, đăng nhập, mở app, luồng đầu tiên, phím tắt, bảng sự cố). `CaiDat.command` cuối bài chỉ sang `DramaCut.command`.
- **Sửa sau review độc lập (05/11/2026)**: gắn lại chỉ tiêu chỉ chạy khi settings server đã về (trước đó có thể ghi đè chỉ tiêu mới bằng bản cache); kéo thẻ khi đang lọc đánh số lại cả cột đầy đủ (`fullIndex`, thẻ ẩn không trùng số); **QA đứng hình hiệu chỉnh trên video Gold Digger thật**: ngưỡng cũ 1.2 báo nhầm 17/48 điểm thoại tĩnh, nay cần 3 frame liền giống hệt (hai cặp < 0.1), 0/48 báo nhầm; Bản kiểm chỉ đánh dấu "đang dựng" khi đã vào khe nặng (bản sửa mới vẫn bỏ được bản đang chờ); thời gian chờ khe không tính vào ETA; tab tự lưu không tự tải lại vì SSE của chính nó (`isOwnRev`); hàng chờ thao tác Studio xóa khi mở lại job; `DramaCut.command` chặn Node < 22 và cài lại thư viện khi `package-lock.json` mới hơn; doctor không tạo thư mục; CutPlan chỉ-hook (không có dòng creative) không bị báo hỏng.

## F12 · cách kiểm tra
- **Nghiệm thu thật trọn luồng (05/11/2026, sandbox: bản clone APFS của 35 tập Gold Digger + SRT, settings riêng; không đụng dữ liệu thật)**: quét phim → job 4 video (body E1–E8, hook trả phí E20–E22) → phân tích 13 tập → Claude lên plan **đạt lần đầu** (53 lượt, validator 0 lỗi chặn; body E1→E3 4:03, A·E8, A·E7, B·E22, C·AI) → Studio + **Bản kiểm** render thật → **Xuất** `GD_Batch01` (All.xml, 4 creative + B1, CutPlan, Report, Hook_Ideas) → Báo cáo 4 dòng, chỉ tiêu **4/4 ✓** → **Đặt tên export** 6 video clone ra đúng `video90035…90040` cùng số giây như bản đã giao → job **chỉ xuất hook** đạt (xem trên). Ảnh: thư mục demo/shots trong scratchpad phiên làm việc (1-library … 8-rename). 0 lỗi console.
- `npm test` (537 unit; đợt 2 thêm `faces`, `smooth-pct`, làn Claude trong `queue`, `--settings` trong `claude-runner`): `commands`, `shortcuts`, `toast`, `tooltip-edge`, `library` (relinkQuotas), `hook-lab` (reorder), `host-guard`, `heavy-lock`, `preview` (chờ khe nặng), `plan-validate` (nhánh / map / hook trùng), `export` (QA freeze, hủy QA cũ, frameDiff thật bằng sharp), `reports` (CutPlan ↔ Report.csv trên 3 batch fixture, bỏ trùng), `match` (A/B), `hooks` (order, fps), `plan-edit` (plan-saved), `queue` (hide), `notify`, `settings`, `doctor`.
- `npm run e2e` (678 test, 1.6 phút): `palette.spec.js`, `a11y.spec.js` (43, gồm bảng phím tắt ở màn thấp), `perf.spec.js` (timeline Studio **60 fps** khi chạy riêng, ~49 fps khi cả bộ chạy song song 7 worker; khung chậm nhất 33ms; ghi `web/test-results/perf.json`), `screenshots.spec.js` (330: 9 màn × sáng/tối × vi/ko/en, 1440 đủ Kính/Trong/Đặc), F12 trong `studio.spec.js`, `studio-edit.spec.js`, `hook-lab.spec.js`, `shell.spec.js`. `settings-missing-*` hết chập chờn (bảng công cụ không dựng lại khi kết quả kiểm tra không đổi; chạy lặp 48/48).
- `npm run golden:update` → `git status fixtures/` sạch (builder không đổi).
- Đóng gói: `npm run doctor` trên máy Trace: đủ 9/9. `npm run build` rồi `node server/src/index.js` → http://127.0.0.1:4317 mở app một cổng, `curl -H 'Host: evil.com' …/api/health` → 403.
- Tự kiểm: double-click `DramaCut.command` → app mở; ⌘K gõ "tao output gold", "toi", "copy scenario"; `?`; Studio → Bản kiểm; Hook Lab kéo thẻ lên/xuống trong cột; Hàng đợi → Ẩn khỏi danh sách.

## F13 · đã làm (Trace yêu cầu 06/11/2026, spec `docs/features/F13-ui-refresh.md`)
- **Brand**: token `--accent` #0297DE, màu phụ `--accent-2` #D83995 (chỉ tô điểm), nền sáng #FFFFFF. Chữ trắng trên #0297DE chỉ ~3.2:1 nên nền có chữ trắng dùng `--accent-fill` #0279B5, chữ/link nhỏ dùng `--accent-text`; ô loại A dùng `--hook-a-fill`. Hook A = xanh brand, B = hồng brand. Favicon `web/public/favicon.svg` (+ PNG 32, apple-touch) và logo sidebar dùng chung một file.
- **Icon**: nét 2px kiểu shadcn (Lucide). `components/shell/nav-icons.js` là nguồn chung cho sidebar + ⌘K + nút dẫn tới màn; Sparkles để dành cho Claude/AI, Hook Lab là `Zap`. Bộ lọc mỗi cái một icon theo đuôi labelKey (`table-toolbar.js` `FACET_ICONS`): Phim `Film`, Tuần `CalendarRange`, Loại `Shapes`, Trạng thái `CircleDashed`, Mức độ `Flame`. Bỏ 6 icon không còn dùng.
- **Sidebar**: bỏ số `⌘1–7`. Thu gọn = rail viên kính nổi 56px (`sidebar-rail.js`): giọt `--surface` dưới mục đang chọn, rê chuột / focus bàn phím thì giọt trượt tới và nhãn chảy ra thành viên ngang dính liền (góc lõm), spring Motion; nút mở lại ở cuối rail (`PanelLeftOpen`) + phím `[`. Chỉ tiêu (`sidebar-quota.js`): tổng `done/target · %` (phim làm dư không bù phim thiếu), mỗi phim thanh 4px, đủ thì ✓ + vạch xanh→hồng; rail có vòng %. **Pet** (`pet-sprites.js`, `pet-model.js`, `pet-lane.js`): 12 cung hoàng đạo pixel-art tự vẽ (không dùng tài sản Pokémon theo Trace chốt), chạy trái → phải, dừng giữa đường nói 1 trong 24 slogan (vi/ko/en, không lặp câu vừa nói), hết đường đổi con kế; rê vào thì dừng + nhún. Tắt khi giảm chuyển động / thu gọn / pref `sidebarPet` (Cài đặt › Giao diện, chỉ lưu trình duyệt); cửa sổ idle thì dừng hình.
- **Studio**: bảng phím tắt và dòng gợi ý dưới timeline bỏ khỏi màn; nút Phím tắt (`Keyboard`) + `?` mở modal (nhóm Studio đứng đầu, thêm V/C/S/M/⌥). Panel phải (`studio-panel.js`) thành Tabs: **Thông tin** (như cũ), **Đoạn** (`panel-segment.js`: In/Out TC nguồn, nhích ±1/±10 frame trên lưới frame của clip, cắt, chèn, đổi hook, xóa), **Sub** (`panel-lists.js`: danh sách câu, câu đang phát sáng + tự cuộn, bấm để tua, đánh dấu câu dài), **Đánh dấu** (marker localStorage theo job + timeline, không vào plan/XML). Thanh công cụ trên thước (`timeline-toolbar.js`): Chọn (V) / Dao cắt (C, bấm lên đoạn là cắt tại đó), Bám shot + chặn câu (S, tắt = như giữ ⌥), marker (M, cờ hồng trên thước), ô nhảy timecode (`hh:mm:ss:ff`, `m:ss`, giây). `studio-edit.js` thêm `cutAt`, `nudge`; hàm thuần ở `tools-model.js`.
- **So sánh B1 | B2** (`compare-view.js`, `_studio-compare.scss`): vừa một màn không cuộn (1440×900, 1280×800 có inspector). Danh sách timeline ẩn; hai player hai bên cao theo cửa sổ; cột giữa: Phát/Dừng cả hai, nghe tiếng B1 / Cả hai / B2, Khóa đồng bộ (mở khóa thì tua riêng từng bên), bảng Độ dài / Đoạn / Câu sub / Tập kèm chênh lệch. Hai timeline chồng nhau cùng tỉ lệ, chỉ timeline trên có thước + nút zoom, playhead thẳng một vạch, zoom/cuộn đồng bộ (`timelineView` thêm `trackIds`, `onView`, `syncView`); bỏ track Hook (body không có hook).
- **Thư viện**: dải tổng quan (`library-overview.js`, `overview-model.js`): creative 7 ngày + sparkline + chỉ tiêu %, job đang chạy (bấm mở Hàng đợi, chấm nhấp nháy), cảnh báo tập (bấm = lọc "Cần chú ý"), tập đã phân tích; số đếm tăng dần, chỉ dựng lại khi số đổi. **Tiếp tục làm**: thẻ poster của phim mở gần đây (Tạo output, Studio nếu có job xong). **Bảng | Lưới** (`library-gallery.js`), nhớ qua reload. Poster trong bảng to hơn (32×56).
- **Hook Lab** (`_hook-board.scss`, `board-drag.js`): cột là làn `--surface-2` bo nhẹ, chấm trạng thái + tên viết hoa + số thẻ, thu gọn cột thành dải 44px; thẻ phẳng `--surface` bo 8px, hover nhấc 1px; chip loại cảnh; độ nóng tô hồng brand. Kéo: thẻ thành kính nghiêng 2°, khe thả gạch xanh đúng cỡ thẻ ở đúng vị trí, các thẻ khác dạt ra (FLIP + spring), thả ngoài cột bật về chỗ cũ. Thẻ vào so le 40ms.

## F13 · cách kiểm tra
- `npm test` (559 unit test: thêm `sidebar.test.js` (pet, slogan, đường đi, tổng chỉ tiêu), `studio-tools.test.js` (nhập TC, marker, nhích mép, bảng so sánh, khe thả), `library-overview.test.js`), `npm run lint`.
- `npm run e2e` (686, 1.4 phút): `shell.spec.js` (không còn kbd, pet + ẩn khi giảm chuyển động, rail: viên nhãn tràn ra ngoài rail, nút mở lại), `studio-tools.spec.js` (tabs, modal phím tắt từ nút và `?`, nhích In +1 frame lưu đúng + ⌘Z, dao cắt, nhảy TC, marker còn sau reload), `studio.spec.js` (so sánh không cuộn, chung thước, tua đồng bộ, mở khóa), `library.spec.js` (tổng quan, Tiếp tục làm, bấm Cảnh báo để lọc, Lưới nhớ qua reload), `hook-lab.spec.js` (khe thả đúng cỡ, thả ngoài cột, thu gọn cột). Ma trận ảnh + axe a11y (màu mới 0 lỗi serious/critical) chạy lại toàn bộ.
- `npm run golden:update` rồi `git status fixtures/` sạch (không đụng server/builder).
- Tự kiểm: `npm run dev` → Thư viện (tổng quan, Bảng/Lưới), `[` thu gọn sidebar rồi rê các mục, Studio JEM Batch02: chọn đoạn → tab Đoạn nhích ±frame, `C` rồi bấm lên đoạn để cắt, `M` thêm marker, So sánh B1 | B2; Hook Lab kéo thẻ giữa các cột.

## F13 đợt 2 · đã làm (Trace góp ý 06/11/2026)
- **Sidebar**: rail thu gọn nằm giữa theo chiều dọc (không đặt overflow để viên nhãn vẫn tràn ra ngoài).
- **Thư viện = dashboard** (mẫu dashboard-01 shadcn): `dashboard-kpis.js` (4 thẻ: creative 7 ngày + sparkline + xu hướng so tuần trước, job đang chạy, cảnh báo bấm để lọc, tập đã phân tích có thanh), `dashboard-quota.js` (tổng + thanh từng phim, thiếu nhiều nhất lên đầu, thanh chạy từ 0, bấm chọn phim ở bảng), `dashboard-activity.js` + `activity-model.js` (job xong/lỗi/đang chạy, batch đã giao, phim mới quét; thời gian tương đối `formatAgo`; bấm mở đúng màn), `continue-cards.js` (thẻ ngang poster 72×128 + chữ trên nền đặc, nút xuống dòng khi hẹp, không còn cắt chữ "Studio"), tiêu đề "Tất cả phim" trước bảng. Khối vào so le (`stagger` trong `lib/motion.js`), số đếm tăng (`countUp`). Style `_library-dashboard.scss` (thay `_library-overview.scss`).
- **Lỗi bắt được khi làm**: icon chưa đăng ký ném lỗi trong lúc vẽ, lỗi bị `reports.load` nuốt nên Thư viện không nhận số Báo cáo. Thêm `web/test/icons.test.js` quét mọi tên icon trong mã nguồn.
- **Hook Lab**: gợi ý phím (`⌥←→ chuyển cột · ↑↓←→ chọn thẻ · Enter mở` + nút mở bảng phím) nằm cùng hàng sau "Mức độ", tách bằng vạch dọc; khung hẹp chỉ còn nút. Thẻ vào cột Xong (kéo, ⌥→, Inspector) và đã lưu: `celebrate.js` cho 4 pet 12 cung chạy đáy vùng làm việc, con đầu dừng nói 1 trong 8 câu chúc mừng, pixel confetti xanh/hồng, toast "Xong hook …". Đang chạy thì không chạy chồng; giảm chuyển động / tắt pet chỉ còn toast.
- **Tạo output › chọn phim**: hai cột. `picker-list.js` (listbox ↑↓ Enter, bấm đúp; poster, cảnh báo, mã · loại · số tập · thời lượng, chỉ tiêu có thanh, batch kế tiếp, mở lần cuối), lọc nhanh có số đếm (Còn thiếu chỉ tiêu · Có cảnh báo · Mở gần đây). `picker-preview.js`: poster mờ làm nền, thước tập, gợi ý batch (số video = chỉ tiêu còn thiếu, A:B:C, khoảng body, B1/B2 + độ dài), Cần chú ý, nút **Bắt đầu BatchNN** và **Dùng lại cài đặt BatchMM** (đọc `GET /api/jobs/:id` → nháp mở thẳng bước Chọn tập). Hàm thuần `picker-model.js`. Server: tóm tắt phim trả thêm `nextBatch`.

## F13 đợt 2 · cách kiểm tra
- `npm test` (569: thêm `icons.test.js`, `picker.test.js`, dashboard trong `library-overview.test.js`, `pickPets`), `npm run lint`.
- `npm run e2e` (687): `shell.spec` (rail cách đều trên/dưới), `library.spec` (dashboard: KPI, tổng chỉ tiêu, feed, nút thẻ không tràn chữ, bấm hàng chỉ tiêu chọn phim; trang chọn phim: xem trước, ↓ Enter, lọc nhanh), `hook-lab.spec` (gợi ý phím cùng hàng sau Mức độ, vào Xong có pet + toast, giảm chuyển động chỉ toast; ảnh `hooks-cheer-1440-light-vi`), ma trận ảnh + axe.

## F14 · đã làm / cách kiểm tra
- Chi tiết + bảng số đo trước/sau ở `docs/features/F14-claude-usage.md`. File chính: `server/src/services/jobs/digest.js`, `jobs/episodes.js` (`padded`), `claude-runner.js` (`DISALLOWED`, `--model`, `--effort`, `--append-system-prompt`), `claude-stream.js` (`usageOf`), `pipeline/plan-step.js`, `.claude/skills/drama-ua-cut/JOB.md` (+ `skills-src/`), Cài đặt › Công cụ "Model cho job", Hàng đợi › Inspector Model/Token/Giá.
- `npm test` (580: `digest.test.js`, `jobs.test.js` phạm vi đọc, `claude-runner.test.js` cờ mới, `queue-usage.test.js`), e2e settings/queue/a11y, `npm run golden:update` sạch. Chạy thật: script trong scratchpad dựng bản sao `.dramacut` (không đụng dữ liệu thật) rồi gọi `createPlanStep` với runner thật.

## Sau merge F13 + F14 (07/11/2026)
- Sửa: bấm `?` ngay sau khi Esc đóng bảng phím tắt thì bảng không mở (sự kiện `close` của `<dialog>` đến trễ, `shortcut-sheet.js` tưởng còn mở nên đóng lại). E2e `studio-tools` chập chờn vì lỗi này, chạy lặp 5/5 qua.

## F15 · đã làm (Trace yêu cầu 07/11/2026, spec `docs/features/F15-model-effort-ui.md`)
- Chọn model (Fable/Opus/Sonnet/Haiku, logo Claude gốc) + effort (5 nấc) cho Chọn hook A/B · Dựng body · Brief hook AI ở Tạo output › Yêu cầu; mặc định ở Cài đặt › Công cụ; đặt sẵn Tiết kiệm / Cân bằng / Chất lượng. Cùng cấu hình = 1 lượt như F14; khác nhau thì tách lượt (`plan-passes.js`, JOB.md mục "Lượt tách"), lượt hook AI đọc digest gọn.
- Logo chữ sáng/tối + favicon mới; nút Claude ở thanh trên (logo màu/xám + bảng chi tiết); sidebar vạch xanh kiểu GitHub; rail giọt kính xanh nhạt; Thư viện: bảng lên dưới KPI, thẻ KPI bấm được + tooltip, sửa "Tập đã phân tích" luôn 0, realtime khi job xong; viền chạy cho phim đang chạy job / poster đang chọn; Studio Home/End, player to hơn, popover nhắc/lỗi.

## F15 đợt 2 · đã làm (Trace góp ý 07/11/2026)
- Rail: giọt + viên nhãn hòa nhau bằng lọc metaball (`#dc-goo`), không còn che giọt. Viền chạy + quầng sáng quanh cả card xem trước phim. Intro mở app (logo vẽ nét + chữ ghép + thanh %, logo bay về sidebar, app hiện từ mờ), tắt được ở Cài đặt › Giao diện. Thư viện chờ intro rồi mới cho số "giải mã", cột/thanh chạy.
- Sửa test chập chờn "Xóa cache phân tích": Inspector vẽ lại khi chi tiết phim tải xong, test chờ thước tập trước khi mở menu.

## F15 đợt 3 · đã làm (Trace góp ý 07/11/2026)
- Intro chậm + to hơn, thanh nạp phát sáng, logo đáp vào sidebar không dư ảnh; favicon to hơn; nền sao lấp lánh có tương tác (tắt được ở Cài đặt › Giao diện); sửa bảng Thư viện mất tên phim khi vùng làm việc hẹp.

## F15 đợt 4 · đã làm (Trace góp ý 07/11/2026)
- Ẩn đốm hồng của mesh khi bật nền sao (tưởng intro sót); bong bóng pet kính sáng; Cài đặt chỉ cột nội dung cuộn; thiết kế lại Hàng đợi (thẻ job, theo dõi trực tiếp 4 chặng + vòng %, lưới tập, log lọc nhanh) và Báo cáo (tóm tắt Creative theo bộ lọc, KPI + thẻ biểu đồ Thống kê).

## F15 · cách kiểm tra
- `npm test` (594: `f15-views.test.js` (chặng, ô tập, lọc log, tóm tắt Báo cáo), `claude-tasks.test.js`, `series-summary.test.js`, `plan-step.test.js` thêm 1 lượt / 3 lượt / 2 lượt / thiếu hooks.pick.json), `npm run lint`.
- `npm run e2e` (696, `queue.spec` theo thẻ job + lưới tập, chuyển Bảng khi kiểm 4 chấm): `f15.spec.js` (nền sao bật/tắt + chế độ Đặc, intro `?intro` + Esc bỏ qua, tắt intro ở Cài đặt, khối Claude, chỉ xuất hook, Cài đặt lưu server, nút Claude sẵn sàng / chưa đăng nhập, Thư viện thứ tự + KPI, Studio Home/End + popover nhắc mở lại Inspector), ma trận ảnh + axe chạy lại. `npm run golden:update` sạch.
- Tự kiểm: `npm run dev` → Tạo output › JEM › Yêu cầu: bấm Tiết kiệm → "Chạy 3 lượt"; Thư viện bấm 4 thẻ KPI; `[` rồi rê rail; Studio JEM Batch02: `End`, `Home`, bấm "4 nhắc"; tải lại trang xem intro (cả sáng/tối).

## F16 · đã làm (Trace yêu cầu 09/11/2026, spec `docs/features/F16-hook-studio.md`)
- Bỏ Kanban: danh sách hook theo phim › batch (chip trạng thái, chấm đang gen, thu gọn ở vùng hẹp), hook A/B có khu chi tiết với player lớn, hook C mở Xưởng hook AI 5 chặng (Ý tưởng · Phương án · Ảnh khởi đầu · Video · Xuất).
- BE `server/src/services/hookgen/`: session (`session-store.js` + schema), chat Claude (`chat.js`: `--resume`, chữ chạy qua `--include-partial-messages`, JSON phương án), gen qua connector Higgsfield của claude.ai (`generate.js`: server tự PUT ảnh ref lên URL ký sẵn của `media_upload`, `generate_*` + `jobs_wait`, báo giá `get_cost`, tải kết quả https có kiểm loại/dung lượng, hủy, tối đa 2 lượt), trạng thái connector (`connectors.js`, `claude mcp list` cache 60s, kiểm sẵn lúc server chạy), ảnh nhân vật (`cast.js` + `server/tools/person.swift` Vision người + mặt), xuất (`assets.js`, không ghi đè). `claude-runner.js` thêm `resume` / `allowTools` / `useMcp` / `partial` / `env` / `onMessage` (job phân tích không đổi).
- Khảo sát Higgsfield thật (không tốn credit): tên tool, schema, danh mục model, đường tải ảnh ref (`media_upload` → PUT 200 → `media_confirm` uploaded), báo giá ảnh 1 credit / Kling 10s 25 credit. Connector claude.ai ở `-p` cần `MCP_CONNECTION_NONBLOCKING=false`.

## F16 đợt 2 · đã làm (09/11/2026)
- Grok Image 2.0 trong danh mục model ảnh. Chặng **Chấm điểm** (Virality Predictor của Higgsfield) giữa Video và Xuất:
  - Chọn ≤4 video ≤15s, tiến độ realtime từng video, thẻ điểm (vòng Engagement, số liệu, đường điểm theo giây, não 5 vùng), xếp hạng + "Higgsfield gợi ý", dùng video để xuất.
  - BE `virality.js` + `virality-parse.js`, route `/score`.
  - Sửa chung `lib/dom.js`: `style` nhận biến CSS (`--v`).

## F16 đợt 3 · đã làm (09/11/2026)
- Đủ danh mục model Higgsfield (32 ảnh + 32 video, `scripts/hookgen-catalog.js` dựng từ `fixtures/higgsfield/`). Nhãn độ phân giải rõ, ô chất lượng, tỉ lệ đủ, ô chọn model có tìm.
- Credit realtime theo thời lượng / số ảnh (`pricing.js` + `pricing-model.js`, cache 24h).
- Ô prompt gõ `@` chọn ảnh, `@ImageN` tô màu (`prompt-editor.js`); server gán vai trò ảnh theo từng ô.
- Cập nhật danh mục khi Higgsfield thêm model: chạy lại `models_explore list` (lưu vào `fixtures/higgsfield/`) rồi `node scripts/hookgen-catalog.js <file>`.

## F16 · cách kiểm tra
- `npm test` (611): `server/test/hookgen.test.js` (catalog, connector, JSON Claude, stream tool Higgsfield, khung cắt + cast với ffmpeg thật, tải/xuất an toàn, cờ CLI mới, dịch vụ chat → gen ảnh → gen video → xuất với runner giả), `web/test/hook-lab.test.js` (nhóm phim › batch, chặng khóa, ảnh ref mặc định, tiến độ, chữ đậm an toàn).
- `npm run e2e`: `hook-lab.spec.js` (API + SSE giả theo kịch bản: danh sách, chat chữ chạy, chọn phương án, báo giá → xác nhận → gen ảnh có tiến độ → video → xuất, Higgsfield chưa nối, F10 giữ: copy prompt, lọc, chọn lại frame, A/B, tài liệu, trống) + ảnh `hooks-*`, `hooks-chat-*`, `hooks-gen-*`, `hooks-ab-*` 3 cỡ × sáng/tối × vi/ko/en, axe.
- Chạy thật: Hook Lab › JEM_V3_E1-3: bảng nhân vật cắt từ video thật, chat Claude (3 phương án mới), báo giá Higgsfield 1 credit.

## 09/11/2026 · nhiều body, ô chỉ tiêu, xuất từng phần (đã merge vào main)
- **Body theo loại hook** (Trace chốt 09/11/2026, thay luật 1/2 body): mỗi body gắn một loại A/B/C, video cùng loại dùng chung body, chỉ khác hook. Mặc định mỗi loại một body theo 4:3:3 (10 → B1 A4 · B2 B3 · B3 C3; 6 → 2/2/2; 4 → 2/1/1). Bảng body: loại (A/B/C), số video, tập dùng (Tự động hoặc từ…đến trong dải miễn phí), độ dài, xóa; Thêm body (loại cần tách nhất, 1 video). Tỉ lệ + tổng số video tính lại từ body; kéo vòng tỉ lệ thì body theo loại đi theo, giữ khoảng tập + độ dài. Server: `request.bodies[].type/range` (schema, kiểm `bodyType`/`bodyEpsOutside`/`bodyTypeSum`), digest `B1 [A] E1–E5 …`, validator `body-type` + `body-eps` (job cũ không có loại vẫn theo luật chia đều). Studio: đổi body chỉ sang body cùng loại, Thêm đoạn theo khoảng tập của body. Nháp/job cũ tự đổi sang body theo loại. Sửa lỗi bảng body cũ ghi vào bản sao cũ ("Đã chia 9/10") và cột A/B/C không cập nhật. Skill `drama-ua-cut` (SKILL.md, JOB.md), CLAUDE.md, docs/00, docs/02 đã theo luật mới.
- **Ô chỉ tiêu** (Inspector Thư viện, bước Nguồn, hộp Thêm series): số căn giữa.
- **Xuất từng phần** ở Studio: hộp Xuất có "Cả batch | Chọn phần" (tick sẵn timeline đang mở), mỗi phần ra `<folder>/<tên phần>/` XML + SRT, đã có thì `_2`, không đổi nextV/nextBatch, không ghi story bible, lỗi chặn chỉ tính phần đã chọn + body của nó. Folder chọn được nhớ theo batch. Lần xuất từng phần ghi vào `exports.json` với `parts`, không tính là lần giao (Báo cáo, Hook Lab bỏ qua).
- **Hook Lab dải ngang + sidebar mượt**: `.shell[data-sidebar='open']` → danh sách hook thành dải thẻ ngang dưới thanh lọc (`_hook-rail.scss`), thu gọn → cột dọc như cũ. `lib/sidebar-motion.js` dùng View Transitions (khung `dc-side/dc-top/dc-main/dc-insp` + mỗi thẻ `hl-card-<i>`), đường cong `--ease-morph`; trình duyệt không hỗ trợ / giảm chuyển động → đổi ngay. Khối phim trong listbox đổi thành `group` (axe).
- **Xuất hook riêng**: `export-parts.js` thêm phần `kind: 'hook'` (tên theo `hooksOnlyPlan`), lỗi chặn chỉ tính đoạn hook của creative đó; hộp Xuất chia nhóm Body / Creative / Hook riêng, chọn cả nhóm.
- **Cách test**: `npx vitest run` (wizard: thêm/xóa body; export: từng phần, lọc lỗi), `npx playwright test web/e2e/wizard-shots.spec.js -g wizard-bodies` (body theo loại × 1280/1440/1920 × sáng/tối × vi/ko/en + Thêm body, chọn tập, Xóa), `web/e2e/studio-edit.spec.js -g "từng phần"`.

## F17 · cắt mượt (12/11/2026, nhánh `feat/F17-smooth-cuts`)
- **Đã làm**: căn IN/OUT về frame đổi shot sau khi Claude ghi plan (`cuts/snap-plan.js`, gọi trong `plan-step`); digest `shots` 2 số lẻ + dòng `quiet` (đoạn không thoại ≥ 2s, tính từ cue vì phim luôn có nhạc nền); nhắc `cut-flash`, `cut-mid-shot`, `body-drop-quiet`, `hook-in-shot` trong Studio (`cuts/cut-checks.js`); hook 15–20s (> 21s chặn); skill + CLAUDE.md giữ khoảng lặng / hồi tưởng, "giây 0 là móc". Chi tiết: `docs/features/F17-smooth-cuts.md`.
- **Đợt 2 (cùng ngày)**: fade âm thanh 2 frame ở mỗi điểm cắt trong XML (`build_cuts.py` + `builder/xml.js`, golden sinh lại; bỏ ở mép file/đoạn ngắn, `afade: 0` tắt); ảnh ref hook AI tự lấy frame nét nhất ±4 frame cùng shot (`hooks/refs.js`, blurdetect), editor chọn tay thì giữ; luật hook A/B + C bám nhân vật/xung đột chính, combat quyết liệt, giật gân, cảnh nóng chỉ khêu gợi và có thật trong phim; ref nhân vật trung cảnh/toàn thân rõ người; skill chép sang bản Cowork.
- **Cách test**: `npx vitest run` (650, mới `server/test/cuts.test.js`, `hook-refs-sharp.test.js`, fade trong `builder-xml.test.js`), `npx playwright test web/e2e/studio*.spec.js web/e2e/queue.spec.js` (126, ảnh `studio-hook-*`). Chạy khô trên 4 plan thật JEM/BIP/SWH/BID: căn 14–25 mép mỗi job (lệch tối đa 6 frame), SWH bắt 10 đoạn không thoại bị bỏ.

## F18 · sub đa ngôn ngữ (22/11/2026, nhánh `feat/F18-multilang-subs`)
- **Đã làm**: `server/src/services/subs/` (langs, translate, cache, index) dịch theo tập, cache `.dramacut/subs/<nhãn>.json` + `_meta.json` (ngôn ngữ gốc, glossary); `builder/srt-lang.js` ngắt dòng ja/zh theo ký tự, ko theo từ; `buildPlan({ subs })` ghi `<tên>_<EN|JP|KR|CN>.srt` (không truyền thì golden y nguyên); bước job `subs` sau Claude (làn Claude, lỗi không làm hỏng job); hộp Xuất `SUBS_MISSING` + `POST /api/results/:id/export/subs` (SSE `subs-progress`); `claude-runner` chế độ `lean` (`--system-prompt` + `--tools ""`); Whisper `-l auto`. Thêm: `jobs/episodes.js` `bodyEpisodes` chỉ phân tích tập body đã kéo, bước 4 khối Tập sẽ phân tích. Chi tiết: `docs/features/F18-multilang-subs.md`.
- **Đo thật**: Gold Digger E1+E2 (42 câu) → JP/KR/CN, Sonnet · low, 1 lượt, 18–20s; 0,1495 USD (mặc định Claude Code) → 0,0234 USD (lean). Phân tích tập (fixture GD, 3 body kéo riêng): xem ảnh 23 → 14 tập, ước tính ~20 → ~13 phút.
- **Cách test**: `npx vitest run` (~690, mới `subs.test.js`, `export-subs.test.js`, `builder-srt-lang.test.js`, job chọn tập trong `jobs.test.js`, `labelRuns` trong `web/test/wizard.test.js`); `npx playwright test web/e2e/wizard-shots.spec.js -g "wizard-(scope|sublangs)"`, `web/e2e/studio-edit.spec.js -g studio-export-subs`, `web/e2e/queue.spec.js -g queue-subs`, `web/e2e/screenshots.spec.js -g settings-output` (1280/1440/1920 × sáng/tối × vi/ko/en).

## 29/11/2026 · hook thêm kiểu sensational sexy, chia đều 3 kiểu
- Luật hook (skill `drama-ua-cut` SKILL.md + JOB.md, CLAUDE.md): thêm kiểu `sexy` ngang hàng `fight` và `kiss`; mọi hook A/B của job chia luân phiên fight → kiss → sexy, lệch tối đa 1, thiếu kiểu thì bù + ghi `assumptions`.
- Code: `scene` thêm `sexy` (schema hooks.json, `guessScene` nhận bikini/đồ bơi/khoe/sexy, Hook Lab, tài liệu hook, i18n vi/ko/en).
- Test: `server/test/hooks.test.js` thêm ca `sexy`; `npm test` 682 pass.
- Nợ: chia đều chỉ nằm trong prompt, validator chưa cảnh báo khi lệch kiểu. Bản skill đồng bộ từ claude.ai (dùng trong Cowork/chat) cần cập nhật riêng.

## Nợ kỹ thuật
(ghi ở đây, không tự mở rộng phạm vi)

**Còn mở (F20, 19/12/2026)**:
- Dải dò sub cố định 50–90% chiều cao. Phim đặt sub cao hơn (giữa khung) hoặc sát đáy sẽ không đọc được: chưa có chỉnh dải trong Wizard.
- OCR chỉ đọc tiếng Anh (`--lang=en-US`); phim sub cứng tiếng Hàn/Trung cần truyền `auto` hoặc mã ngôn ngữ.
- Chưa có bản dự phòng khi máy không biên dịch được `dc-ocr` (bước báo `OCR_UNAVAILABLE`).
- `subGuess` chỉ chạy một lần khi quét; đổi folder video thì phải chọn tay nếu gợi ý cũ sai.
- Câu "Đừng quên xuất SRT nha!" của linh vật vẫn hiện với phim sub cứng.
- XML của job thật `BBBP_Batch01` chưa import thử trong Premiere (nhất là 4 tập 25 fps realtime trong sequence 30).
- Cache OCR không có số phiên bản: đổi luật lọc (`ocr-cues.js`) không tự đọc lại tập đã đọc; cần Xóa cache phim.

**Còn mở (share cho team, 03/12/2026)**: tự cập nhật (`scripts/update.sh`) đã thử trên remote git giả (không đổi / có bản mới / file sửa dở / nhánh khác / mất mạng / tắt); `CaiDat.command` chế độ editor mới kiểm cú pháp + chạy `setup.sh --editor`, **chưa chạy trọn trên một máy Mac trắng**. Repo `phtai214/Drama-Cut` cần thêm editor làm collaborator (hoặc chuyển sang org) thì `git clone` và tự cập nhật mới chạy.

**Còn mở (F18, 22/11/2026)**:
- Chưa chạy job thật từ Wizard tới Xuất có dịch sub (mới dịch thật 2 tập bằng script + test giả cho luồng job/Xuất). Lần đầu cần xem chặng Dịch sub trong Hàng đợi và mở `_JP/_KR/_CN.srt` trong Premiere (font CJK).
- Chất lượng dịch chưa có người biết tiếng Hàn/Nhật/Trung soát; glossary tên riêng chỉ do Claude tự ghi.
- Studio chưa xem/sửa được sub dịch (player chỉ hiện sub gốc).
- Tập không đọc được file `episodes/<nhãn>.json` coi như không thoại (không chặn Xuất).
- Sửa 23/11/2026: `scan/labels.js` bỏ đuôi ngôn ngữ (`EP10_EN.srt`) khi đọc số tập; trước đó SRT_clean của CKI1 không ghép được tập nào. CKI1 E34 vẫn không tự ghép vì SRT dài hơn video ~9,6s (luật ghép ≤ 1s): cần xem lại file hoặc ghép tay.
- Phim quét trước F18 chưa có `srtLang`: Wizard chưa khóa chip Gốc tới khi bấm Quét lại (server vẫn bỏ ngôn ngữ gốc khi dịch/xuất).

**Còn mở (F17, 12/11/2026)**:
- Chưa chạy job Claude thật với luật mới (tốn lượt Claude): lần chạy đầu cần xem Hàng đợi có dòng "căn điểm cắt" và Studio còn bao nhiêu nhắc `body-drop-quiet` / `hook-in-shot`.
- **Đã sửa (12/11/2026)**: hook/body lệch đoạn trong Premiere ở SWH_b02 không phải do fade mà do **clip realtime**: Premiere đọc `<in>/<out>` của clipitem theo timebase sequence (E6 24fps trong sequence 60 mở ở 1428/60 = 23,8s thay vì 59,5s, Trace chụp màn hình so với Studio). Builder (Python + JS) giờ ghi in/out/rate/duration của clip realtime theo frame sequence; scan gắn realtime cả chiều ngược (24/30fps trong sequence 60). **Batch đã xuất có clip realtime đều lệch**: SWH_b01, SWH_b02, JEM_b02 (EP9 50fps): xuất lại.
- Fade âm thanh (`afade`) vẫn đang tắt mặc định vì chưa import thử trong Premiere; bật bằng `"afade": 2` sau khi thử.
- Skill Cowork: đã chép SKILL.md mới vào 2 bản đồng bộ trên máy, nhưng bản gốc trên tài khoản claude.ai phải tải lên lại (`~/Downloads/claude_output/drama-ua-cut-skill/drama-ua-cut.zip`), không thì lần đồng bộ sau sẽ đè bản cũ.
- Job cũ mở trong Studio: hook > 21s giờ báo lỗi chặn, phải đổi hook hoặc chạy lại job trước khi xuất.

**Còn mở (F16, 09/11/2026)**:
- Chấm điểm Virality Predictor chưa chạy thật (lệnh tải clip thử bị chặn quyền): `virality-parse.js` đọc theo tên trường dự đoán; sau lần Trace bấm chấm thật đầu tiên cần xem `runs[*].raw` trong `session.json` và chỉnh nếu thiếu số. Giá credit mỗi lần chấm chưa rõ.
- Chưa gen ảnh/video thật qua Higgsfield (tốn credit, chờ Trace đồng ý): dạng kết quả `generate_*` / `jobs_wait` đọc theo mô tả tool + test giả; lần gen thật đầu tiên cần xem lại `higgsfield-stream.js` có lấy đúng URL.
- Gen lại ảnh ref "rõ hơn" chưa có nút riêng: hiện nhờ Claude viết prompt ở chặng Phương án rồi gen ở chặng Ảnh khởi đầu.
- Mỗi lượt gen tốn thêm một lượt Claude điều phối (~0,15–0,25 USD giá niêm yết, Sonnet effort thấp).

**Còn mở (F15, 07/11/2026)**:
- Chưa chạy thật Claude ở chế độ nhiều lượt (chỉ test bằng Claude giả): cần một lần chạy bản sao `.dramacut` như F14 để đo usage 3 lượt so với 1 lượt và xem Claude có theo đúng `TASKS=` / `picks=`.
- Mức tốn ở UI là ước lượng tương đối theo model × effort, chưa dựa trên số đo thật từng model.
- Viền chạy chưa gắn ở lưới Thư viện (lưới chưa biết job đang chạy).

**Còn mở (F13, 06/11/2026)**:
- Sửa chữ từng câu sub ngay trong Studio: plan chưa có chỗ lưu sửa chữ (sub lấy từ SRT gốc), cần đổi plan + builder + golden nên để feature riêng. Tab Sub hiện chỉ xem / tua / đánh dấu câu dài.
- Marker chỉ lưu ở trình duyệt, chưa đặt tên được, chưa xuất ra XML (marker của Premiere).
- So sánh: chưa có nút hiện lại sóng âm cho từng body; Hook Lab: chưa có nhóm theo phim (swimlane) và chip lọc nhanh A/B/C (bộ lọc Loại đã có).
- Trang chọn phim chưa có ước tính thời gian máy (cần khoảng tập đầy đủ, `POST /api/jobs/preview`); ở 1280 có Inspector thì panel xem trước xuống dưới danh sách.
- `screens/studio/index.js` 331 dòng (> ~300): tách phần chọn job / màn review ra file riêng khi đụng lại.

**Đã đóng trước F13**: không còn mục nào (05/11/2026). Các mục còn mở trước đó đã trả ở đợt 2 dưới đây; mục "đóng vì đúng thiết kế" giữ nguyên lý do.

**Đã trả ở F12 · đợt 2 (Trace yêu cầu "giải quyết hết", 05/11/2026)**
- **F07 · quyền ghi của Claude**: thử Claude thật (haiku, ~0.06 USD tổng) trên thư mục `a+(b)`, `a@(b)`, `c!(d)`, `x (y)`, `Video(영상)` đều ghi được với cách cũ; lỗi thật là đường dẫn có `) ` (vd. `Video(영상) Batch`): `--allowedTools` tách chuỗi sai, Claude bị từ chối ghi plan. Sửa: luật Write/Edit đi qua `--settings` JSON (escape không cứu được). Đã thử thật bằng chính `claudeArgs`: ghi được trong `.dramacut`, vẫn bị chặn khi ghi ra ngoài.
- **F07 · Claude chiếm hàng đợi**: làn Claude riêng trong `queue.js` (một Claude một lúc), bước máy của job khác chạy song song. Chạy thật: trong 7 phút Claude của job 1, job 2 chạy 122 sự kiện bước máy.
- **Chỉ xuất hook + `scene`**: chạy thật Gold Digger (sandbox): đạt lần đầu, 39 lượt, 6 hook A/B mỗi hook đúng 1 tập, có `scene` (slap, fight, rescue, caught), xuất `GD_Hooks01`. Job đầy đủ cũng ghi `scene` (rescue, caught).
- **Thumbnail nhận diện mặt**: `server/tools/faces.swift` (Vision, quét từng ô sheet), `analyze/faces.js` tự biên dịch một lần (thử các SDK vì Swift và SDK mặc định có thể lệch phiên bản), không có thì chấm như cũ. Trên GD thật: E3 đổi từ ô toàn cảnh (mặt 1%) sang ô cận mặt (46%).
- **% Frame / Whisper nhảy nấc**: `pipeline/smooth-pct.js` nội suy giữa các nấc thật, không vượt nấc kế, không lùi.
- **Whisper `-t 4`**: thành `settings.whisperThreads` (1–8, mặc định 4) trong Cài đặt › Công cụ.
- **Báo cáo bỏ trùng khác định dạng**: chữ ký theo dòng (tên output + độ dài timeline) thay cho hash nội dung file; CutPlan chỉ-hook đọc ra đúng như Report.csv (test).
- **e2e chập chờn**: "preview tức thì" (video mẫu 6s hết giữa chừng khi máy bận → chờ trạng thái); "Xóa cache phân tích" (danh sách phim tải hai lần lúc mở app → `series.load` dùng chung lần tải đang chạy, cũng bớt một lần dựng lại Thư viện thật).
- Rà bằng codegraph: bỏ code chết `onShortcut`, `isPaletteOpen`, `heavy.busy`; docs/01–02 cập nhật lệnh Claude, làn Claude, Whisper threads, cây file.

- So sánh body ở Studio vẫn chỉ so B1 | B2 (hai body đầu); batch 3+ body chưa chọn được cặp khác (09/11/2026).

**Đã trả ở F12 · đợt 1**: preview / quét ngược chạy chồng bước nặng (khe nặng chung) · route render preview không có nút (Bản kiểm) · HEVC không báo lỗi (Studio + Hook Lab) · e2e `settings-missing` chập chờn · `live()` Cài đặt (theo `lib/watch.js`) · ⌘K + `?` · component docs/03 (Command palette; RangeDual, Donut, Table, Modal, Progress, Timeline, Player đã có từ F04–F09) · ảnh chế độ Trong · Host/Origin · batch tay chỉ có CutPlan.md · bỏ trùng batch · chỉ tiêu id cũ · A/B quét ngược · `scene` do skill ghi · chọn frame theo fps gốc · thứ tự thẻ trong cột · Inspector Wizard bước 2–4 · validator tập nhánh + thứ tự theo map · hook trùng · QA đứng hình ngắn + hủy lần cũ + cache có trần · hai tab cùng sửa · thao tác lúc đang lưu · tooltip lật mép · `--max-turns` vào Cài đặt · thẻ rê chuột frame thật · Hàng đợi ẩn job.

**Đóng vì đúng thiết kế (giữ nguyên, có lý do)**
- Id phim lấy từ mã lúc quét đầu, không đổi khi sửa mã (URL ổn định; Gold Digger thật là `mgd`).
- Kính/Trong/Đặc chỉ áp cho khung và lớp nổi, tấm nội dung luôn đặc (Trace chọn 01/11/2026).
- CutPlan/Report của plan chỉ có hook ghi như creative thường; wrap sub với max_chars < 32 có thể còn dòng dài: phải giống hệt `build_cuts.py` (golden).
- Hoàn tác đổi tên chỉ lùi bộ đếm ở lần mới nhất (ID sau đó có thể đã dùng).
- Ảnh `_Refs` cũ không xóa khi chọn lại frame (luật không xóa file đã giao).
- `B` cắt đúng playhead như Premiere, không tránh câu (câu bị cắt tô đỏ + mục nhắc; kéo mép thì có chặn câu).
- Clip realtime: rec IN/OUT từng piece làm tròn riêng, lệch ~1 frame chỉ ở hiển thị (file xuất không đổi).
- Xuất MOV: ngoài phạm vi (docs/00: không dựng thành phẩm), dùng Bản kiểm để xem.
- Quét ngược giải mã video export 1080p là phần chậm (~28s/video), đã chạy nền + vào khe nặng.
- Report.csv batch cũ lấy ngày theo giờ sửa file (không có nguồn ngày nào khác).
- Claude ghi đè `episodes/*.json` khi điền summary/beats: đúng schema thì giữ cache, sai thì pipeline đo lại.
- `headIn/tailOut` gộp đoạn lặng chạm mép (CLAUDE.md: cắt đen/đứng hình/lặng); cảnh lặng có hình do Claude/editor quyết bằng sheet.
- Danh sách job vẽ lại cả bảng mỗi lần có % (ít hàng, nhẹ).

## Quyết định 03/11/2026 (Cowork; tool đã làm ở F05 trừ Hook Lab F10, sheet F06, Studio F09)
- **Luật hook A/B cho mọi thể loại** đã ghi vào skill `drama-ua-cut` (mục LUẬT HOOK A/B, Chế độ CHỈ XUẤT HOOK) và CLAUDE.md. Tool cần áp dụng:
  - Validator (F07): luật mới `hook-one-episode`: `hook.segments` của loại A/B chỉ được dùng 1 file; cảnh báo nếu hook < 8s hoặc > 40s.
  - JOB: `episodesToView` phải gồm các tập trong hookRange (và tập ứng viên hook A trong bodyRange) để Claude xem contact sheet trước khi chọn hook. Sheet quét hook: 0.5 fps, 108x192, tile 10x8.
  - Wizard/Studio: thêm tùy chọn "Chỉ xuất hook" (không dựng body, thư mục `<SHOW>_Hooks<NN>`, tên `<SHOW>_Hook<A|B><n>_E<tập>_<mo_ta>`).
  - Hook Lab (F10): thẻ hook A/B hiện loại cảnh (hôn/nóng, đánh nhau, cứu, vả mặt, bắt quả tang).
- **`clips[*].realtime`** (clip 50/60 fps trong sequence 24): đã thêm vào `engine-reference/build_cuts.py` và script trong skill. Builder JS (`builder/xml.js`, SRT) cần port giống hệt + thêm golden plan có clip realtime. Scan series nên tự gắn `realtime` khi fps lệch quá 1.5 lần `seqFps` (JEM EP9 = 50 fps).
