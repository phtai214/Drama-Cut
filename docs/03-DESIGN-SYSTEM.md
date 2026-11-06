# 03 · Design system (Liquid Glass, trắng #FFFFFF / xanh #0297DE / hồng #D83995)

> Tài liệu này **ưu tiên hơn** skill `frontend-design` khi hai bên mâu thuẫn. Skill dùng để nâng chất lượng thể hiện, nhưng font, màu, lưới, tính nhất quán giữa các màn do file này quyết định. Hướng thể hiện được chốt một lần ở F01 (mục "Hướng thể hiện đã chốt" cuối file) và dùng lại cho mọi feature.

Mục tiêu: chuyên nghiệp, sạch, nhiều chuyển động mượt, giống phần mềm Apple. **Kính cho lớp khung và lớp nổi, nền đặc cho nội dung dày** (bảng, timeline, player).

## Màu (token, `styles/tokens/_color.scss`)
| Token | Light | Dark | Dùng cho |
|---|---|---|---|
| `--bg` | #FFFFFF (F13) | #0B0F19 | nền ứng dụng (phía sau mesh) |
| `--surface` | #FFFFFF | #111827 | nền đặc của bảng/timeline/player |
| `--surface-2` | #F1F4F9 | #161E2E | hàng xen kẽ, ô nhập |
| `--text` | #0B0F19 | #F3F5F9 | chữ chính |
| `--text-2` | #4B5565 | #A3ACBD | chữ phụ (đủ tương phản 4.5:1) |
| `--line` | #E5E9F0 | rgba(255,255,255,.08) | viền |
| `--accent` | #0297DE | #2BAEEC | màu nhấn chính (F13): viền chọn, focus, icon, vùng lớn |
| `--accent-fill` / `--accent-text` | #0279B5 / #0277B3 | #0297DE / #5CC3F2 | nền có chữ trắng (nút chính) và chữ/link nhỏ, đủ 4.5:1 |
| `--accent-2` | #D83995 | #F06AB4 | màu phụ chỉ tô điểm (chấm, vạch, chỉ tiêu đủ, bong bóng pet); không làm nút chính |
| `--accent-press` | #0268A0 | #0297DE | |
| `--ok` / `--warn` / `--err` | #16A34A / #D97706 / #DC2626 | tương tự sáng hơn | chỉ trạng thái; chữ dùng `--ok-text` #15803D / `--warn-text` #B45309 (đủ 4.5:1, F12) |
| Màu tập (timeline) | 10 màu nhãn kiểu Premiere, đủ sắc, dịu: slate #56657D, sand #E2C98A, plum #8A4C8E, sage #A9C79B, teal #28837F, rose #E6A6B6, olive #767B38, lavender #B9AEE0, forest #44774F, caramel #D8B08C; tập liền nhau xen kẽ đậm/nhạt; mỗi màu có `--ep-inkN` (chữ trắng/tối). Không dùng xanh dương/magenta (của hook) và đỏ/xanh lá/cam rực (trạng thái). Tập ≥11 lặp vòng. Trace chốt 03/11/2026 (thay 10 sắc độ lạnh khó phân biệt) | | |
| Loại hook | Màu tín hiệu rực nhất màn: A = `--hook-a` #0297DE (= accent), B = `--hook-b` #D83995 (= accent-2, dark #F06AB4), C = sọc chéo đậm `--hatch-ink` | | |
| Thanh cuộn | `--scroll-thumb` / `--scroll-thumb-hover`, `scrollbar-width: thin` cho mọi vùng cuộn (`base/_scrollbar.scss`) | | |

## Liquid Glass (`_glass.scss`)
```scss
--glass-bg: rgba(255,255,255,.62);        // dark: rgba(17,24,39,.55)
--glass-blur: 24px;                       // slider Cài đặt map 0–100% → 12–32px
--glass-sat: 170%;
--glass-border: rgba(255,255,255,.70);    // dark: rgba(255,255,255,.10)
--glass-shadow: 0 8px 32px rgba(15,23,42,.10);
.glass { background: var(--glass-bg); backdrop-filter: blur(var(--glass-blur)) saturate(var(--glass-sat));
  border: 1px solid var(--glass-border); box-shadow: var(--glass-shadow), inset 0 1px 0 rgba(255,255,255,.8); border-radius: var(--r-lg); }
```
- **Nơi dùng kính**: sidebar, top bar, inspector, command palette, modal, toast, thanh điều khiển nổi trên player, thẻ phim, thẻ hook.
- **Nền đặc**: bảng, timeline, sóng âm, khung player, ruột ô nhập.
- **Nền phía sau kính**: gradient mesh xanh nhạt chuyển động rất chậm (30–60s/vòng). Ở thư viện và trong phim đang chọn, nền = poster phim làm mờ 60px, độ sáng giảm.
- **Hiệu ứng liquid**: dải sáng phản chiếu đi theo con trỏ (CSS var `--mx/--my` + radial-gradient), viền sáng mép trên, bấm thì phồng lò xo nhẹ (scale 1.02 → 1). Khúc xạ SVG (`feDisplacementMap`) chỉ cho logo và nút chính, có fallback.
- **Chế độ hiển thị** (Cài đặt): `glass` (mặc định) · `clean` (blur 12px, bg .80) · `solid` (không blur). Tôn trọng `prefers-reduced-transparency` → tự `solid`. Công tắc "Giảm độ trong suốt".
- Không chồng quá 2 lớp kính. Không đặt kính trên video đang phát.

## Chữ (`_type.scss`)
- UI: **Geist** (không dùng Inter/Roboto/Arial/font hệ thống theo skill frontend-design), tiếng Hàn: **Pretendard** (fallback Noto Sans KR), tiếng Việt kiểm tra đủ dấu. Số/timecode: **Geist Mono**, `font-variant-numeric: tabular-nums`. Tự host font trong `web/public/fonts/` (bản quyền OFL).
- Thang: 12 / 13 / 14 (thân) / 16 / 20 / 24 / 32. Weight 400/500/600. Line-height 1.45 thân, 1.2 tiêu đề. Letter-spacing tiêu đề -0.01em.

## Khoảng cách, bo, bóng
- Lưới 8pt: 4, 8, 12, 16, 24, 32, 48. Mật độ `compact` giảm 1 bậc padding hàng/bảng.
- Bo: `--r-sm 8px` (nút, ô) · `--r-md 12px` (thẻ) · `--r-lg 16px` (panel kính) · `--r-xl 24px` (modal).
- Bóng: rất nhẹ, 2 mức. Không bóng đậm.

## Motion (`_motion.scss` + `lib/motion.js`)
| Token | Giá trị | Dùng |
|---|---|---|
| `--d-fast` | 150ms | hover, nhấn |
| `--d-base` | 240ms | panel, tab, toast |
| `--d-slow` | 400ms | chuyển màn, wizard |
| `--ease-out` | cubic-bezier(.2,.8,.2,1) | mặc định |
| spring | stiffness 300, damping 26 (Motion) | phồng kính, kéo thả |
- Chuyển bước wizard: trượt ngang 24px + fade. Thẻ xuất hiện so le 40ms/thẻ. Timeline "vẽ" trái → phải 600ms khi load. Số đếm tăng dần. Thanh tiến độ có dải sáng chạy qua. Nút nhấn scale .98. Đổi theme: màu chuyển 200ms.
- `prefers-reduced-motion` → chỉ fade 100ms, tắt mesh động, tắt dải sáng.

## Icon
Lucide (bộ icon shadcn dùng), nét 2px kiểu shadcn (F13), cỡ 16/20. Mỗi icon một nghĩa trong cả app, bộ lọc mỗi cái một icon. Không emoji.

## Đa ngôn ngữ
- `vi.json` (mặc định), `ko.json`, `en.json`, key dạng `wizard.step2.bodyRange`. Đổi ngay không reload. Thiếu key → fallback `en` và log cảnh báo trong dev.
- Định dạng số/thời gian theo locale. Thuật ngữ nghiệp vụ giữ nguyên tiếng Anh nếu team dùng vậy: Hook, Body, Pay Off, Scenario, EDL, SRT.
- Test: chuỗi tiếng Hàn và tiếng Việt dài không vỡ layout.

## Thành phần (component) cần có
Button (primary/secondary/ghost/danger, có loading), Field (text/number/time mm:ss), Select, Segmented control, Toggle, Slider, **RangeDual trên dải thumbnail**, **Donut A:B:C** kéo được, Table (sort, chọn hàng, sticky header, mật độ), Tabs, Badge (loại A/B/C, trạng thái), Tooltip, Toast, Modal, **Command palette**, Skeleton, Empty state (hình minh họa line-art đơn sắc xanh, không ảnh stock), Progress (dòng + vòng), Timeline track, Player controls, Kbd (phím tắt).

## Chống AI slop: checklist trước khi báo xong mỗi màn
- [ ] Căn trái, phân cấp rõ, lưới 8pt, không có khối căn giữa vô nghĩa.
- [ ] Một màu nhấn + màu phụ chỉ tô điểm; không gradient tím/hồng; không emoji.
- [ ] Dữ liệu thật (fixtures Gold Digger), không lorem ipsum.
- [ ] Trạng thái rỗng, đang tải (skeleton), lỗi đều được thiết kế.
- [ ] Light + dark + 3 ngôn ngữ + 3 chế độ hiển thị đều ổn ở 1280/1440/1920.
- [ ] Bàn phím dùng được (focus ring rõ, tab đúng thứ tự).


## Hướng thể hiện đã chốt
**"Sổ dựng" (Ledger)**, user chọn ở F01 Bước 0 (01/11/2026) trong 3 phương án (Bàn dựng dày đặc / Kính nổi poster / Sổ dựng).

Ảnh tham chiếu: `docs/design-refs/f01-direction-ledger-light.png`, `…-dark.png` (1440), `…-1920.png`.

Quyết định áp cho mọi màn:
- **Kính chỉ ở khung**: sidebar, top bar, inspector là kính gắn sát mép (không bo, không bóng, chỉ một đường viền mảnh `--glass-border` ngăn cách). Vùng làm việc là **một tấm nền đặc `--surface`** chạy hết chiều cao, không chia thành nhiều thẻ.
- **Bảng là hình thức chính** cho danh sách: hàng cao 48–56px, chỉ kẻ ngang `--line`, header chữ 12px `--text-2` dính trên, số căn phải bằng Geist Mono. Hàng đang chọn: nền `--accent-soft` + vạch 2px `--accent` bên trái.
- **Sidebar**: rộng 224px, mục đang chọn là "viên" `--surface` có bóng rất nhẹ, icon mục đó màu `--accent`; số phím tắt `⌘1..7` mờ bên phải.
- **Top bar** cao 48px: breadcrumb trái, ô tìm ⌘K có viền, chấm trạng thái + "Claude", nút icon 30px (theme, ngôn ngữ, đóng/mở inspector).
- **Tiêu đề màn** 24px/600 kèm số đếm mono nhỏ bên cạnh; nút lọc là nút viền, một nút chính `--accent` ở cuối hàng.
- **Inspector** 380px: tiêu đề 20px, mục con là chữ 12px `--text-2` (không viết hoa), danh sách kẻ ngang, nút chính rộng hết panel ở cuối.
- **Điểm nhấn duy nhất của hướng này: thước thời lượng tập** (mỗi tập rộng theo độ dài thật, tô bằng 10 màu nhãn `--ep0…--ep9` (đổi 03/11/2026, xem bảng Màu), nhánh phụ gạch chéo xám, mốc cảnh báo là vạch mảnh `--warn` có nhãn). Thước này là tiền thân của timeline Studio (F08), dùng lại cùng bảng màu.
- Cảnh báo trong danh sách: icon `TriangleAlert` 14px + chữ màu `--warn` căn phải; trạng thái loại bỏ dùng `--text-2`.
- Loại hook: ô vuông 22px bo 6px, A nền `--hook-a`, B nền `--hook-b` (magenta), C sọc chéo đậm.
- Không dùng thẻ poster lớn, không panel nổi tách mép, không chữ tiêu đề > 24px trong màn làm việc (32px chỉ dành cho màn trống/màn chào).

## Hoàn thiện F12 (05/11/2026)
- Teal / olive của màu tập tối đi 3–5% (#2A8A86 → #28837F, #7A7F3A → #767B38) để chữ trắng 11px trên nhãn tập đạt 4.5:1; mắt không thấy khác.
- Liquid: `lib/liquid.js` đặt `--mx/--my` cho mọi phần tử `[data-liquid]` (khung + kính nổi); kính nổi có lớp `--liquid-hi` theo con trỏ trong mixin `glass-float`; logo và ánh trên nút chính dùng filter SVG `#dc-refract`. Tắt ở Đặc, giảm chuyển động, và khi cửa sổ không được chọn (`:root[data-idle]` dừng mesh).
- Popover mở trong modal / palette dùng nền đặc (không chồng 3 lớp kính). Thanh điều khiển player nằm dưới khung video (không kính trên video đang phát).
- Command palette: mẫu shadcn CommandDialog, đặt ở 16vh, rộng 640px, `--r-xl`, nhóm có tiêu đề 12px `--text-2`, dòng chọn `--accent-soft` + vạch 2px `--accent` (như hàng bảng), chân có gợi ý phím mono.

## Làm mới F13 (06/11/2026)
- Bộ màu #FFFFFF / #0297DE / #D83995 (bảng Màu ở trên). Chữ trắng trên #0297DE chỉ ~3:1 nên nút chính dùng `--accent-fill`.
- **Sidebar**: bỏ số `⌘1..7` (phím vẫn chạy, có trong `?` và ⌘K). Thu gọn = **rail viên kính nổi** tách mép, mục chọn là giọt kính tròn, rê chuột nhãn chảy ra thành viên ngang (goo + spring). Có pet 12 cung hoàng đạo pixel-art tự vẽ chạy trên mục Chỉ tiêu (tắt được ở Cài đặt).
- **Studio**: phím tắt chỉ trong modal (`?` / nút Phím tắt); panel phải là Tabs Đoạn / Sub / Đánh dấu / Thông tin; thanh công cụ timeline.
- **So sánh B1 | B2**: vừa một màn không cuộn, một thước chung, một playhead.
- **Thư viện**: dải tổng quan + Tiếp tục làm (phá lưới, được phép ở Thư viện) + Bảng | Lưới poster.
- **Hook Lab**: Kanban kiểu Jira (cột nền `--surface-2`, thẻ phẳng, kéo thả FLIP + spring).
