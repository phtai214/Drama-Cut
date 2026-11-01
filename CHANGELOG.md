# Changelog

## F01 · Nền tảng + design system + shell (01/11/2026)
- Chốt hướng thể hiện **"Sổ dựng"** (kính chỉ ở khung, vùng làm việc nền đặc, bảng thẳng cột, thước thời lượng tập là điểm nhấn). Ảnh tham chiếu trong `docs/design-refs/`.
- Repo: `package.json` gốc với `dev` (server + web), `test`, `e2e`, `lint`, `build`. Server Express `127.0.0.1:4317` có `GET /api/health`; Vite proxy `/api`.
- Token SCSS (màu, chữ, khoảng cách, bo, bóng, motion, kính), theme sáng/tối/hệ thống, chế độ hiển thị Kính/Trong/Đặc, tôn trọng `prefers-color-scheme`, `prefers-reduced-motion`, `prefers-reduced-transparency`.
- Font tự host: Geist, Geist Mono, Pretendard (chỉ tải khi có chữ Hàn).
- i18n vi/ko/en đổi ngay không reload, lưu lựa chọn; hash router 7 màn + `#/dev/components`; store pub/sub; phím tắt `[` `]` `⌘1–7`.
- Shell: sidebar (thu gọn được), top bar (breadcrumb, giao diện, ngôn ngữ, chỗ cho trạng thái job và Claude), inspector, nền mesh động.
- Component: Button, Field, Select, Segmented, Toggle, Slider, Tabs, Badge, Tooltip, Skeleton, Empty state (minh họa line-art riêng mỗi màn), Kbd, Toast.
- Test: 18 unit test (Vitest), 7 test hành vi + 72 ô ma trận chụp màn hình (Playwright).
