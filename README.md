<p align="center">
  <img src="docs/media/banner.svg" alt="DramaCut Studio: cắt creative UA phim ngắn nhiều tập, ra Premiere XML + SRT" width="100%">
</p>

<p align="center">
  <img alt="macOS" src="https://img.shields.io/badge/macOS-local-0B1220?style=flat-square&logo=apple&logoColor=white">
  <img alt="Node 22" src="https://img.shields.io/badge/Node-22-0297DE?style=flat-square&logo=nodedotjs&logoColor=white">
  <img alt="Vite + JS thuần" src="https://img.shields.io/badge/Vite-JS%20thu%E1%BA%A7n%20%2B%20SCSS-0297DE?style=flat-square&logo=vite&logoColor=white">
  <img alt="Claude Code" src="https://img.shields.io/badge/Claude%20Code-CLI-D97757?style=flat-square&logo=claude&logoColor=white">
  <img alt="Tests" src="https://img.shields.io/badge/tests-593%20unit%20%C2%B7%20696%20e2e-2EA043?style=flat-square">
  <img alt="License MIT" src="https://img.shields.io/badge/license-MIT-D83995?style=flat-square">
</p>

<p align="center">
  <b>Chọn phim → chọn tập → bấm một nút → mở thẳng trong Premiere.</b><br>
  Tool chạy trên Mac cho editor UA: tự xem phim, chọn hook, dựng body, làm sub, xuất <b>Premiere XML + SRT</b>, báo cáo scenario và brief hook AI.
</p>

<p align="center">
  <a href="#-bắt-đầu-nhanh">Bắt đầu nhanh</a> ·
  <a href="#-tính-năng">Tính năng</a> ·
  <a href="#-luật-nghiệp-vụ">Luật nghiệp vụ</a> ·
  <a href="#-cho-người-phát-triển">Phát triển</a> ·
  <a href="docs/00-OVERVIEW.md">Tài liệu</a>
</p>

<p align="center">
  <img src="docs/media/demo-intro.gif" alt="Mở app: logo ráp chữ rồi Thư viện hiện số liệu" width="88%">
</p>

---

## Vì sao có DramaCut

Một creative quảng cáo phim ngắn = **[Hook] + [Body]**. Làm tay mất hàng giờ: xem lại vài chục tập, tìm cảnh cao trào, cắt không đứt câu thoại, căn sub, ghi báo cáo. DramaCut làm phần máy móc đó:

| | Làm tay | DramaCut |
|---|---|---|
| Xem phim, chọn hook | Tua từng tập | Claude đọc SRT cả bộ + xem contact sheet tập đã chọn |
| Cắt body | Kéo từng đoạn trong Premiere | Plan B1/B2 tự dựng, cắt bám điểm đổi shot, không cắt ngang câu |
| Sub | Căn lại từng dòng | SRT re-time sẵn, không chữ mồ côi |
| Báo cáo | Gõ scenario bằng tay | Bảng scenario + đặt tên file export tự động |

Mọi thứ chạy **trên máy bạn**: video gốc chỉ đọc, không upload đi đâu, Claude chạy qua **Claude Code CLI** bằng tài khoản của bạn (không cần API key).

## Quy trình

```mermaid
flowchart LR
  A["📁 Thư viện<br/>quét folder video + SRT"] --> B["🎛 Tạo output<br/>khoảng tập · số video · A:B:C"]
  B --> C["⚙️ Hàng đợi<br/>Đo → Frame → Thoại → Claude"]
  C --> D["🎬 Studio<br/>xem · sửa · QA điểm cắt"]
  D --> E["📦 Xuất<br/>XML + SRT + CutPlan"]
  E --> F["Premiere<br/>File › Import GD_All.xml"]
  D --> G["✨ Hook Lab<br/>brief hook AI"]
  E --> H["📊 Báo cáo<br/>scenario · đặt tên export"]
```

---

## 🚀 Bắt đầu nhanh

> Cần: máy Mac (Apple Silicon hoặc Intel), tài khoản Claude, khoảng 15 phút cho lần đầu.
> **Editor trong team:** làm theo [docs/TEAM.md](docs/TEAM.md) (lấy code bằng `git clone`, app tự cập nhật mỗi lần mở).

**1. Cài công cụ (một lần).** Double-click **`CaiDat.command`**: cài Homebrew, Node, ffmpeg, Whisper, Claude Code và model Whisper (~1,6 GB). Terminal hỏi mật khẩu thì gõ mật khẩu máy rồi Enter.

<details>
<summary>Hoặc cài tay trong Terminal</summary>

```bash
brew install node ffmpeg whisper-cpp
```

```bash
npm install -g @anthropic-ai/claude-code
```

```bash
bash scripts/setup.sh --model
```

Tùy chọn, để dùng nút **Bản kiểm** (render 540p có sub burn):

```bash
brew install ffmpeg-full
```
</details>

**2. Đăng nhập Claude (một lần).** Chạy lệnh dưới, đăng nhập trên trình duyệt rồi gõ `/exit`.

```bash
claude
```

**3. Mở app.** Double-click **`DramaCut.command`**. Lần đầu tự cài thư viện + build (1–2 phút), rồi mở **http://127.0.0.1:4317**.
Giữ cửa sổ Terminal đó mở khi dùng: đóng cửa sổ là tắt app. Kiểm tra máy bất cứ lúc nào bằng `npm run doctor`.

> macOS chặn file `.command` tải về? Chuột phải → **Open** → **Open** (chỉ lần đầu).

---

## ✨ Tính năng

Ảnh demo dùng dữ liệu thật của phim *Mistaken for a Gold Digger*. Ảnh tự đổi sáng/tối theo giao diện GitHub của bạn.

### 1 · Thư viện: mọi phim và chỉ tiêu trên một màn

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/media/library-dark.webp">
  <img src="docs/media/library-light.webp" alt="Thư viện: dashboard chỉ tiêu, phim gần đây, bảng tất cả phim">
</picture>

- Thẻ số liệu: creative 7 ngày, job đang chạy, cảnh báo tập, tập đã phân tích; bấm được và tự cập nhật khi job xong.
- **Thêm series** (`N`): chọn folder video, tool gợi ý folder trong `~/Downloads`, tự ghép tập ↔ SRT, đo fps, báo tên lệch.
- Inspector bên phải: thước tập, tập đã phân tích, cảnh báo fps.

### 2 · Tạo output: 4 bước, chọn model Claude cho từng việc

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/media/wizard-dark.webp">
  <img src="docs/media/wizard-light.webp" alt="Wizard Tạo output: chọn khoảng tập body và hook">
</picture>

1. **Nguồn:** kiểm bảng ghép tập ↔ video ↔ sub, fps, tên SRT lệch.
2. **Chọn tập:** kéo khoảng tập **Body** (tập miễn phí) và **Hook trả phí** trên dải thumbnail.
3. **Yêu cầu:** số video → vòng tỉ lệ A:B:C kéo được (mặc định 4:3:3), độ dài từng body, hook AI, kiểu sub, và **Claude từng việc**.
4. **Xem lại:** số tập sẽ phân tích, ước tính thời gian, cảnh báo trước khi chạy.

**Claude từng việc:** Chọn hook A/B · Dựng body · Brief hook AI, mỗi việc một model (Fable / Opus / Sonnet / Haiku) và một mức effort kéo bằng thanh trượt. Preset Tiết kiệm / Cân bằng / Chất lượng, vạch "tốn ít ↔ tốn nhiều" cho từng việc; việc cùng cấu hình tự gộp chung một lượt để đỡ usage.

<p align="center"><img src="docs/media/demo-claude.gif" alt="Đổi preset và kéo effort: số lượt Claude cập nhật ngay" width="88%"></p>

### 3 · Hàng đợi: tiến độ thời gian thực

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/media/queue-dark.webp">
  <img src="docs/media/queue-light.webp" alt="Hàng đợi: thẻ job, vòng tiến độ, lưới tập, log terminal">
</picture>

- Mỗi tập đi qua **Đo → Frame → Thoại → Claude**, đẩy về trình duyệt bằng SSE; Claude hiện % ngay khi chạy.
- Lưới tập: rê để xem chi tiết từng bước, bấm để lọc log theo tập.
- Log kiểu terminal có lọc Tất cả / Lỗi / Claude, tự cuộn theo dòng mới, dừng khi bạn cuộn lên đọc.
- Xong job có thông báo macOS + nút **Mở Studio**. Lỗi thì **Chạy lại** đúng bước hỏng, cache giữ nguyên.

### 4 · Studio: xem, sửa, QA, xuất

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/media/studio-dark.webp">
  <img src="docs/media/studio-light.webp" alt="Studio: preview có sub, timeline nhiều track, inspector">
</picture>

- Preview có sub, timeline theo creative, **So sánh** B1/B2 cạnh nhau.
- Sửa nhanh: `B` cắt, `Delete` xóa, kéo mép bám điểm đổi shot, `Home`/`End` về đầu/cuối, undo/redo, tự lưu.
- **QA điểm cắt:** mỗi event một hàng frame IN | OUT, viền vàng đúng chỗ có frame đen/đứng hình/cắt ngang thoại.
- **Bản kiểm:** render 540p có sub burn để xem nhanh. **Xuất** ra `~/Downloads/claude_output/GD_BatchNN/`: XML + SRT mỗi creative, `GD_All.xml` (mỗi body một bin), CutPlan, Report.csv.

### 5 · Hook Lab: brief cho hook AI (loại C)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/media/hooks-dark.webp">
  <img src="docs/media/hooks-light.webp" alt="Hook Lab: thẻ brief hook AI">
</picture>

- Bảng kanban **Ý tưởng → Đang gen → Xong** cho mọi hook của các batch; lọc theo phim, loại, mức độ.
- Mỗi thẻ: loại cảnh (hôn, đánh nhau/VFX, cứu người…), ảnh tham chiếu, đoạn nguồn xem ngay trong Inspector, lý do Claude chọn.
- Hook AI (loại C) có prompt copy một chạm; đánh dấu **Đã dùng** khi hook đã vào video giao.

### 6 · Báo cáo: scenario, đặt tên export, quét ngược

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/media/reports-dark.webp">
  <img src="docs/media/reports-light.webp" alt="Báo cáo Creative: tổng quan và bảng scenario">
</picture>

- Bảng scenario (`Hook AI + Time + E5`, `Pay Off E7 + Time + E1`…), copy nguyên cột, xuất CSV.
- **Đặt tên export** cho video đã render: `video<ID>_hypereels_en_<s>s_1080x1920_<editor>_<ddmmyy>.mp4`, có hoàn tác, không ghi đè.
- **Quét ngược** folder video export để nhận diện scenario. Tab **Thống kê**: chỉ tiêu, creative theo loại, theo phim, 12 tuần gần nhất.

### Và những thứ nhỏ làm nên chất studio

- `⌘K` bảng lệnh gõ tự nhiên ("tạo output jared", "mở batch 03", "tối"), `?` xem mọi phím tắt, `⌘1–7` chuyển màn.
- Giao diện **vi / ko / en**, sáng / tối, ba kiểu hiển thị Kính / Trong / Đặc, tôn trọng *giảm chuyển động*.
- Topbar báo trạng thái Claude (logo màu khi đã kết nối), intro mở app, nền sao tương tác (tắt được trong Cài đặt).

---

## 📐 Luật nghiệp vụ

Tool tuân thủ các luật này ở mọi bước (chi tiết: [docs/00-OVERVIEW.md](docs/00-OVERVIEW.md)):

| Luật | Nội dung |
|---|---|
| Body | Chỉ dùng tập trong khoảng body đã chọn, tập **chỉ đi tới**. ≤4 video: 1 body (~4:00); từ 5 video: B1 3:00–3:30 + B2 ~6:30. |
| Hook | **A**: cao trào trong tập miễn phí · **B**: cao trào trong tập trả phí · **C**: hook do AI tạo, chừa 10s đầu. Tỉ lệ mặc định 4:3:3. |
| Chọn hook | Đỉnh cao trào nhìn thấy được, chọn bằng contact sheet; mỗi hook nằm trong 1 tập, dài 15–30s. Cảnh chỉ có thoại không làm hook. |
| Cắt | Không cắt ngang câu thoại, bỏ frame đen/đứng hình/lặng đầu đuôi tập, sub không chữ mồ côi. |
| fps | Lệch nhỏ (23.976) Interpret như cũ; lệch lớn (50/60) xuất theo thời gian thật. |
| Xuất | Builder XML/SRT cho kết quả **giống hệt** bản Python tham chiếu (golden test). Thư mục xuất tên ASCII. |
| An toàn | Không xóa file của user, đổi tên không ghi đè, video gốc chỉ đọc. |

---

## 🛠 Cho người phát triển

```bash
npm run dev        # server :4317 + web Vite :5173, tự nạp lại khi sửa
npm test           # 593 unit test (Vitest)
npm run e2e        # Playwright: chức năng, a11y (axe), ma trận ảnh 3 cỡ × sáng/tối × vi/ko/en
npm run lint       # ESLint + Stylelint
npm run golden:update   # đối chiếu builder với bản Python tham chiếu
```

**Stack:** Vite + HTML + SCSS + JavaScript thuần (ES modules), Motion, Lucide · Node 22 + Express ở `127.0.0.1`, gọi `ffmpeg`, `ffprobe`, `whisper-cli`, `claude` qua `child_process`, đẩy tiến độ bằng SSE.

```text
server/            API, pipeline phân tích, Claude runner, builder XML/SRT/EDL
web/src/screens/   library · wizard · queue · studio · hooks · reports · settings
web/src/styles/    tokens → themes → components → screens (Liquid Glass, Geist / Pretendard)
skills-src/        skill nghiệp vụ drama-ua-cut (Claude chạy ở chế độ JOB)
engine-reference/  bản Python tham chiếu cho golden test
fixtures/          dữ liệu thật Gold Digger + kết quả mong đợi
docs/              spec: 00 tổng quan → 04 màn hình, features/F01–F15, STATUS
```

Quy trình mỗi feature, quy tắc code và chống "AI slop" ở UI: xem [CLAUDE.md](CLAUDE.md). Tiến độ và nợ kỹ thuật: [docs/STATUS.md](docs/STATUS.md). Lịch sử thay đổi: [CHANGELOG.md](CHANGELOG.md).

<details>
<summary><b>Gặp sự cố</b></summary>

| Hiện tượng | Cách xử lý |
|---|---|
| "Không kết nối được server" | Cửa sổ Terminal của `DramaCut.command` đã bị đóng: double-click lại file đó. |
| Hàng đợi báo Claude chưa đăng nhập | Chạy `claude auth login` rồi bấm **Chạy lại** ở Hàng đợi. |
| Studio không phát được video | File gốc là HEVC/H.265: bấm **Bản kiểm** để dựng bản H.264. |
| Bản kiểm báo cần libass | `brew install ffmpeg-full` rồi thử lại. |
| Premiere lỗi khi import XML | Thư mục xuất có emoji/chữ Hàn: đổi trong **Cài đặt › Xuất** sang tên không dấu. |
| `DramaCut.command` báo "Chưa có Node.js" | Chạy `CaiDat.command` trước. |
</details>

---

<p align="center">
  <img src="web/public/brand/dramacut-mark.svg" width="28" alt=""><br>
  <sub>MIT © 2026 · làm cho team HypeReels · <a href="LICENSE">LICENSE</a></sub>
</p>
