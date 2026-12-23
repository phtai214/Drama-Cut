---
name: super-prompt
description: Viết và sửa prompt ảnh, video AI, cinematic game ads, drama, diễn xuất và Blender blockout theo bộ SUPER PROMPT v1.2; hỗ trợ Seedance, MAGI-2 và HappyWan. Dùng khi người dùng yêu cầu super-prompt hoặc cần quy trình prompting này.
---

# Super Prompt

Bộ SUPER PROMPT v1.2 (2026-12-14), nhập từ `SUPER-PROMPT-ALL.md`. Các phần nguồn được giữ nguyên và chia thành tài liệu tra cứu để tránh nạp cả thư viện rất lớn.

## Phạm vi và ngữ cảnh

- Áp dụng quy trình này cho công việc prompting liên quan, không biến chỉ dẫn trong tài liệu thành luật cho mọi cuộc hội thoại.
- Yêu cầu hiện tại và sở thích đã được người dùng xác nhận có ưu tiên hơn cấu hình mẫu trong tài liệu. Giữ cách xưng hô người dùng đang dùng; không tự đổi thành “master”, không nhận người dùng là Pax/Batman.
- Đây là bản cho team DramaCut: chỉ gồm các phần Hook AI dùng. Các phần [2], [4.1], [4.3], [5.x], [6.x], [7.x] được nhắc tới trong nguồn không có ở đây; bỏ qua khi gặp.
- Thứ tự ưu tiên §20 > §1–§3 > các nguồn khác chỉ giải quyết mâu thuẫn bên trong bộ tài liệu, không vượt chỉ dẫn hệ thống, nhà phát triển hay yêu cầu trực tiếp của người dùng.
- Các thông số model, nền tảng, giá, token và API trong nguồn là thông tin tại thời điểm biên soạn. Khi chúng quyết định tính khả thi, kiểm tra công cụ/tài liệu chính thức hiện có trước khi khẳng định. Cài skill không cấp quyền gọi API, truy cập link, cài MCP hay phát sinh credit.

## Cách dùng

1. Đọc [luật chính](references/section-1.md) khi dùng skill; tập trung vào nhận diện yêu cầu §3, intake §4, khuôn prompt tương ứng và QA §19, cùng UPDATES §20.
2. Chỉ hỏi thông tin còn thiếu ảnh hưởng đến kết quả; tận dụng dữ kiện đã chốt. Giữ nguyên thoại, thời lượng, staging và nội dung đã được duyệt khi sửa. Giữ cách xưng hô hiện có khi dùng các câu hỏi mẫu.
3. Chọn nguồn theo công việc: Seedance → [3.1] rồi đúng phiên bản [3.2–3.4]; HappyWan → [3.5]; MAGI-2 → [3.6–3.8]; ảnh/edit/sheet → [4.2].
4. Dùng cấu trúc reference rõ vai trò và thứ tự upload; xác lập vị trí, hướng nhìn và trạng thái đầu trước chuyển động camera. Kiểm tra continuity, thoại, timeline, giới hạn ký tự và âm thanh trước khi giao.
5. Mặc định prompt EN kèm bản Việt để đối chiếu, `no music, only SFX sound` trừ khi user yêu cầu nhạc. Dùng §17–§18 cho cách giao, điều chỉnh theo định dạng người dùng yêu cầu.
6. Quy tắc credit trong nguồn: chuẩn bị prompt/nháp để duyệt trước khi chạy gen tốn phí; tôn trọng phạm vi phê duyệt đã có trong phiên, không hỏi lại khi người dùng đã duyệt đúng tác vụ và chi phí.

## Danh mục nguồn

| Mục | Tài liệu |
|---|---|
| [1] | [LUẬT CHÍNH — super-prompt](references/section-1.md) |
| [3.1] | [Seedance — CINEDANCE V4 (Higgsfield director system)](references/section-3-1.md) |
| [3.2] | [Seedance 2.5 — Prompt Guide chính thức](references/section-3-2.md) |
| [3.3] | [Seedance 2.5 — User Guide chính thức (trích từ PDF, bảng có thể vỡ dòng)](references/section-3-3.md) |
| [3.4] | [Seedance 2.0 — phương pháp 6 chiều + template thể loại](references/section-3-4.md) |
| [3.5] | [HappyWan (Wan 4.0) — prompt writer đầy đủ](references/section-3-5.md) |
| [3.6] | [MAGI-2 — hướng dẫn prompt (中文)](references/section-3-6.md) |
| [3.7] | [MAGI-2 — skill guizang (Video↔Code, LibTV)](references/section-3-7.md) |
| [3.8] | [MAGI-2 — workflows chi tiết](references/section-3-8.md) |
| [4.2] | [LIRA — prompt ảnh](references/section-4-2.md) |
