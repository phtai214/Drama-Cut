# F13 · Làm mới giao diện (brand #0297DE / #D83995, sidebar liquid, Studio dựng, So sánh, Thư viện, Hook Lab)

> Trace yêu cầu 06/11/2026 sau khi dùng thật F01–F12. Kế hoạch đã duyệt.

## Vì sao
F01–F12 đã xong và merge (STATUS.md). Trace dùng thật thấy: Studio phí chỗ cho bảng phím tắt và thiếu công cụ dựng; So sánh B1|B2 phải cuộn trang mới thấy timeline thứ hai; sidebar có `⌘1–7` trông thiếu chuyên nghiệp, thu gọn chưa đẹp; Thư viện (màn đầu tiên) quá cơ bản; icon lọc trùng nhau (cùng `SlidersHorizontal`); Hook Lab kéo thả chưa ra chất Jira; tab trình duyệt không có favicon. Đổi bộ màu sang **#FFFFFF / #0297DE / #D83995**. Kết quả mong muốn: tool trông như phần mềm dựng chuyên nghiệp, editor dựng cơ bản được ngay trong Studio.

Nhánh `feat/F13-ui-refresh`, mỗi phần dưới đây một commit riêng (`feat(F13): …`). Stack giữ nguyên (JS thuần + SCSS + Motion + Lucide). "shadcn" = cấu trúc component shadcn viết lại theo skill `shadcn-patterns` (không cài React/Tailwind); icon shadcn chính là **Lucide**, nên chỉ đổi sang nét 2px kiểu shadcn và chọn lại icon đúng nghĩa.

## 0. Docs trước (commit `docs(F13)`)
- Tạo `docs/features/F13-ui-refresh.md` (phạm vi + tiêu chí nghiệm thu như dưới).
- `docs/03-DESIGN-SYSTEM.md`: bảng màu mới, thêm **màu phụ `--accent-2` #D83995** (chỉ tô điểm: chấm, vạch, nhấn nhỏ, không làm nút chính), icon nét 2px, sidebar bỏ số phím tắt, rail thu gọn kiểu viên kính. Sửa dòng "một màu nhấn duy nhất" trong `CLAUDE.md` thành "một màu nhấn + một màu phụ tô điểm".
- Bổ sung skill `.claude/skills/shadcn-patterns/SKILL.md`: thêm mẫu Tabs-panel, Kanban (Card/Column), Sidebar (rail + collapsible), Toggle Group, Kbd group, Stat card, Toolbar; tham chiếu github.com/shadcn-ui/ui.

## 1. Brand: màu + favicon
- `web/src/styles/tokens/_color.scss`: light `bg #FFFFFF`, `accent #0297DE`, `accent-press`, `accent-soft rgb(2 151 222/10%)`, thêm `accent-2 #D83995`, `accent-2-soft`; mesh nền chuyển sang xanh #0297DE + chút hồng. Dark tương ứng.
- **Tương phản**: chữ trắng trên #0297DE chỉ ~3.1:1 (axe F12 sẽ báo lỗi). Thêm `--accent-fill` #0279B5 (cùng sắc, ≥4.5:1) cho nền có chữ trắng (nút chính) và `--accent-text` cho chữ/link nhỏ; #0297DE thuần dùng cho viền chọn, vòng focus, icon, biểu đồ, vùng lớn.
- Hook: A = `--hook-a` #0297DE, B = `--hook-b` #D83995 (cặp màu brand trùng với loại hook, giữ nghĩa A xanh/B hồng như cũ).
- Favicon: `web/public/favicon.svg` (logo mark DramaCut theo màu mới, có biến thể dark qua `prefers-color-scheme` trong SVG) + `favicon-32.png`, `apple-touch-icon.png`; `<link rel="icon">` trong `web/index.html`; cả DramaCut.command mở tab có icon.

## 2. Icon: nét shadcn + hết trùng
- `web/src/lib/icons.js`: `stroke-width` 2 (kiểu shadcn), cỡ 16/20 giữ nguyên; đăng ký thêm icon mới.
- `components/ui/table-toolbar.js`: mỗi bộ lọc nhận `icon` riêng (mặc định `CirclePlus` + viền gạch như DataTableFacetedFilter của shadcn). Ánh xạ: Phim `Film`, Tuần `CalendarRange`, Loại `Shapes`, Trạng thái `CircleDashed`, Mức độ `Flame`, Batch `Package`.
- Rà mọi màn (Thư viện, Tạo output, Hàng đợi, Studio, Hook Lab, Báo cáo, Cài đặt): lập bảng "icon → nghĩa", icon dùng cho 2 nghĩa khác nhau thì thay (vd. `Sparkles` vừa Hook Lab vừa nút AI). Sidebar: Thư viện `LibraryBig`, Tạo output `CirclePlus`, Hàng đợi `ListTodo`, Studio `Clapperboard`, Hook Lab `WandSparkles`, Báo cáo `ChartNoAxesColumn`, Cài đặt `Settings2`.

## 3. Sidebar liquid + pet + chỉ tiêu
Files: `components/shell/sidebar.js` (tách thêm `sidebar-rail.js`, `sidebar-quota.js`, `pet-lane.js`, `pet-sprites.js`), `styles/components/_shell.scss` (tách `_sidebar.scss`, `_pet.scss`).
- Bỏ `⌘1–7` khỏi sidebar (phím vẫn chạy, vẫn có trong bảng `?` và ⌘K).
- **Thu gọn = rail viên kính nổi** (như hình 4 nhưng liquid glass): viên dọc bo tròn tách mép, mục đang chọn là "giọt" tròn kính sáng; **rê chuột**: nhãn chảy ra từ giọt thành viên ngang (dính liền bằng SVG goo filter, Motion spring 300/26), giọt trượt theo mục đang rê; có fallback không goo khi chế độ Đặc / giảm chuyển động. Nút mở rộng lại nằm đỉnh rail (`PanelLeftOpen`) + phím `[` như cũ.
- **Chỉ tiêu**: mỗi phim một hàng: tên, thanh tiến độ mảnh 4px (xanh; đủ thì có ✓ + vạch `--accent-2`), số `8/6` mono, phần trăm; tổng tuần ở đầu mục. Khi rail thu gọn: vòng tiến độ nhỏ, rê ra hover card.
- **Pet chạy** (ngay trên Chỉ tiêu): 12 pet theo **12 cung hoàng đạo** (Bạch Dương cừu, Kim Ngưu bò, Song Tử 2 bé sinh đôi, Cự Giải cua, Sư Tử, Xử Nữ, Thiên Bình mèo ôm cân, Thiên Yết bọ cạp, Nhân Mã, Ma Kết dê, Bảo Bình, Song Ngư) vẽ **pixel-art SVG riêng** (không dùng tài sản có bản quyền), màu brand. Chạy từ trái sang phải (2–3 frame bước), chạy hết thì đổi con tiếp theo; giữa đường dừng ~3s hiện bong bóng slogan (≈36 câu động viên/vui, đủ vi/ko/en trong i18n). Rê vào pet thì dừng + nhảy nhẹ. Tắt khi giảm chuyển động / cửa sổ idle (`data-idle`) / sidebar thu gọn; công tắc "Pet trên sidebar" ở Cài đặt › Giao diện (pref mới `sidebarPet`).

## 4. Studio: chỗ trống cho công cụ dựng
Files: `screens/studio/index.js` (đang 317 dòng → tách `studio-layout.js`), `studio-panel.js` (mới), `panel-segment.js`, `panel-subs.js`, `panel-markers.js`, `timeline-toolbar.js`, `studio-keys.js`, `styles/screens/_studio.scss`.
- Bỏ bảng phím tắt khỏi panel và dải gợi ý dưới timeline. Nút **Phím tắt** (`Keyboard`) trên thanh Studio + `?` mở modal `ui/shortcut-sheet.js` (đã có), lọc nhóm Studio lên đầu.
- Panel phải thành **Tabs** (mẫu shadcn Tabs):
  - **Đoạn**: đoạn đang chọn: tập nguồn, In/Out/Độ dài (ô timecode sửa được → đi qua `edit-model.js` trim có sẵn, vẫn bám shot/chặn câu), nút nhích ±1f / ±10f, Cắt tại playhead, Xóa (ripple), Đổi hook (`hook-picker.js`), Chèn đoạn (`add-segment-dialog.js`).
  - **Sub**: danh sách câu của timeline (TC mono), câu đang phát tự cuộn tới + sáng, bấm để tua, sửa chữ tại chỗ (dùng edit sub có sẵn của F09), lọc câu dài/lỗi QA.
  - **Đánh dấu**: `M` thêm marker tại playhead, đặt tên/màu, danh sách bấm để tua, marker vẽ trên thước timeline; lưu theo job trong localStorage (không đụng plan → golden không đổi).
  - **Thông tin**: độ dài, số đoạn, số câu, scenario, câu đang phát (như hiện tại), QA.
- **Thanh công cụ timeline** (trên thước): chế độ Chọn (V) / Dao cắt (C, bấm lên đoạn để cắt) / Trim (T), bật/tắt Bám shot (S), khóa/ẩn track Sub và Âm thanh, ô nhảy tới timecode, thanh zoom kéo được + Vừa khung. Phím mới đăng ký qua `defineShortcut` để hiện trong modal và ⌘K.

## 5. So sánh B1 | B2: xem nhanh không cuộn
Files: `screens/studio/compare-view.js` (mới, tách khỏi `index.js`), `compare-transport.js`, `deck.js` (thêm chế độ timeline gọn), `_studio-compare.scss`.
- Bố cục cố định theo chiều cao cửa sổ (không cuộn trang): hai player cạnh nhau + **một thanh transport chung** ở giữa (Phát cả hai, J/K/L, TC hai bên, nút **Khóa đồng bộ**, chọn tiếng nghe: B1 / B2 / cả hai).
- Timeline hai body xếp chồng trong **một khung chung, cùng một thước, cùng tỉ lệ**, mỗi track gọn (Body + Sub mảnh, ẩn sóng âm mặc định, có nút hiện), playhead một vạch chạy xuyên cả hai → tua ở đâu cũng thấy hai bên. Cuộn/zoom ngang đồng bộ.
- Tùy chọn bố cục: **Cạnh nhau | Chồng** (segmented). Bấm đoạn bên nào thì Inspector hiện đoạn đó. Danh sách timeline bên trái thu lại để nhường chỗ.

## 6. Thư viện: màn đầu tiên "wow" nhưng vẫn là tool
Files: `screens/library/index.js`, `library-overview.js` (mới), `library-gallery.js` (mới), `library-columns.js`, `_library.scss`.
- **Dải tổng quan** đầu màn: 4 stat (creative tuần này / chỉ tiêu, job đang chạy (bấm mở Hàng đợi), cảnh báo cần xử lý, ý tưởng hook đang chờ), số đếm tăng dần, sparkline 7 ngày từ Báo cáo.
- **Tiếp tục làm**: hàng poster lớn các phim mở gần đây (`settings.recentSeries`), poster mờ phía sau, nút nhanh Studio / Tạo output / Hook Lab (bố cục phá lưới cho phép ở Thư viện theo CLAUDE.md).
- Bảng: chuyển đổi **Bảng | Lưới poster** (Toggle Group), hàng có poster to hơn, thước tập mini (`episode-ruler`), badge trạng thái, cột tiến độ chỉ tiêu có thanh; rê hàng hiện thao tác nhanh. Lọc có icon riêng (mục 2), Xóa lọc, sắp xếp nhớ qua reload.
- Màn trống / đang tải (skeleton) thiết kế lại theo bố cục mới.

## 7. Hook Lab: Kanban kiểu Jira
Files: `screens/hook-lab/board.js` (tách `board-drag.js`), `hook-card.js`, `_hook-lab.scss` (đang 549 dòng → tách `_hook-board.scss`, `_hook-card.scss`).
- Cột: header có chấm màu trạng thái, số thẻ, nút thu gọn cột; nền cột `--surface-2`, thẻ trắng phẳng viền mảnh (không thẻ to bo tròn).
- Thẻ gọn kiểu Jira: mã `JEM_V1_E1-3` mono + ô loại A/B/C, tiêu đề 2 dòng, chip loại cảnh, dải ảnh ref nhỏ, chân thẻ: tập · độ dài · độ nóng · "Đã dùng".
- **Kéo thả**: thẻ nhấc lên nghiêng 2° + bóng, chỗ trống giữ khe đúng cỡ, thẻ khác dạt ra bằng FLIP + spring (Motion), cột đích viền `--accent`, thả rơi lò xo; thẻ mới vào cột so le 40ms; vẫn có phím ⌥←/→, ⌥↑/↓.
- Nhóm theo phim (swimlane) bật/tắt; bộ lọc nhanh A/B/C dạng chip.

## Ngoài phạm vi
Không đổi server, plan, builder (golden giữ nguyên). Không thêm React/Tailwind/shadcn CLI. Marker không xuất ra XML (ghi vào Nợ kỹ thuật nếu Trace muốn sau).

## Kiểm tra
- Unit (Vitest): lịch pet (thứ tự, đổi con khi hết đường, tắt khi reduced-motion/idle), toán chỉ tiêu (% / đủ), nhập timecode → trim (`edit-model`), đồng bộ compare (seek/khóa/offset), stat tổng quan Thư viện, sắp xếp thẻ khi kéo.
- E2E (Playwright, `npm run e2e`): sửa `shell.spec.js` (không còn kbd, rail thu gọn + hover label, nút mở lại), `studio.spec.js` (tab panel, modal phím tắt, `?`, công cụ timeline, marker), so sánh không có cuộn dọc (`scrollHeight === clientHeight`) và tua thấy cả hai playhead, `library.spec.js` (tổng quan, Bảng/Lưới), `hook-lab.spec.js` (kéo thả, thứ tự), favicon có trong `<head>`.
- Ảnh: ma trận `screenshots.spec.js` 1280/1440/1920 × sáng/tối × vi/ko/en cho mọi màn đổi; tự xem ảnh, sửa trước khi báo xong.
- `a11y.spec.js` (axe): 0 lỗi serious/critical với màu mới (nhất là nút chính, chữ link). `perf.spec.js`: timeline Studio vẫn ~60 fps khi chạy riêng.
- `npm test`, `npm run lint`, `npm run golden:update` → `git status fixtures/` sạch.
- Chạy thật `npm run dev` với JEM Batch02 (như ảnh của Trace): dựng thử cắt/trim/sub trong Studio, so sánh B1|B2.
- Đóng: `docs/STATUS.md` (F13 đã làm, cách kiểm tra, nợ), `CHANGELOG.md`, merge khi Trace duyệt.
