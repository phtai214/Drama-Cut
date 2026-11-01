# 03 · Design system (Liquid Glass, trắng / xanh / đen)

> Tài liệu này **ưu tiên hơn** skill `frontend-design` khi hai bên mâu thuẫn. Skill dùng để nâng chất lượng thể hiện, nhưng font, màu, lưới, tính nhất quán giữa các màn do file này quyết định. Hướng thể hiện được chốt một lần ở F01 (mục "Hướng thể hiện đã chốt" cuối file) và dùng lại cho mọi feature.

Mục tiêu: chuyên nghiệp, sạch, nhiều chuyển động mượt, giống phần mềm Apple. **Kính cho lớp khung và lớp nổi, nền đặc cho nội dung dày** (bảng, timeline, player).

## Màu (token, `styles/tokens/_color.scss`)
| Token | Light | Dark | Dùng cho |
|---|---|---|---|
| `--bg` | #F6F8FB | #0B0F19 | nền ứng dụng (phía sau mesh) |
| `--surface` | #FFFFFF | #111827 | nền đặc của bảng/timeline/player |
| `--surface-2` | #F1F4F9 | #161E2E | hàng xen kẽ, ô nhập |
| `--text` | #0B0F19 | #F3F5F9 | chữ chính |
| `--text-2` | #4B5565 | #A3ACBD | chữ phụ (đủ tương phản 4.5:1) |
| `--line` | #E5E9F0 | rgba(255,255,255,.08) | viền |
| `--accent` | #2563EB | #3B82F6 | màu nhấn duy nhất |
| `--accent-press` | #1D4ED8 | #2563EB | |
| `--ok` / `--warn` / `--err` | #16A34A / #D97706 / #DC2626 | tương tự sáng hơn | chỉ trạng thái |
| Màu tập (timeline) | 10 sắc độ lạnh đã kiểm tương phản, tập ≥11 lặp vòng | | |
| Loại hook | A = `--accent`, B = #0EA5E9, C = sọc chéo xám | | |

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
Lucide, nét 1.5px, cỡ 16/20. Không emoji.

## Đa ngôn ngữ
- `vi.json` (mặc định), `ko.json`, `en.json`, key dạng `wizard.step2.bodyRange`. Đổi ngay không reload. Thiếu key → fallback `en` và log cảnh báo trong dev.
- Định dạng số/thời gian theo locale. Thuật ngữ nghiệp vụ giữ nguyên tiếng Anh nếu team dùng vậy: Hook, Body, Pay Off, Scenario, EDL, SRT.
- Test: chuỗi tiếng Hàn và tiếng Việt dài không vỡ layout.

## Thành phần (component) cần có
Button (primary/secondary/ghost/danger, có loading), Field (text/number/time mm:ss), Select, Segmented control, Toggle, Slider, **RangeDual trên dải thumbnail**, **Donut A:B:C** kéo được, Table (sort, chọn hàng, sticky header, mật độ), Tabs, Badge (loại A/B/C, trạng thái), Tooltip, Toast, Modal, **Command palette**, Skeleton, Empty state (hình minh họa line-art đơn sắc xanh, không ảnh stock), Progress (dòng + vòng), Timeline track, Player controls, Kbd (phím tắt).

## Chống AI slop: checklist trước khi báo xong mỗi màn
- [ ] Căn trái, phân cấp rõ, lưới 8pt, không có khối căn giữa vô nghĩa.
- [ ] Chỉ một màu nhấn; không gradient tím/hồng; không emoji.
- [ ] Dữ liệu thật (fixtures Gold Digger), không lorem ipsum.
- [ ] Trạng thái rỗng, đang tải (skeleton), lỗi đều được thiết kế.
- [ ] Light + dark + 3 ngôn ngữ + 3 chế độ hiển thị đều ổn ở 1280/1440/1920.
- [ ] Bàn phím dùng được (focus ring rõ, tab đúng thứ tự).


## Hướng thể hiện đã chốt
(F01 điền: tên hướng, 3 ảnh chụp tham chiếu trong `docs/design-refs/`, các quyết định khác biệt so với mặc định. Mọi feature sau tuân theo.)
