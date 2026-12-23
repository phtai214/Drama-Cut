# DramaCut Studio cho team

Hướng dẫn cho editor dùng app. Người sửa code đọc thêm [README › Cho người phát triển](../README.md#-cho-người-phát-triển).

## Cần có

| | Ghi chú |
|---|---|
| Máy Mac | Apple Silicon hoặc Intel. App chỉ chạy trên macOS. |
| Quyền vào repo GitHub | Nhờ người quản lý repo thêm tài khoản GitHub của bạn. |
| Tài khoản Claude | Gói Pro trở lên. Cắt nhiều phim mỗi ngày thì nên dùng Max hoặc ghế Team, gói Pro dễ hết lượt. Mọi bước phân tích chạy bằng tài khoản của chính bạn, không cần API key. |
| Tài khoản Higgsfield có credit | Chỉ cần cho **Hook Lab** và **Hook AI** (tạo ảnh, video). Không có thì các phần khác vẫn chạy đủ. |
| Tài khoản ChatGPT hoặc Google có Gemini | Chỉ cần cho **Hook AI** (phân tích phim, ý tưởng, kịch bản). Có một trong hai là dùng được. |
| ~5 GB trống | Công cụ + model Whisper ~1,6 GB. |

## Cài lần đầu (~15 phút)

**1. Lấy code.** Mở Terminal, dán lệnh dưới rồi Enter. Dùng `git clone`, **không tải file zip** (zip làm hỏng quyền chạy của các file `.command` và mất tự cập nhật).

```bash
git clone https://github.com/phtai214/Drama-Cut.git ~/DramaCut
```

Máy chưa có git thì macOS tự hỏi cài Command Line Tools: bấm **Install**, xong chạy lại lệnh trên. GitHub hỏi đăng nhập thì đăng nhập bằng tài khoản đã được thêm vào repo.

**2. Cài công cụ.** Mở Finder › thư mục `DramaCut` trong thư mục nhà, double-click **`CaiDat.command`**, chọn **1 (Editor)**. Terminal hỏi mật khẩu thì gõ mật khẩu máy Mac (không hiện ký tự là bình thường).

> macOS chặn file `.command`? Chuột phải › **Open** › **Open** (chỉ lần đầu).

**3. Đăng nhập Claude.** Trong Terminal gõ `claude`, đăng nhập trên trình duyệt, xong gõ `/exit`.

**4. Kết nối Higgsfield** (cho Hook Lab):
1. Mở claude.ai › Settings › Connectors.
2. Tìm **Higgsfield**, bấm Connect và đăng nhập Higgsfield.
3. Trong app, mở Hook Lab bấm **Kiểm tra lại** (có thể chờ vài phút).

**5. Chuẩn bị Hook AI** (trang riêng, bỏ qua nếu không dùng). Trang này dùng tài khoản AI đã đăng nhập trên chính máy của bạn, tách với kết nối Higgsfield ở bước 4:
1. **GPT:** cài Codex CLI bằng `npm install -g @openai/codex`, rồi chạy `codex login`.
2. **Gemini:** cài Antigravity CLI (lệnh `agy`), rồi chạy `agy` để đăng nhập Google.
3. **Higgsfield:** mở app một lần (bước 6) để app tự cài thư viện, rồi mở Terminal trong thư mục `DramaCut` và chạy `npx higgsfield auth login`.
4. **Skill:** không cần làm gì, `DramaCut.command` tự cài và tự cập nhật mỗi lần mở app. Skill cùng tên bạn đã có sẵn hoặc đã sửa thì được giữ nguyên.
5. Tải lại trang Hook AI. Hạn mức và credit hiện ở góc trên bên phải là xong.

**6. Mở app.** Double-click **`DramaCut.command`**. Lần đầu tự cài thư viện và build (1–2 phút) rồi mở `http://127.0.0.1:4317`. Giữ cửa sổ Terminal mở khi dùng: đóng là tắt app.

## Dùng hằng ngày

- Double-click `DramaCut.command`. Mỗi lần mở, app **tự kéo bản mới nhất** từ GitHub (cần mạng; không có mạng thì mở bản đang có).
- Phim để chung trên NAS hoặc Drive: sync về máy rồi chọn folder trong **Thư viện › Thêm series**. Video gốc chỉ được đọc, không bị sửa.
- Job cắt xong, XML + SRT **tự xuất** ra `~/Downloads/claude_output/<MÃ>_BatchNN` (thông báo có nút **Mở folder**; Hàng đợi có nút **Mở folder xuất**). Sửa trong Studio xong thì bấm **Xuất** lại. Không đổi sang đường dẫn có emoji hoặc chữ Hàn: Premiere sẽ lỗi khi import XML.
- Kiểm tra máy bất cứ lúc nào: mở Terminal trong thư mục `DramaCut`, chạy `npm run doctor`.

- **Hook AI** ở thanh bên: từ phim ra ý tưởng, kịch bản, ảnh ref và video hook. Xem [hướng dẫn](HOOK-AI.md). Dự án Hook AI nằm trong trình duyệt của từng máy, không tự chia sẻ cho người khác; dùng **Tải kịch bản** và **Mở kịch bản** để chuyển kịch bản.

## Gặp sự cố

| Hiện tượng | Cách xử lý |
|---|---|
| "Không kết nối được server" | Cửa sổ Terminal của `DramaCut.command` đã bị đóng: double-click lại. |
| "Không kết nối được GitHub, mở bản đang có" | Mất mạng hoặc chưa có quyền repo. App vẫn chạy, chỉ chưa cập nhật. |
| "Có file đang sửa, bỏ qua tự cập nhật" | Có file trong thư mục app bị sửa tay. Nhờ người phát triển xem, hoặc chạy `git checkout .` để bỏ thay đổi. |
| Hàng đợi báo Claude chưa đăng nhập | Chạy `claude auth login` rồi bấm **Chạy lại** ở Hàng đợi. |
| Claude báo hết lượt (usage limit) | Gói Claude đã hết quota trong khung giờ. Chờ reset hoặc nâng gói. |
| Hook Lab báo chưa kết nối Higgsfield | Làm lại bước 4, chờ vài phút rồi bấm **Kiểm tra lại**. |
| Hook AI không hiện hạn mức hoặc credit | Làm lại bước 5 cho tài khoản bị thiếu, rồi tải lại trang. |
| Hook AI ghi "máy này chưa có" cạnh tên skill | Vẫn chạy bình thường bằng hướng dẫn sẵn trong app. Đóng app rồi double-click lại `DramaCut.command`: app tự cài đủ skill vào `~/.codex/skills`. |
| Studio báo "Đang tạo bản xem được…" | File gốc là HEVC/H.265: app tự tạo bản xem H.264, chờ hết % là phát được. Nếu báo lỗi tạo bản xem, bấm **Bản kiểm**. |
| Bản kiểm báo cần libass | `brew install ffmpeg-full` rồi thử lại. |

Muốn tạm tắt tự cập nhật (vd. đang chờ một bản cũ ổn định): mở app bằng lệnh `DRAMACUT_NO_UPDATE=1 ./DramaCut.command`.
