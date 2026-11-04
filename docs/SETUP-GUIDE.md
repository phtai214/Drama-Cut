# Hướng dẫn build DramaCut Studio bằng Claude Code (từng bước)

Repo nằm ở **`~/Desktop/dramacut-studio`**.

> **Cách làm khuyên dùng: tab Code trong app Claude** (xem Phần D0 và `docs/PROMPTS.md`). Phần A–C (cài đặt) đã xong nếu anh chạy `CaiDat.command` thành công. Các lệnh `$` dưới đây chỉ cần khi sửa sự cố, gõ trong app **Terminal** (Cmd + Space → gõ "Terminal").
Ký hiệu: dòng bắt đầu bằng `$` là lệnh Terminal (không gõ ký tự `$`), dòng bắt đầu bằng `/` là lệnh gõ **bên trong** Claude Code.

---

## Phần A · Cài công cụ (làm 1 lần, ~20 phút)

1. **Homebrew** (trình cài phần mềm cho Mac). Kiểm tra `$ brew -v`. Nếu chưa có:
   ```
   $ /bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"
   ```
   Làm theo hướng dẫn in ra cuối màn hình (thêm brew vào PATH).
2. **Node, ffmpeg, Whisper, git:**
   ```
   $ brew install node ffmpeg whisper-cpp git
   $ brew install ffmpeg-full   # tùy chọn: render preview 540p có sub; Studio xem không cần (F09)
   $ node -v        # cần v22 trở lên
   ```
3. **Claude Code** (đăng nhập bằng tài khoản Claude Team của bạn, không cần API key):
   ```
   $ npm install -g @anthropic-ai/claude-code
   $ claude
   ```
   Lần đầu chạy sẽ mở trình duyệt để đăng nhập → chọn tài khoản công ty. Xong gõ `/exit`.
   (Nếu tài liệu Anthropic có cách cài mới hơn, làm theo tài liệu: https://docs.claude.com/en/docs/claude-code)
4. **codegraph** (bản đồ code, giúp Claude tìm code nhanh, đỡ tốn token):
   ```
   $ npm install -g @colbymchenry/codegraph
   $ codegraph install          # chọn Claude Code khi được hỏi
   ```
   Lệnh này thêm MCP server `codegraph` vào Claude Code. Đóng hẳn Claude Code rồi mở lại để nhận.

## Phần B · Chuẩn bị repo trên Desktop (~10 phút)

Mình đã đặt sẵn thư mục `dramacut-studio` trên Desktop (đủ spec, fixtures, skill nằm trong `skills-src/`). Bước setup sẽ chép skill vào `.claude/skills/` (thư mục ẩn, Claude Code tự nạp). Sau này sửa skill thì sửa ở `skills-src/` rồi chạy lại setup.
```
$ cd ~/Desktop/dramacut-studio
$ bash scripts/setup.sh            # kiểm tra công cụ, chép skill từ skills-src/ vào .claude/skills/, git init, codegraph init
$ bash scripts/setup.sh --model    # tải model Whisper ~1.6GB (một lần)
```
Mọi dòng đều phải ✓. Dòng nào ✗ thì làm theo lệnh gợi ý bên cạnh rồi chạy lại.

## Phần C · Cài plugin agent-skills trong Claude Code (~5 phút)

```
$ cd ~/Desktop/dramacut-studio
$ claude
/plugin marketplace add addyosmani/agent-skills
/plugin install agent-skills@addy-agent-skills
```
Báo lỗi `Permission denied (publickey)`? Thoát ra, chạy `$ git config --global url."https://github.com/".insteadOf git@github.com:` rồi làm lại.
Sau đó `/exit` và mở lại `claude` trong thư mục repo.

**Kiểm tra đã đủ chưa** (trong Claude Code):
- `/plugin` → thấy `agent-skills` đã bật.
- `/mcp` → thấy `codegraph` trạng thái connected.
- Gõ `/` → danh sách có `/plan`, `/build`, `/test`, `/review`, `/code-simplify`.
- Hỏi: "Liệt kê các skill bạn đang có" → thấy `frontend-design`, `shadcn-patterns`, `drama-ua-cut` (nằm trong `.claude/skills/` của repo) và các skill của agent-skills.

## Phần D · Build từng feature

### D0. Dùng tab Code trong app Claude
- **Phiên (session)** = một cuộc trò chuyện. Mở bằng **New session** ở thanh bên trái → **Local** → **Open folder…** → `Desktop/dramacut-studio`. **Mỗi feature một phiên mới** (thay cho `/clear`).
- **Chế độ** chọn ngay dưới khung nhập: **Plan** khi lập kế hoạch (Claude không sửa file), **Accept edits** khi code/test/sửa.
- Skill trong repo (`drama-ua-cut`, `frontend-design`, `shadcn-patterns`) tự nạp. Lệnh plugin `/plan`, `/build`… có thể không hiện trong tab Code (lỗi đã biết của app), nên `docs/PROMPTS.md` viết bằng câu thường + chế độ Plan, chạy được trong cả hai trường hợp.
- Tab Code không thấy cuộc trò chuyện mở bằng Terminal (và ngược lại), nhưng dùng chung repo. Đổi qua lại thì dùng prompt mục 3 trong PROMPTS.md. Không chạy cả hai cùng lúc.
- Xem app: nhờ Claude chạy `npm run dev` và mở Preview, hoặc tự mở http://localhost:5173.

Bảng dưới ghi tên lệnh kiểu Terminal; trong tab Code dùng prompt tương ứng ở `docs/PROMPTS.md`.

### D1. Lần đầu
Dán prompt **"0. Lần đầu"** trong `docs/PROMPTS.md`. Claude đọc spec, kiểm tra môi trường, tóm tắt và hỏi lại. Trả lời các câu hỏi của nó.

### D2. Mỗi feature (F01 → F12, đúng thứ tự)
| Bước | Bạn làm | Claude làm |
|---|---|---|
| 1 | Dán prompt `/plan` (mẫu trong PROMPTS.md, đổi số feature) | Đọc spec + dùng codegraph xem code có sẵn, viết kế hoạch, **dừng** |
| 2 | **Duyệt kế hoạch** theo checklist bên dưới. Chưa ổn thì bảo sửa | Sửa kế hoạch |
| 3 | Dán `/build` | Code từng bước nhỏ kèm test |
| 4 | Dán `/test` | Chạy test, chụp màn hình các theme/ngôn ngữ, tự sửa |
| 5 | **Tự mở app kiểm tra**: Terminal mới → `cd ~/Desktop/dramacut-studio && npm run dev` → mở http://localhost:5173 | |
| 6 | Dán `/review` rồi `/code-simplify` | Rà chất lượng, làm gọn |
| 7 | Dán prompt đóng feature | Cập nhật STATUS, commit, merge |
| 8 | Mở **phiên mới** (tab Code) hoặc gõ `/clear` (Terminal) trước khi sang feature mới | |

**Checklist khi duyệt kế hoạch:**
- [ ] Chỉ đụng tới phạm vi feature này (không làm sẵn feature sau).
- [ ] File mới nằm đúng cây thư mục trong `docs/01`.
- [ ] Có cách test rõ (unit + chạy app + ảnh chụp nếu có UI).
- [ ] Không thêm thư viện ngoài danh sách stack (hỏi lại nếu có).
- [ ] Với UI: nói rõ dùng token nào, motion nào, empty/loading/error state.

**Riêng F01:** Claude sẽ dựng 2–3 phương án giao diện cho màn Thư viện. Bạn chọn 1 (hoặc kết hợp), phương án đó được chốt vào `docs/03` và dùng cho mọi màn sau.

**Mốc kiểm tra quan trọng:**
- Sau **F03**: chạy `npm test`, phần golden test phải xanh hết (EDL/SRT giống hệt bản Python đã dùng cho Gold Digger).
- Sau **F07**: chạy thử một job thật với Gold Digger, mở EDL vào Premiere xem có khớp không.
- Sau **F03b**: import `GD_B1.xml` + `.srt` vào Premiere (File > Import, không Link Media) xem có khớp không.
- Sau **F09**: import XML + SRT xuất từ tool vào Premiere, ghi kết quả vào `docs/STATUS.md`.

## Phần E · Mẹo tiết kiệm token
- Phiên mới (hoặc `/clear`) giữa các feature; `/compact` khi một feature kéo dài.
- Nếu thấy Claude mở nhiều file, nhắc: "Dùng codegraph thay vì đọc file".
- Không dán file lớn vào chat, chỉ đưa đường dẫn.
- Việc nhỏ (sửa chữ, đổi màu) có thể chuyển model nhẹ hơn bằng `/model` nếu gói của bạn có.
- Ảnh chụp màn hình chỉ gửi khi cần chỉ ra lỗi giao diện.

## Phần F · Xử lý sự cố
| Hiện tượng | Cách xử lý |
|---|---|
| `/mcp` không thấy codegraph | `$ codegraph install` lại, đóng hẳn Claude Code rồi mở lại |
| codegraph trả kết quả cũ | `$ codegraph sync` (thường tự cập nhật) |
| Playwright báo thiếu trình duyệt | `$ npx playwright install chromium` |
| Cổng 5173/4317 đang bận | Tắt cửa sổ Terminal đang chạy `npm run dev` cũ, hoặc `$ lsof -i :4317` rồi tắt tiến trình |
| Claude báo chưa đăng nhập | `$ claude` → làm lại bước đăng nhập |
| whisper-cli không thấy model | `$ bash scripts/setup.sh --model` |
| Claude làm lấn sang feature khác | Nhắc: "Dừng. Chỉ làm phạm vi F0X theo docs/features/F0X. Hoàn tác phần ngoài phạm vi." |

## Phần G · Khi build xong
- Double-click `DramaCut.command` (F12 tạo) để mở tool, không cần gõ lệnh.
- Quy trình dùng hằng ngày: Thư viện → Tạo output → Hàng đợi → Studio → Xuất → Báo cáo → Đặt tên export.
