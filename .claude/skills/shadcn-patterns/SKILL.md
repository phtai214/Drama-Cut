---
name: shadcn-patterns
description: Cấu trúc và quy tắc component của shadcn/ui, chuyển sang JS thuần + SCSS cho DramaCut Studio (không React, không Tailwind). Dùng khi làm bảng dữ liệu, thanh lọc, badge, empty state, hover card, menu, form, inspector, hoặc khi user nhắc tới shadcn.
---

# shadcn/ui patterns cho DramaCut (JS thuần + SCSS)

shadcn/ui (MIT, github.com/shadcn-ui/ui) là bộ component React + Tailwind + Radix. Dự án này **không dùng React/Tailwind** (CLAUDE.md, phần Stack), nên **không chạy `npx shadcn`** và không tạo `components.json`. Ta chỉ mượn những thứ làm shadcn gọn và dễ đọc: cách chia một component thành nhiều phần nhỏ, tên các biến thể, quy tắc khoảng cách. Phần thể hiện viết lại bằng `h()` (`web/src/lib/dom.js`) và SCSS dùng token có sẵn.

Thứ tự ưu tiên khi mâu thuẫn: `docs/03-DESIGN-SYSTEM.md` (hướng "Sổ dựng") > skill này > `frontend-design`. Màu vẫn theo token của ta (một màu nhấn `--accent`, màu trạng thái chỉ cho trạng thái), không theo màu mặc định của shadcn.

## Nguyên tắc
1. **Dùng component có sẵn trước** (`web/src/components/ui/`). Chưa có thì làm thành component dùng chung, không viết markup riêng trong màn hình.
2. **Ghép, không viết lại.** Màn danh sách = Toolbar + DataTable + Inspector. Inspector = InspectorHeader + Section + ItemList + Footer.
3. **Có biến thể thì dùng biến thể** (`variant`, `size`) trước khi viết style riêng.
4. **Chỉ dùng màu theo vai trò** (`--text-2`, `--surface-2`, `--line`, `--accent`, `--warn`), không dùng mã màu thô, không tự viết đè cho dark (theme tự đổi token).

## Quy tắc style (SCSS)
- Bố cục: `display:flex/grid` + `gap`, không dùng margin giữa các phần tử anh em.
- Ô vuông dùng `inline-size` = `block-size` một token. Chữ dài dùng mixin `truncate` (ellipsis), có `title` đầy đủ.
- Không tự đặt `z-index` cho lớp nổi: dùng `lib/popover.js` (đã có).
- Icon trong nút: chỉ truyền `icon:` cho `button()`, component tự lo cỡ (16px). Không thêm class cỡ cho icon.
- Trạng thái dùng `data-*` / `aria-*`, không đổi class tay: `aria-selected`, `aria-invalid` + `data-invalid`, `data-state="open|closed"`, `aria-sort`.

## Cấu trúc component (tên shadcn → bản của ta)
| shadcn | DramaCut | Ghi chú |
|---|---|---|
| Button (default/secondary/outline/ghost/destructive) | `button({variant: primary/secondary/ghost/danger})` | đang tải: `loading:true` (spinner + disabled) |
| Badge (default/secondary/outline/destructive) | `badge({tone})` | thêm `outline` cho tag trung tính (original/supplied) |
| Data Table | `ui/data-table.js` | header dính, `aria-sort`, chọn hàng, ↑↓/Enter, mật độ |
| DataTableColumnHeader | nút ở header: nhãn + mũi tên sort | bấm đổi asc → desc → bỏ |
| DataTableToolbar | `ui/table-toolbar.js` | ô tìm (InputGroup có icon) + faceted filter + nút "Xóa lọc" khi đang lọc |
| DataTableFacetedFilter | nút viền "Loại" → popover checkbox **có số đếm** | giá trị đang chọn hiện badge ngay trên nút |
| Item / ItemGroup | `ui/item.js` | hàng gồm media · tiêu đề · mô tả · phần cuối căn phải, dùng trong inspector |
| Empty (Header/Media/Title/Description/Content) | `emptyState()` | giữ đúng thứ tự các phần |
| Alert | `ui/alert.js` | khối cảnh báo nhiều dòng (vd. "4 tập cần chú ý"), tone warn/err |
| HoverCard | `ui/hover-card.js` | rê chuột vào đoạn thước tập → thumbnail + label + thời lượng + fps |
| Progress | `ui/progress.js` | thanh mảnh 4px, số x/y mono bên phải |
| Skeleton | `skeleton()` | hình khớp layout thật (hàng bảng, thước tập) |
| Tooltip | `data-tip` | chỉ cho nút icon / chữ bị cắt |
| DropdownMenu | `menuSelect()` / popover | sort, thao tác hàng |
| ToggleGroup | `segmented()` | 2–5 lựa chọn |
| Field / FieldGroup / FieldDescription | `field()` | lỗi: `data-invalid` trên field, `aria-invalid` trên ô nhập |
| Separator | `.sep` | thay `<hr>` / viền tự vẽ |
| Kbd | `kbd()` | |

## Mẫu thêm ở F13 (tham chiếu github.com/shadcn-ui/ui, viết lại JS thuần)
| shadcn | DramaCut | Ghi chú |
|---|---|---|
| Tabs (TabsList/Trigger/Content) | `ui/tabs.js` trong panel phải Studio | gạch chân 2px `--accent`, ←/→ đổi tab, nội dung giữ khi đổi |
| Sidebar (collapsible="icon") | `shell/sidebar.js` + `sidebar-rail.js` | thu gọn = rail viên kính nổi; nhãn mục hiện bằng viên ngang khi rê, không dùng tooltip thường |
| Card + Kanban column | `hook-lab/board.js`, `hook-card.js` | cột nền `--surface-2`, thẻ phẳng `--surface` viền `--line`, header: chấm trạng thái + tên + số đếm |
| ToggleGroup | `segmented()` | Bảng \| Lưới, Cạnh nhau \| Chồng, công cụ Chọn/Dao/Trim |
| KbdGroup | `kbd([...])` | chỉ trong modal phím tắt, ⌘K, menu; không rải trên màn |
| Stat card (dashboard-01 "SectionCards") | `library/library-overview.js` | nhãn 12px `--text-2`, số 24px mono, dòng phụ xu hướng; không bóng, một hàng kẻ dọc |
| Toolbar | `studio/timeline-toolbar.js` | nhóm nút icon 28px, ngăn bằng `.sep` dọc |
| DataTableFacetedFilter icon | `table-toolbar` `icon` theo bộ lọc | mỗi bộ lọc một icon riêng, không lặp `SlidersHorizontal` |

Icon: shadcn dùng **Lucide** nét 2px; ta dùng đúng bộ đó (`lib/icons.js`), mỗi icon chỉ một nghĩa trong cả app.

## Bảng dữ liệu
- Cột đầu là cột nhận diện (thumbnail nhỏ + tên + dòng phụ `--text-2`). Số, timecode, fps căn phải bằng Geist Mono.
- Ô trống hiện `–` màu `--text-2`, không để rỗng.
- Cảnh báo trong ô: icon `TriangleAlert` 14px + chữ `--warn`. Ô có lỗi tô nền `--warn-soft` đúng ô đó, không tô cả hàng.
- Thanh công cụ một hàng: tìm → các bộ lọc → (khoảng trống) → sắp xếp → nút chính. Đang lọc thì có nút "Xóa lọc" và số kết quả "3 / 4".
- Có trạng thái đang tải (skeleton), không có dữ liệu (Empty), lọc không ra kết quả (Empty nhỏ + Xóa lọc), lỗi (Alert).

## Inspector (kiểu Sheet của shadcn, cố định bên phải)
Header (tiêu đề 20px + mô tả mono) → các Section (nhãn 12px `--text-2` + số đếm bên phải) → ItemGroup → Footer có nút chính rộng hết panel.

## Không làm
- Không cài `shadcn`, `tailwindcss`, `react`, `@radix-ui/*`, `class-variance-authority`.
- Không chép nguyên file `.tsx` của shadcn. Chỉ lấy cấu trúc và cách đặt tên.
- Không dùng Card bo tròn cho danh sách (hướng Sổ dựng: danh sách là bảng).
