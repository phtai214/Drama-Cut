# DramaCut Studio

Tool chạy trên máy Mac giúp editor HypeReels cắt creative UA cho phim ngắn nhiều tập: chọn phim, chọn tập, ra
**Premiere XML + SRT** dựng thẳng trong Premiere, báo cáo scenario, brief hook AI, đặt tên video export.
Phân tích bằng ffmpeg + Whisper + Claude Code (tài khoản Claude của bạn, không cần API key). Video gốc chỉ đọc, không upload đi đâu.

---

## Bắt đầu nhanh (người mới, khoảng 15 phút)

### 1. Cài công cụ (một lần)
**Cách dễ nhất:** double-click file **`CaiDat.command`** trong thư mục này. Nó cài Homebrew, Node, ffmpeg, Whisper,
Claude Code và tải model Whisper (~1.6 GB). Khi Terminal hỏi mật khẩu: gõ mật khẩu máy Mac rồi Enter (lúc gõ không hiện ký tự, bình thường).

> macOS chặn file tải về? Chuột phải vào file → **Open** → **Open** (chỉ lần đầu).

**Hoặc cài tay** trong Terminal (Cmd + Space → gõ "Terminal"):

```bash
brew install node ffmpeg whisper-cpp
```

```bash
npm install -g @anthropic-ai/claude-code
```

```bash
bash scripts/setup.sh --model
```

Tùy chọn, chỉ để dùng nút **Bản kiểm** (render 540p có sub burn):

```bash
brew install ffmpeg-full
```

### 2. Đăng nhập Claude (một lần)

```bash
claude
```

Trình duyệt mở trang đăng nhập → chọn tài khoản Claude Team của công ty → quay lại Terminal gõ `/exit`.

### 3. Mở app
Double-click **`DramaCut.command`**. Cửa sổ Terminal hiện bảng kiểm tra máy, lần đầu cài thư viện + build giao diện
(1–2 phút), rồi tự mở trình duyệt ở **http://127.0.0.1:4317**.

- Giữ cửa sổ Terminal đó mở khi dùng app. **Đóng cửa sổ = tắt app.**
- Bảng kiểm tra có dòng ✗: chạy lệnh ghi sau dấu → rồi mở lại. Màn **Cài đặt › Công cụ** trong app cũng có hướng dẫn từng mục.
- Kiểm tra máy bất cứ lúc nào: `npm run doctor`.

### 4. Luồng đầu tiên (ví dụ: Mistaken for a Gold Digger)
1. **Thư viện** → **Thêm series** (phím `N`): gõ tên phim, chọn folder video (tool gợi ý folder trong `~/Downloads`), số video (4) → **Thêm & quét**.
2. **Tạo output**: kiểm tra bảng ghép tập ↔ SRT → kéo khoảng tập **Body** và **Hook trả phí** → số video, tỉ lệ A:B:C, độ dài body → **Phân tích & tạo output**.
3. **Hàng đợi**: xem từng tập Đo → Frame → Thoại → Claude. Xong có thông báo macOS + nút **Mở Studio**.
4. **Studio**: xem/sửa timeline (`B` cắt, `Delete` xóa, kéo mép bám điểm đổi shot), **Bản kiểm** để xem bản có sub, **Xuất** ra `~/Downloads/claude_output/GD_BatchNN/`.
5. Trong Premiere: **File › Import** file `GD_All.xml` (mỗi body một bin).
6. **Hook Lab**: brief hook AI (loại C), copy prompt, xuất ảnh tham chiếu.
7. **Báo cáo**: copy cột Scenario, **Đặt tên export** cho video đã render, **Quét ngược** video export để nhận diện scenario.

### Phím tắt
`⌘K` bảng lệnh (gõ "tạo output jared", "mở batch 03", "tối", "copy scenario"…) · `?` bảng phím tắt đầy đủ ·
`⌘1–7` chuyển màn · `[` / `]` thu gọn sidebar / inspector.

### Gặp sự cố
| Hiện tượng | Cách xử lý |
|---|---|
| "Không kết nối được server" | Cửa sổ Terminal của `DramaCut.command` đã bị đóng: double-click lại file đó. |
| Hàng đợi báo Claude chưa đăng nhập | Chạy `claude auth login` trong Terminal rồi bấm **Chạy lại** ở Hàng đợi. |
| Studio báo trình duyệt không phát được video | File gốc là HEVC/H.265: bấm **Bản kiểm** để dựng bản H.264 xem được. |
| Bản kiểm báo cần libass | `brew install ffmpeg-full` rồi thử lại. |
| Premiere lỗi khi import XML | Thư mục xuất có emoji/chữ Hàn: đổi thư mục xuất trong **Cài đặt › Xuất** sang tên không dấu. |
| Mở `DramaCut.command` báo "Chưa có Node.js" | Chạy `CaiDat.command` trước. |

---

## Cho người phát triển
```bash
npm run dev        # server :4317 + web Vite :5173 (tự nạp lại khi sửa code)
npm test           # unit test (Vitest)
npm run e2e        # Playwright: chức năng, a11y (axe), ảnh ma trận, đo FPS
npm run lint
npm run golden:update   # đối chiếu builder với bản Python tham chiếu
```
Tài liệu: `CLAUDE.md` (quy tắc), `docs/00–04` (spec), `docs/features/` (F01–F12), `docs/STATUS.md` (tiến độ, nợ kỹ thuật),
`docs/SETUP-GUIDE.md` (cài công cụ phát triển, plugin agent-skills, codegraph), `docs/PROMPTS.md`.
