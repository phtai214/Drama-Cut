# STATUS

| Feature | Trạng thái | Ghi chú |
|---|---|---|
| F01 Nền tảng + design system + shell | ✅ xong, đã merge vào main 01/11/2026 | Hướng "Sổ dựng". Xem chi tiết bên dưới. |
| F02 Server + Cài đặt + env | ⬜ | |
| F03 Builder EDL/SRT + validator | ⬜ | |
| F04 Quét series + Thư viện | ⬜ | |
| F05 Wizard + job.json | ⬜ | |
| F06 Pipeline phân tích + Hàng đợi | ⬜ | |
| F07 Claude runner (JOB mode) | ⬜ | |
| F08 Studio xem | ⬜ | |
| F09 Studio chỉnh + QA + Xuất | ⬜ | |
| F10 Hook Lab | ⬜ | |
| F11 Báo cáo + đặt tên + quét ngược | ⬜ | |
| F12 Hoàn thiện + đóng gói | ⬜ | |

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

## Nợ kỹ thuật
(ghi ở đây, không tự mở rộng phạm vi)
- **F02**: lựa chọn giao diện đang lưu `localStorage` (`state/prefs.js`), cần chuyển sang `/api/settings`. Thanh trượt độ trong suốt (blur 12–32px), mật độ `compact` (token đã có `data-density`), giảm chuyển động (`data-motion`) chưa có UI.
- **F02**: badge Claude và phần chỉ tiêu ở cuối sidebar đang là chỗ trống tĩnh.
- **F06**: chấm trạng thái job trên top bar chưa nối SSE.
- **F12**: ô tìm ⌘K chỉ giữ chỗ (chưa có command palette); bảng phím tắt `?` chưa có.
- Component trong `docs/03` chưa làm ở F01 (thuộc feature dùng chúng): RangeDual, Donut A:B:C, Table, Modal, Command palette, Progress, Timeline track, Player controls.
- Ma trận ảnh chỉ chụp Kính và Đặc theo spec F01; chế độ Trong chưa có ảnh.
- Kính/Trong/Đặc chỉ áp cho khung và lớp nổi; tấm nội dung luôn đặc (user chọn giữ, 01/11/2026).
- Tooltip làm bằng CSS (`data-tip`), hướng hiển thị chọn tay (`data-tip-side`), chưa tự lật khi sát mép màn.
