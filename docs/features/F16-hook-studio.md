# F16 · Hook Lab thành xưởng sản xuất hook AI (Claude chat + Higgsfield)

Kế hoạch đã duyệt 09/11/2026. Trace chốt:
- Xuất về `<outputRoot>/<SHOW>_BatchNN/<V>/AI_Hook/`.
- Bỏ Kanban, trạng thái thành chip.
- Kết nối Higgsfield trước khi code (đã kết nối 09/11/2026).

## Làm
- **Bố cục mới**:
  - Trái: danh sách hook theo phim › batch.
  - Giữa: hook C mở Xưởng hook AI, 5 chặng (Ý tưởng → Phương án → Ảnh khởi đầu → Video → Xuất); hook A/B mở chi tiết hook phim.
  - Phải: Inspector.
- **Ảnh ref nhân vật**: mỗi nhân vật 3 ảnh toàn thân, outfit, mặt cận, cắt bằng Vision của macOS.
- **Chat Claude trong tool**: chọn model và effort, nhận thẻ phương án để chọn.
- **Gen ảnh rồi video qua connector Higgsfield của claude.ai**: theo dõi tiến độ realtime, gen lại được, tải về batch.

## Khảo sát Higgsfield (bước 0, 09/11/2026, không tốn credit)
**Kết nối**
- Có 2 connector claude.ai:
  - `claude.ai Higgsfield` (`mcp.higgsfield.ai`): đủ tool tạo ảnh/video, prefix `mcp__claude_ai_Higgsfield__`.
  - `claude.ai Higgsfield AI`: tool phụ như balance, models_list, workspace.
- Ở chế độ `-p`, connector claude.ai kết nối **nền (nonblocking)**. Không đặt `MCP_CONNECTION_NONBLOCKING=false` thì lượt đầu chạy trước khi kết nối xong: Claude báo "disconnected", init báo `pending` / `needs-auth`.
  - Mọi lượt Hook Lab đặt `MCP_CONNECTION_NONBLOCKING=false` + `CLAUDE_CODE_MCP_CONNECTOR_PREWAIT_MS=8000`.
  - Khi đó init event báo đúng `mcp_servers[].status = connected`. Đây là cách tool kiểm "Đã kết nối".
- `~/.claude/mcp-needs-auth-cache.json` giữ dấu "needs-auth" cũ khoảng 15 phút sau khi user bấm Connect: kết nối xong cần chờ một lúc, hoặc bấm "Kiểm tra lại".

**Tool dùng**

| Việc | Tool | Ghi chú |
|---|---|---|
| Danh mục model | `models_explore` (`action=get`, `model_id`) | Miễn phí. Trả `aspect_ratios`, `durations`, tham số, `medias` roles |
| Tải ảnh ref lên | `media_upload` (`filename`, `content_type`) → **server tự PUT** file tới `upload_url` (header `Content-Type`) → `media_confirm` (`type: image`, `media_id`) | Đã thử: PUT 200, confirm → `status: uploaded`. Claude không cần Bash, không cần URL công khai |
| Gen ảnh | `generate_image` (`params: {model, prompt, aspect_ratio, medias:[{role, value: media_id}], count 1–4, get_cost}`) | `get_cost: true` = báo giá credit, không tạo job |
| Gen video | `generate_video` (`params: {model, prompt, aspect_ratio, duration, medias:[{role:'start_image', value: job_id ảnh hoặc media_id}], count, get_cost}`) | `medias.value` nhận cả **job_id của ảnh vừa gen** |
| Chờ kết quả | `jobs_wait` (`jobs:[{index, job_id}]`, `timeout_seconds` ≤ 15) | Trả trạng thái + URL kết quả; chưa xong thì gọi lại sau `poll_after_seconds` |

**Luật credit (theo mô tả tool)**
- Không tự gửi lại khi hết giờ truyền.
- `use_unlim` chỉ đặt `true` khi user chọn rõ. Bỏ trống thì server có thể trả `unlim_choice`: tool hỏi lại user, không tự chọn.

**Model (`models_explore` thật)**

| Model | Loại | Tỉ lệ | Thời lượng | Độ phân giải / tham số | Ảnh vào (role) |
|---|---|---|---|---|---|
| `gpt_image_2_6` GPT Image 2.6 (mặc định) | ảnh | auto, 1:1 … 9:16 … 21:9 | – | resolution 1k/2k/4k, quality auto…max | `image_references` |
| `nano_banana_pro` Nano Banana Pro | ảnh | 1:1 … 9:16, 16:9, 21:9 | – | resolution 1k/2k/4k | `image_references` |
| `soul_2` Higgsfield Soul 2.0 | ảnh | 1:1, 16:9, 9:16, 4:3, 3:4, 3:2, 2:3 | – | quality 1.5k/2k | `image` |
| `seedream_v4_5` Seedream 4.5 | ảnh | 1:1 … 9:16 | – | quality basic/high | `image_references` |
| `seedance_2_5` Seedance 2.5 (mặc định) | video | auto, 21:9 … 9:16 | 4–30s | 480p/720p/1080p, audio | `start_image`, `end_image`, refs |
| `kling3_0` Kling v3.0 | video | 16:9, 9:16, 1:1 | 3–15s | mode std/pro/4k, sound | `start_image`, `end_image` |
| `minimax_h3` MiniMax H3 | video | auto … 9:16 | 4–15s | 2K | `start_image`, `end_image`, refs |
| `veo3_1` Google Veo 3.1 | video | 16:9, 9:16 | 4/6/8s | quality basic/high/ultra | `start_image` |

## Đã chạy thật (09/11/2026)
- Bảng nhân vật JEM_V3_E1-3 cắt từ video JEM thật (Vision tìm đúng mặt + người), bối cảnh 1 ảnh.
- Chat Claude (Sonnet · Vừa): 3 phương án mới (Ban công bão, Đại sảnh dạ tiệc, Rừng đêm trong mưa), chọn phương án → prompt sang chặng Ảnh.
- Báo giá Higgsfield qua UI: GPT Image 2.6 ×2 = 1 credit; Kling v3.0 10s = 25 credit.
- Gen thật (tốn credit): chờ Trace đồng ý.

## Đợt 2 (Trace yêu cầu 09/11/2026): Grok Image 2.0 + chặng Chấm điểm (Virality Predictor)
- **Grok Image 2.0** (`grok_image_2_0`, mới nhất trên Higgsfield): tỉ lệ 9:16/3:4/2:3/1:1/16:9, `resolution` 1k/2k, gửi kèm `quality: medium` (trường `fixed` trong catalog).
- **Chặng Chấm điểm** giữa Video và Xuất (Xưởng thành 6 chặng, chặng này không bắt buộc):
  - Chọn tối đa 4 video ≤15s (server đo bằng ffprobe; UI khóa video dài kèm lý do).
  - Video gen trên Higgsfield chấm bằng **job_id** (không tải lại); video khác tải lên như ảnh ref.
  - Mỗi video một lượt có tiến độ realtime (tải lên · gửi · phân tích · xong).
  - Thẻ kết quả gồm: vòng Engagement, Virality, Hold rate, Hook mạnh nhất @ giây, đường điểm theo giây (bấm vạch đỉnh để tua), bản đồ não 5 vùng.
  - Bảng xếp hạng có huy hiệu "Higgsfield gợi ý" (Engagement cao nhất, hòa thì Virality); "Dùng video này để xuất" sang chặng Xuất, nơi hiện lại điểm.
- **Tool**: `virality_predictor` (`action: create`, `params: { model: "virality_predictor", medias: [{ role: "video", id }] }`; `preview` + `job_id` mở lại). Dạng số liệu trả về chưa có tài liệu:
  - `virality-parse.js` tìm theo tên trường ở mọi độ sâu, thang 0–1 đổi sang 0–100.
  - Giữ kết quả thô (`runs[*].raw`) để chỉnh sau lần chấm thật đầu tiên.
- **Chấm thật chưa chạy**: lệnh tải clip thử lên Higgsfield bị hệ thống quyền của Claude Code chặn. Lần chấm thật đầu tiên Trace bấm "Chấm điểm" trong tool, sau đó xem `runs[*].raw` để soát cách đọc điểm.

## Đợt 3 (Trace yêu cầu 09/11/2026): đủ model Higgsfield, nhãn độ phân giải, credit realtime, "@ImageN" trong prompt
- **Danh mục đầy đủ**:
  - `fixtures/higgsfield/models-2026-11-09.json` là kết quả `models_explore list` thật (110 model). `scripts/hookgen-catalog.js` dựng `catalog-data.json`: **32 model ảnh + 32 model video**, bỏ công cụ (tách nền, upscale, lồng tiếng, lipsync, sửa video…).
  - Độ phân giải có nhãn 480p / 720p / 1080p / 2K / 4K (Kling std / pro / 4k = 720p / 1080p / 4K). Chất lượng là ô riêng (low… max, basic / high / ultra).
  - Tỉ lệ đủ theo model (9:16 đầu, auto cuối). Video không có danh sách tỉ lệ thì theo ảnh khởi đầu; model không có tham số thời lượng thì tự quyết.
  - Chọn model bằng ô có tìm, nhóm "Đề xuất cho hook" rồi theo hãng.
- **Credit realtime**:
  - `pricing.js`: một lượt Claude (Haiku) gọi `get_cost` cho vài mốc thời lượng (danh sách: mọi mốc; khoảng: hai đầu), cache 24h ở `settingsDir/hookgen-pricing.json`.
  - Kéo thời lượng / đổi số ảnh thấy credit ngay: đúng mốc ghi số chính xác, giữa hai mốc ghi "≈" theo nội suy tuyến tính. Gen vẫn báo giá chính xác rồi mới xác nhận.
  - Thật: Kling v3.0 1080p 3s = 7,5, 15s = 37,5 credit → 10s = 25 (khớp báo giá chính xác).
- **Prompt "@ImageN"**:
  - Gõ `@` mở danh sách ảnh (ảnh đã gen, nhân vật, bối cảnh) ngay cạnh con trỏ; chọn ảnh thì chèn `@ImageN` và gắn ảnh vào đúng thứ tự.
  - Token tô hồng; số không có ảnh thì tô cảnh báo. Dải dưới ô cho biết @Image nào là ảnh nào, bỏ được.
  - Video: @Image1 luôn là ảnh khởi đầu, ảnh thêm chỉ khi model nhận `image_references`.
  - Server gán vai trò theo từng ô (`start_image` / `image_references`), ảnh tải lên giữ đúng chỗ.

## Đợt 4 (Trace yêu cầu 09/11/2026)
- Nhãn **Unlimited** (gradient `--accent-fill` → `--accent-2`, chữ trắng) cho model nhận lượt gen không giới hạn. Ô tìm model khớp theo từng từ.
- **Nơi xuất** (`export-target.js`): `session.exportTarget = { mode: 'batch' | 'custom', dir, sub }` + `recentDirs` (tối đa 4).
  - Thư mục khác chọn bằng `/api/system/pick-folder` (hộp chọn folder macOS); bật thư mục con thì ghi vào `<dir>/<V>/`.
  - Server tạo + kiểm ghi được trước khi chép (`NOT_WRITABLE`); UI xem trước đường dẫn và cảnh báo ký tự ngoài ASCII.
- Sửa 2 lỗi lộ ra khi chạy e2e nặng:
  - Kiểm Higgsfield xong (cùng kết quả) làm dựng lại chặng gen, gỡ mất ô chọn model đang mở.
  - Ô tìm model bị xóa ngay sau khi mở.

## Nghiệm thu
- [ ] Hook C đi hết 5 chặng trong tool, file về đúng `AI_Hook/`, tên ASCII, không ghi đè.
- [ ] Trạng thái Higgsfield đúng (đã/chưa kết nối). Không gen khi chưa xác nhận credit.
- [ ] Tiến độ realtime, hủy được, gen lại được. Hook A/B vẫn phát đoạn nguồn.
