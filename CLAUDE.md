# DramaCut Studio: quy tắc làm việc cho Claude Code

Tool local trên macOS giúp editor HypeReels cắt creative UA cho phim ngắn nhiều tập: chọn phim, chọn tập, ra **Premiere XML + SRT dựng thẳng trong Premiere** (EDL chỉ là tùy chọn, xem `docs/features/F03b-xml-export.md`), báo cáo scenario, brief hook AI. Đọc `docs/00-OVERVIEW.md` trước tiên.

## Quy trình bắt buộc cho MỖI feature
1. **Đọc** (dùng codegraph cho phần code đã có): `docs/00-OVERVIEW.md`, `docs/01-ARCHITECTURE.md`, `docs/02-DATA-SCHEMAS.md`, `docs/03-DESIGN-SYSTEM.md`, `docs/04-SCREENS.md` (phần liên quan) và file `docs/features/Fxx-*.md` đang làm. Xem `docs/STATUS.md` để biết feature nào đã xong.
2. **Lên kế hoạch trước, chưa code**: dùng plan mode / `/plan`. Viết ra: file sẽ tạo/sửa (đúng cây thư mục), API/route, state, edge case, cách test. **Dừng chờ user duyệt kế hoạch.**
3. **Làm đúng phạm vi feature**, không làm lấn sang feature sau. Thiếu gì từ feature trước thì ghi vào STATUS.md "Nợ kỹ thuật", không tự mở rộng.
4. **Test**: unit test cho logic (server/engine), chạy app thật, kiểm tra UI bằng Playwright screenshot ở 1280, 1440, 1920 px, cả **light và dark**, cả **vi / ko / en**. Tự xem ảnh, sửa lỗi trình bày trước khi báo xong.
5. **Đóng feature**: cập nhật `docs/STATUS.md` (đã làm gì, cách test, nợ còn lại), `CHANGELOG.md`, commit riêng `feat(Fxx): ...`.

## Skill và công cụ hỗ trợ (đã cài theo docs/SETUP-GUIDE.md)
- **codegraph (MCP):** khi cần hiểu code đã có (tìm hàm, ai gọi ai, ảnh hưởng khi sửa), **dùng tool `codegraph` trước**, chỉ mở file khi thật cần sửa. Không grep/đọc cả thư mục. Nếu index cũ: `codegraph sync`. Thư mục `.codegraph/` không commit.
- **agent-skills (addyosmani):** dùng đúng nhịp cho mỗi feature: `/plan` (lên kế hoạch, chờ duyệt) → `/build` (làm từng bước nhỏ, test đi kèm) → `/test` → `/review` → `/code-simplify` → commit theo `git-workflow-and-versioning`. Phần UI áp thêm `frontend-ui-engineering`; lỗi khó dùng `debugging-and-error-recovery`. **Spec của dự án là `docs/`, không viết spec mới thay thế.** Nếu lệnh `/plan`, `/build`… không có (vd. tab Code của app Claude chỉ nạp skill, không nạp lệnh plugin), user sẽ yêu cầu bằng câu thường + chế độ Plan: vẫn đi đúng nhịp trên, dùng skill agent-skills tương ứng nếu đã nạp, nếu không thì tự làm theo nhịp đó.
- **frontend-design** (`.claude/skills/frontend-design/`): dùng khi làm giao diện để tránh thiết kế chung chung. Khi mâu thuẫn, **`docs/03-DESIGN-SYSTEM.md` thắng**: font Geist/Geist Mono/Pretendard, màu trắng/xanh/đen, Liquid Glass, phong cách đã chốt ở F01 dùng nhất quán cho mọi màn (không đổi phong cách giữa các feature), bảng/timeline/form giữ lưới thẳng hàng; bố cục phá lưới chỉ dùng ở Thư viện, màn trống, màn chào.
- **shadcn-patterns** (`.claude/skills/shadcn-patterns/`): cấu trúc component kiểu shadcn/ui (bảng dữ liệu, thanh lọc có số đếm, hover card, Item, Alert…) viết lại bằng JS thuần + SCSS. Không cài shadcn/React/Tailwind. Thứ tự ưu tiên: `docs/03` > shadcn-patterns > frontend-design.
- **drama-ua-cut** (`.claude/skills/drama-ua-cut/`): skill nghiệp vụ, server gọi ở chế độ JOB (F07). Không sửa skill này khi làm feature, trừ khi feature yêu cầu.

## Git
- Repo ở `~/Desktop/dramacut-studio`. Nhánh `main` luôn chạy được. Mỗi feature một nhánh `feat/F0X-…`, merge khi user duyệt xong.
- Commit nhỏ, thông điệp kiểu `feat(F03): port srt wrap`, `fix(F06): …`, `test(…)`, `docs(…)`.

## Stack (không tự đổi)
- **web/**: Vite + HTML + **SASS (SCSS)** + **JavaScript thuần (ES modules)**. Không React/Vue/Tailwind. Animation: CSS + thư viện **Motion** (`motion`, bản JS thuần). Icon: **Lucide** (lucide package). Biểu đồ: SVG tự vẽ hoặc thư viện nhẹ (uPlot) nếu cần.
- **server/**: Node 22 + Express, chạy local `127.0.0.1`. Gọi `ffmpeg`, `ffprobe`, `whisper-cli`, `claude` (Claude Code CLI) qua `child_process`. Tiến độ đẩy về web bằng **SSE**.
- **Test**: Vitest (server + logic web), Playwright (UI).
- Một lệnh chạy: `npm run dev` (server + web cùng lúc), `npm test`.

## Luật cứng về nghiệp vụ (đọc docs/00 để hiểu)
- Body chỉ dùng tập trong khoảng body user chọn, **tập chỉ đi tới**. Hook loại B chỉ lấy từ khoảng tập trả phí user chọn.
- Thời lượng user nhập là **của body**, nhập riêng cho từng body. **Body theo loại hook** (Trace chốt 09/11/2026): mỗi body gắn một loại A/B/C, mọi video cùng loại dùng chung body đó, chỉ khác hook (A tập miễn phí, B tập trả phí, C hook AI). Mặc định mỗi loại một body theo tỉ lệ A:B:C **4:3:3** (10 video → B1 A4, B2 B3, B3 C3; 6 → 2/2/2; 4 → 2/1/1); editor thêm body / đổi loại / chọn khoảng tập riêng cho từng body (trong dải miễn phí), tỉ lệ tự tính theo body. Hook AI (loại C) mặc định chừa **10s** đầu.
- **Luật hook A/B (mọi thể loại, Trace chốt 03/11/2026):** hook là đỉnh cao trào nhìn thấy được và visual đẹp: cảnh hôn/cảnh nóng, đánh nhau gắt/VFX, cứu người/đỡ đòn, vả mặt/trả thù, ghen/bị bắt quả tang. Chọn bằng contact sheet, không chọn bằng sub. Cảnh chỉ có thoại không được làm hook. **Ba kiểu hook chính chia đều** (Trace chốt 29/11/2026): combat căng não (`fight`), hôn/cảnh nóng (`kiss`), sensational sexy khoe dáng/bikini (`sexy`); luân phiên, lệch tối đa 1, thiếu kiểu nào thì bù và ghi lý do. Hook **bám nhân vật và xung đột chính** của phim, dồn lên cao trào; ưu tiên combat quyết liệt, giật gân; cảnh nóng chỉ khêu gợi, là cảnh có thật trong phim (12/11/2026). Ảnh ref hook AI: trung cảnh/toàn thân rõ người, frame nét. **Mỗi hook nằm trong đúng 1 tập** (ưu tiên 1 đoạn liền), dài **15–20s** (F17, Trace chốt 12/11/2026), frame đầu là khoảnh khắc móc sâu nhất. Chi tiết: mục "LUẬT HOOK A/B" trong skill `drama-ua-cut`.
- Clip lệch fps lớn (50/60 so với 24) có `clips[*].realtime: true`: record = thời gian thật, SRT theo thời gian thật, user không Interpret. Lệch nhỏ (23.976) vẫn Interpret như cũ.
- Không bao giờ cắt ngang câu thoại. Sub không chữ mồ côi. Cắt bỏ frame đứng hình/đen/lặng ở đầu đuôi tập; **giữ khoảng lặng và hồi tưởng giữa tập** trong body (F17). Điểm cắt bám đúng frame đổi shot, không jump cut.
- Builder XML/SRT phải cho **kết quả giống hệt** bản Python tham chiếu trên cùng plan (golden test). Đang chuyển: `build_cuts.py` (EDL) → `build_cuts_xml.py` (XML), xem F03b.
- Thư mục xuất mặc định `~/Downloads/claude_output/` (tên ASCII). Premiere lỗi khi import XML nằm trong đường dẫn có emoji/chữ Hàn.
- Không xóa file của user. Đổi tên bằng "không ghi đè". Video gốc chỉ đọc.

## Gọn gàng
- Mỗi file làm một việc, < ~300 dòng. Tên file kebab-case, hàm camelCase.
- Không để code chết, không TODO mơ hồ. Comment ngắn, giải thích "vì sao".
- Không hard-code chuỗi giao diện: mọi chữ đi qua i18n (`web/src/i18n/{vi,ko,en}.json`).
- Không hard-code màu, khoảng cách, thời gian animation: dùng token trong `web/src/styles/tokens/`.

## Chống "AI slop" ở UI (bắt buộc)
- Không gradient tím/hồng, không emoji làm icon, không hero section kiểu landing page, không thẻ bo tròn xếp giữa màn hình một cách chung chung.
- Một màu nhấn xanh `--accent` #0297DE + một màu phụ hồng `--accent-2` #D83995 chỉ để tô điểm chi tiết nhỏ (F13, Trace chốt 06/11/2026). Màu trạng thái chỉ dùng cho trạng thái.
- Lưới 8pt, căn trái, phân cấp chữ rõ ràng. Số và timecode dùng font mono, căn thẳng cột.
- Dữ liệu mẫu là **dữ liệu thật** của phim "Mistaken for a Gold Digger" (xem `fixtures/`), không lorem ipsum.
- Motion có mục đích (chỉ hướng, phản hồi, trạng thái), 150–400ms, tôn trọng `prefers-reduced-motion`.
- Mỗi màn hình phải trông như phần mềm chuyên nghiệp (tham chiếu tinh thần: Apple Final Cut / Linear / Raycast), không như template dashboard.
