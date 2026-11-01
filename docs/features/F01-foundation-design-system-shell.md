# F01 · Nền tảng repo + Design system + Shell (gom: theme, display mode, i18n, router, layout)

## Mục tiêu
Dựng xương sống web để mọi feature sau chỉ việc cắm màn hình vào. Xong F01 là mở app thấy khung chuyên nghiệp: sidebar, top bar, inspector, đổi sáng/tối, đổi VI/KO/EN, đổi Glass/Clean/Solid, các màn hình là trang trống có empty state.

## Làm
- **Bước 0 · Chọn hướng thể hiện** (dùng skill `frontend-design` + `docs/03`): dựng nhanh 2–3 phương án cho cùng một màn mẫu (Thư viện có dữ liệu thật Gold Digger) trong `web/src/screens/_explore/`, cùng màu trắng/xanh/đen và Liquid Glass nhưng khác cách thể hiện (mật độ, độ dày kính, cách dùng chữ lớn, nền). Chụp màn hình light + dark, **dừng cho user chọn**. Ghi lựa chọn vào `docs/03` mục "Hướng thể hiện đã chốt" + ảnh vào `docs/design-refs/`, rồi xóa `_explore/`.
- `git init`, `.gitignore` (đã có), commit đầu tiên "chore: spec".
- Repo theo cây thư mục `docs/01` (tạo cả `server/` rỗng với `index.js` trả `/api/health` để `npm run dev` chạy cả hai).
- `package.json` gốc: `dev` (concurrently server + vite), `test`, `e2e`, `lint` (eslint + stylelint).
- Token SCSS đủ theo `docs/03` (màu, chữ, khoảng cách, bo, bóng, motion, glass), theme light/dark (`[data-theme]`), display mode (`[data-display=glass|clean|solid]`), `prefers-color-scheme`, `prefers-reduced-motion`, `prefers-reduced-transparency`.
- Nền mesh động phía sau kính.
- `lib/i18n.js` + `i18n/{vi,ko,en}.json` (đủ key cho shell + tên 7 màn hình), đổi không reload, lưu lựa chọn.
- `lib/theme.js`, `router.js` (hash), `state/store.js` (pub/sub nhỏ).
- Shell: sidebar (thu gọn được, `[`), top bar (breadcrumb, nút theme, chọn ngôn ngữ, chỗ cho chấm trạng thái + badge Claude), inspector (đóng mở `]`), vùng làm việc.
- Bộ component cơ bản: Button, Field, Select, Segmented, Toggle, Slider, Tabs, Badge, Tooltip, Skeleton, Empty state, Kbd, Toast (chỉ UI). Trang `#/dev/components` để xem tất cả component ở mọi theme (dùng cho Playwright).
- Font: Geist + Geist Mono + Pretendard (tự host trong `web/public/fonts`, không gọi CDN lúc chạy).

## Không làm
Gọi API thật, logic nghiệp vụ.

## Nghiệm thu
- [ ] `npm run dev` mở được app; `#/dev/components` hiện đủ component.
- [ ] Đổi theme / ngôn ngữ / display mode tức thì, lưu sau reload.
- [ ] Playwright chụp shell + trang components ở 1280/1440/1920 × light/dark × vi/ko/en × glass/solid; không vỡ layout, chữ Hàn hiển thị đúng font.
- [ ] Checklist chống AI slop trong `docs/03` đạt.
