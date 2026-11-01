# STATUS

| Feature | Trạng thái | Ghi chú |
|---|---|---|
| F01 Nền tảng + design system + shell | ✅ xong, đã merge vào main 01/11/2026 | Hướng "Sổ dựng". Xem chi tiết bên dưới. |
| F02 Server + Cài đặt + env | 🟨 xong trên nhánh `feat/F02`, chờ duyệt | Xem chi tiết bên dưới. |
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

## Nợ kỹ thuật
(ghi ở đây, không tự mở rộng phạm vi)
- **F04**: thêm folder phim vào `settings.knownSeries` khi quét series (F02 chỉ đọc danh sách này để chặn `/api/media`). Mục "Dữ liệu" của Cài đặt (danh sách phim đã biết, xóa cache `.dramacut/` có xác nhận) chưa làm. Chỉ tiêu đang ghi theo tên phim tự gõ, nên nối với id series khi đã có.
- **F11**: số creative đã làm trong chỉ tiêu (sidebar đang hiện `–/4`).
- Chưa dùng `POST /api/system/pick-folder` ở web (F04/F05 dùng khi chọn folder video/SRT).
- **F06**: chấm trạng thái job trên top bar chưa nối SSE.
- **F12**: ô tìm ⌘K chỉ giữ chỗ (chưa có command palette); bảng phím tắt `?` chưa có.
- Component trong `docs/03` chưa làm ở F01 (thuộc feature dùng chúng): RangeDual, Donut A:B:C, Table, Modal, Command palette, Progress, Timeline track, Player controls.
- Ma trận ảnh chỉ chụp Kính và Đặc theo spec F01; chế độ Trong chưa có ảnh.
- Kính/Trong/Đặc chỉ áp cho khung và lớp nổi; tấm nội dung luôn đặc (user chọn giữ, 01/11/2026).
- Tooltip làm bằng CSS (`data-tip`), hướng hiển thị chọn tay (`data-tip-side`), chưa tự lật khi sát mép màn.
