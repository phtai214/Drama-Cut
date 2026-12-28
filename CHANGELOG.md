# Changelog

## Sửa lỗi · Claude bị chặn ghi plan ở phim có thư mục chữ Hàn (28/12/2026)
- **Phim có tên thư mục chữ Hàn hoặc có dấu** (vd. `Video(영상)`): Claude ghi được plan trở lại, không còn "không có quyền ghi vào .dramacut".
- **Studio phát lại được video** của các phim đó, không còn báo nhầm "tạo bản xem H.264 bị lỗi".
- Khi Claude dừng giữa chừng, Hàng đợi báo đúng lý do thay vì "Plan còn 0 lỗi".

## F19 · Hook AI: sửa từng luồng, gọn giao diện (24/12/2026)
- **Xóa ý tưởng có Hoàn tác**, thêm nút Khôi phục ý tưởng dùng được cả sau khi tải lại trang.
- **Tác vụ đang chạy** gom về một nút ở góc phải: có đồng hồ, bấm để nhảy đúng ý tưởng hoặc hook, không che nội dung.
- **Viết 4 shot**: tải lại trang giữa chừng thì báo rõ và cho viết lại; viết xong có nút Mở kịch bản.
- **Tạo lại** trên từng phiên bản ảnh/video: nạp lại model, ref, prompt của bản đó để chỉnh rồi tạo tiếp.
- Bỏ các nút và dòng chữ lặp, icon Gemini chuẩn.
- **Cuộn từng cột**: trang đứng yên, chỉ cột đang xem cuộn; nút tạo và đầu kịch bản luôn thấy, đổi thiết lập không nhảy về đầu.
- **Hạn mức báo đúng**: 0% ghi "Đã hết hạn mức", kèm giờ mở lại và nút đổi model. Lỗi hết credit của Codex không còn bị báo chung chung.
- **Bước Video có bảng "Ref cần cho hook này"**: nhân vật, bối cảnh, khung đầu, clip; ghi rõ còn thiếu gì. Giá và số dư hiện cạnh nút Tạo.
- **Lịch sử còn một nút**; "Nhập ảnh kết quả" đổi thành **Dùng ảnh có sẵn** kèm giải thích; nút Viết lại/Sửa nổi hơn.
- Bố cục mới cho trang Phân tích và Kịch bản.
- **Menu chọn kiểu web** cho mọi ô chọn trong Hook AI, thay menu của macOS: có dấu tích, logo model, tên hook, ô tìm nhanh khi danh sách dài, dùng được bằng bàn phím.
- **Dừng khi AI đang viết** (đề xuất ý tưởng, viết 4 shot, viết lại kịch bản, viết lại prompt): tắt luôn tiến trình AI, giữ nội dung đã nhập để chỉnh rồi bấm Viết tiếp.
- **Số credit chạy lùi và nháy đỏ** khi một lượt tạo được nhận, kèm số vừa trừ.
- Tác vụ đang chạy ghi rõ hook hoặc ý tưởng và tên phim, có nút Dừng cho phần viết và trích khung.
- **Tập nên mở** nằm trong khối nổi, mỗi tập một nhãn, tập đã mở có dấu tích.
- **Trích khung tự động**: một lượt ra khung nét, nhiều góc cho hai nhân vật và bối cảnh, xem lại rồi gắn. Thay cho "Tìm ref"; cách tự chọn khung vẫn còn ở tab bên cạnh. Khung nhân vật tự cắt bỏ người bên cạnh; bối cảnh luôn có đề xuất, kể cả khi phim không có đúng nơi. **Gợi ý sẵn tập nên mở** cho từng nhân vật và bối cảnh. **Xưởng đa luồng hiện ref từng hook**, chọn nhanh các hook đủ ref; hook lỗi không chặn cả lượt. Ảnh ref xem trước không còn cắt mất đầu nhân vật.
- **Trích khung bám kịch bản hơn**: AI đọc cả ánh sáng, vị trí và hành động trong hook rồi mới chọn bối cảnh. Bốn ô bối cảnh giờ là Toàn cảnh, **Chỗ diễn**, Góc khác, Đồ vật; ba góc phòng giữ nguyên khung để thấy lối đi và chỗ đứng. Thứ kịch bản có mà phim chưa thấy được ghi rõ ở chân bảng.
- **Đủ góc nhân vật hơn**: mỗi góc xét tối đa 4 khung, kiểm tra hướng mặt, phần thân thấy được và trang phục, ghi đúng nhãn (Nửa người, Gần toàn thân, Toàn thân); quét 400 khung thay vì 240.
- **Trang Phân tích thu gọn từng khối**: mỗi đoạn một dòng, bấm để mở; có Mở tất cả / Thu gọn tất cả; tập phim thành lưới ô nhỏ.
- **Sửa prompt tiếng Việt hoặc tiếng Anh ngay tại khung**, dòng vừa sửa tự dịch sang bản kia; có nút Dịch lại.
- **Bỏ nút "Nguồn đã đổi"**: kịch bản đổi thì prompt ảnh và video tự cập nhật, có Hoàn tác, ảnh/video đã tạo vẫn giữ.
- **Dùng ảnh có sẵn** gộp thành một nút ngay dưới Thêm ảnh; dòng credit thu còn một hàng để cột trái bớt phải cuộn.
- Credit sẽ tốn và còn lại hiện nổi cạnh nút Tạo; nút xóa màu đỏ; logo model có màu.
- Prompt bối cảnh bỏ câu có nhắc nhân vật.
- **Bấm một tập để mở bảng chi tiết**: khung hình, diễn biến, nguồn đối chiếu, chuyển tập trước/sau và **Dùng tập này làm ý tưởng**.
- **Đầu trang kịch bản đứng yên khi cuộn**: tên hook, 4 shot và hàng nút Bối cảnh / Thử mở đầu / Xóa.
- Khung **Ảnh nguồn** khi chưa có ảnh: cả vùng là nút chọn khung từ video, icon nằm giữa, có thêm nút Thêm ảnh có sẵn.
- Nút **Mở video các tập** nổi hơn, bấm được cả vùng trống; Khung đầu thành tùy chọn; icon Kho ref mới; bỏ ô bản dịch dưới prompt.
- **Gen lỗi có thẻ riêng**: ghi lý do, credit đã hoàn hay chưa, cách sửa và nút Viết lại nhẹ hơn / Gen lại / Đổi model. Trước đây chỉ có một dòng "tác vụ thất bại".
- **Tab Nhật ký sử dụng** trong Kết nối AI: credit, token, model theo từng tác vụ kèm %, lịch sử lọc theo ngày và loại.
- **Hiệu ứng trừ chạy ngay lúc bấm Tạo**, số vừa trừ nằm góc trên bên phải; GPT và Gemini cũng báo token và % vừa dùng, logo nhấp nháy khi đang chạy.
- **Thanh quy trình thành một khối**: Xong / Đang làm / Đang chạy / Chưa mở. Bấm bước chưa mở thì chỉ rõ cần làm bước nào và có nút quay về.
- **Dừng phân tích phim**, giữ các tập đã đọc, bấm Phân tích tiếp để chạy phần còn lại.
- **Hàng đợi** thẳng cột, có logo model, credit màu xanh lá.
- **Chỉnh giây kéo theo beat**: bảng Thời lượng & beat tự gợi ý số beat, kéo điểm cắt, thêm/xóa beat, AI viết lại cho khớp hoặc chỉ viết beat mới, có Hoàn tác. Kịch bản mới từ ý tưởng cũng chọn được số giây và số beat (2–12).
- **Skill Hook AI cài tự động**: `DramaCut.command` cài 4 skill vào `~/.codex/skills` và cập nhật khi có bản mới, không ghi đè skill riêng của máy.
- **Dùng được trên máy cả team**: máy chưa có skill riêng vẫn chạy; `docs/TEAM.md` có bước chuẩn bị Hook AI.
- **Thẻ đang gen trong Đa luồng nổi rõ**: viền sáng xanh chạy quanh, bước hiện tại (Gửi ref, Xếp hàng, Đang tạo), đồng hồ chạy và thời gian lần trước; các tab ghi số hook đang gen.
- **Thanh quy trình** chỉ còn dấu tích, về ban đầu khi ở Nguồn phim, có ánh sáng xanh chạy quanh viền khi đang xử lý.
- **Nhật ký sử dụng mới**: token GPT/Gemini, biểu đồ theo ngày, theo tác vụ, theo model; bảng rộng hơn, mở ngay không chờ Higgsfield.
- **Sửa: Kling 4.5 và Kling Image 4.0 nhận đúng thẻ ảnh ref** theo cú pháp riêng của từng model.
- **Sửa: mở Hook AI từ Studio bản dev (cổng 5173) bị từ chối mọi lệnh AI (403).**

## F20 · Phim sub cứng: không cần SRT, không Whisper (19/12/2026)
- **Phim có sub in sẵn trong hình** (vd. Bound by the Blood Pendant): quét phim tự nhận ra (đọc thử 32 khung), Wizard bước 1 có hàng **Phụ đề: File SRT / Sub cứng** để đổi tay. Không còn báo "thiếu SRT".
- **Đọc sub trên hình bằng OCR** (Vision của macOS, chạy trên máy, không tốn Claude): mốc câu đúng lúc chữ hiện/tắt (±1/6 giây), nên không cắt ngang câu và kẹp đầu/đuôi tập đúng như phim có SRT. Bỏ thẻ tên nhân vật, chữ trong cảnh, logo. Khoảng 1 phút cho mỗi tập 2 phút.
- **Xuất body + hook dạng XML, không xuất SRT**, không dịch sub (tránh sub chồng 2 lớp trong Premiere). Claude đọc sẵn câu OCR trong digest, không tự mở video.
- Studio không vẽ sub đè lên sub cứng; thumbnail và ảnh ref nhân vật cho hook AI tránh khung đang có chữ.
- **Sửa: tập 25 fps trong sequence 30 giờ dựng theo thời gian thật**, không Interpret (trước đây chạy nhanh 20% trong Premiere).

## Sửa lỗi cho team: SRT, video HEVC, tự xuất (14/12/2026)
- **Nhận folder SRT đúng hơn**: gợi ý folder tìm sâu 3 cấp (vd. `~/Downloads/Phim/12.Tên/video`). Chọn folder bằng tay thì hộp thoại đoán luôn folder tập + SRT, không còn báo nhầm "Chưa thấy folder SRT". Tìm được SRT ở folder con, SRT chia theo ngôn ngữ (ưu tiên EN), và không lấy nhầm SRT của phim bên cạnh.
- **Video gốc HEVC/H.265 tự phát được**: Studio và Hook Lab gặp tập trình duyệt không giải mã được thì tự dựng bản xem H.264 720p (giữ nguyên fps và mốc thời gian, cache trong `.dramacut/proxy/`), hiện % rồi phát tiếp. Các tập khác của timeline dựng sẵn nền.
- **Job xong tự xuất XML + SRT** ra thư mục output (mặc định `~/Downloads/claude_output/<MÃ>_BatchNN`, đã có thì `_2`, không ghi đè), toast có nút **Mở folder**. Hàng đợi có nút **Mở folder xuất**; xuất không được (plan lỗi chặn, thiếu bản dịch sub) thì nhắc mở Studio bấm Xuất.

## Share cho team: tự cập nhật, cài cho editor, hướng dẫn team (03/12/2026)
- **Tự cập nhật khi mở app**: `DramaCut.command` kéo bản mới nhất của `main` từ GitHub trước khi chạy, có bản mới thì tự cài thư viện và build lại. Bỏ qua (vẫn mở bản đang có) khi mất mạng, chưa có quyền repo, đang ở nhánh khác hoặc có file sửa dở. Tắt bằng `DRAMACUT_NO_UPDATE=1`.
- **`CaiDat.command` hỏi Editor hay Người phát triển**: editor bỏ codegraph và plugin agent-skills, cài nhanh hơn. Kiểm tra thêm Command Line Tools (cần cho công cụ nhận diện người/mặt).
- **`docs/TEAM.md`**: hướng dẫn cho editor (clone, cài, đăng nhập Claude, kết nối Higgsfield, sự cố hay gặp). README dẫn link.

## Hook thêm kiểu sensational sexy, chia đều 3 kiểu (29/11/2026)
- **Kiểu hook thứ 3 `sexy`** (sensational sexy): khoe dáng, khoe outfit gợi cảm ngay giây đầu (bikini, đồ bơi, váy bó, tạo dáng nhìn camera, nhiều mỹ nhân lên hình liên tục). Vẫn là nhân vật có trong phim, không khỏa thân.
- **Chia đều 3 kiểu** combat căng não · hôn/cảnh nóng · sensational sexy: Claude luân phiên chọn, số hook mỗi kiểu lệch tối đa 1 (6 hook = 2/2/2). Phim thiếu kiểu nào thì bù bằng kiểu khác và ghi lý do.
- Hook Lab có thêm loại cảnh **Sensational sexy** (vi/ko/en), tài liệu hook ghi đúng loại.

## F18 · Sub đa ngôn ngữ EN · JP · KR · CN, chỉ phân tích tập đã chọn (22/11/2026)
- **Xuất sub dịch**: chọn EN · JP · KR · CN (chọn nhiều) ở Cài đặt, Tạo output hoặc hộp Xuất. Mỗi ngôn ngữ thêm một file `<tên>_EN.srt`, `_JP.srt`, `_KR.srt`, `_CN.srt` (Trung giản thể) cạnh SRT gốc, cùng mốc thời gian nên không lệch sub.
- **Dịch tiết kiệm**: Claude dịch theo tập, một lượt ra mọi ngôn ngữ, gộp nhiều tập một lượt. Bản dịch lưu theo phim: batch sau không dịch lại. Lượt dịch dùng chế độ gọn (không nạp system prompt + tool của Claude Code): 2 tập Gold Digger × 3 ngôn ngữ còn ~0,02 USD giá niêm yết, ~20 giây.
- **Chọn model + effort cho việc dịch** ngay trong khối Claude (hàng "Dịch sub"), mặc định Sonnet · Thấp.
- **Ngắt dòng đúng từng tiếng**: Nhật/Trung ngắt theo ký tự, không để dấu câu hay trợ từ mở dòng; Hàn không để danh từ phụ thuộc (게, 것…) mở dòng; số ký tự mỗi dòng chỉnh được ở Cài đặt.
- Hàng đợi có chặng **Dịch sub** sau Claude; hộp Xuất báo ngôn ngữ nào còn thiếu tập và nút **Dịch n tập rồi xuất**.
- **Chỉ phân tích đúng tập đã kéo chọn**: body đã chọn khoảng tập riêng thì job chỉ xem ảnh / quét hook / đọc SRT các tập đó (+1 tập đệm), không còn làm cả khoảng body. Bước Xem lại có khối **Tập sẽ phân tích** cho thấy tập nào xem ảnh, tập nào chỉ đọc SRT, tập nào bỏ qua.
- **Sub gốc lấy sẵn**: quét phim tự nhận ngôn ngữ SRT có sẵn (thường tiếng Anh), chip đó ghi **Gốc** và luôn xuất `<tên>.srt`, không dịch, không tạo file trùng. Mặc định không chọn ngôn ngữ nào = chỉ sub gốc.
- **Sửa: SRT đặt tên kiểu `EP10_EN.srt` không ghép được vào tập** (báo "Thiếu SRT" dù đã chọn folder SRT): tên file có đuôi ngôn ngữ (`_EN`, `.eng`, `(KR)`…) giờ đọc đúng số tập. CKI1: ghép 49/50 tập.
- Whisper tự nhận ngôn ngữ (phim gốc Hàn/Nhật/Trung không còn bị nghe như tiếng Anh).

## F17 · Cắt mượt hơn, giữ khoảng lặng, hook 15–20s (12/11/2026)
- **Hết giật frame ở điểm chuyển**: tool tự căn mọi điểm IN/OUT về đúng frame đổi shot sau khi Claude lên plan, không còn dính 1–6 frame của shot bên cạnh.
- **Giữ khoảng lặng và hồi tưởng trong body**: Claude không còn cắt các đoạn không thoại (nhìn nhau, khựng lại, phản ứng) và cảnh hồi tưởng giữa tập; Studio nhắc nếu body vẫn bỏ.
- **Hook 15–20s**, frame đầu là khoảnh khắc móc mạnh nhất (vào thẳng hành động, không dạo đầu). Hook quá 21s bị chặn, Claude tự cắt lại.
- Studio nhắc thêm: chớp hình ở mép đoạn, jump cut giữa cùng một shot, hook mở giữa shot.
- **Sửa hook/body lệch đoạn trong Premiere** khi tập có fps khác xa sequence (vd. tập 24fps trong sequence 60fps, tập 50fps trong sequence 24): XML giờ mở đúng đoạn như trong Studio. Batch đã xuất trước đó có loại tập này cần xuất lại.
- Fade âm thanh ở điểm cắt có trong builder, tạm tắt mặc định chờ thử trong Premiere.
- **Ảnh ref hook AI nét hơn**: tool tự lấy frame nét nhất quanh giây đã chọn (không lấn shot khác); Claude chọn ảnh nhân vật trung cảnh/toàn thân, rõ mặt và dáng.
- **Hook bám phim hơn**: cảnh của nhân vật chính và xung đột chính, dồn lên cao trào; ưu tiên combat quyết liệt, giật gân; cảnh nóng chỉ khêu gợi và phải là cảnh có thật trong phim. Skill bản Cowork cập nhật theo.

## Body theo loại hook, xuất từng phần (09/11/2026)
- **Mỗi loại hook một body**: B1 cho video A, B2 cho B, B3 cho C (10 video 4:3:3 → 4/3/3, 6 → 2/2/2, 4 → 2/1/1); video cùng loại dùng chung body, chỉ khác hook. Mỗi body chọn được **tập từ…đến** (hoặc Tự động) trong dải miễn phí và độ dài riêng.
- **Thêm body** khi tăng số video (đổi loại được), vòng tỉ lệ A:B:C tự cập nhật theo body; kéo vòng thì số video từng body đi theo. Sửa lỗi bảng body lưu sai số đã sửa.
- **Xuất từng phần** trong Studio: chọn **Chọn phần** rồi tick creative / body vừa sửa (phần đang mở đã tick sẵn) để chỉ xuất XML + SRT của phần đó, đã có thì tạo `_2`, không ghi đè. Chọn folder xuất tùy ý, tool nhớ folder cho lần sau.
- **Ô chỉ tiêu** số nằm giữa ô.
- **Hook Lab dải thẻ ngang**: khi sidebar mở, danh sách hook thành dải thẻ ngang dưới ô tìm (phim › batch, số A/B/C mỗi batch, chip loại màu + vạch màu ở đáy thẻ, ←→ để chọn); thu sidebar thì về cột dọc. Thu / mở sidebar chuyển động mượt kiểu Apple: khung sidebar, vùng làm việc và từng thẻ hook cùng biến hình sang chỗ mới.
- **Xuất hook riêng** trong Studio: nhóm "Hook riêng" ở Chọn phần để tick đúng hook A/B muốn xuất (chỉ đoạn hook, tên như chế độ Chỉ xuất hook), bên cạnh nhóm Body và Creative.
- **Thanh 6 chặng của Xưởng hook AI** mới: đường ray sáng dần theo việc đã làm, chặng đang chạy có vệt chạy + đồng hồ, mỗi chặng có dòng trạng thái.
- **Sửa Xưởng hook AI**: gen video không còn tắt im lặng (lý do lỗi hiện ngay ở khu kết quả, ô "đang tạo" trong lưới); prompt gửi thẳng lên Higgsfield; chấm điểm đọc đúng số liệu Virality Predictor.

## F16 · Hook Lab thành xưởng làm hook AI (09/11/2026)
- **Bỏ bảng Kanban**: bên trái là danh sách hook theo phim › batch có chip trạng thái; chọn hook phim (A/B) xem đoạn nguồn lớn, chọn hook AI (C) mở **Xưởng hook AI**.
- **5 chặng như Tạo output**: Ý tưởng → Phương án → Ảnh khởi đầu → Video → Xuất. Chặng chưa mở được có ghi lý do.
- **Ảnh nhân vật cắt sẵn**: mỗi nhân vật 3 ảnh toàn thân, outfit, mặt cận lấy từ frame rõ mặt nhất; chọn lại frame ±3 giây được.
- **Chat với Claude ngay trong tool**: chọn model (logo Claude) + effort, chữ chạy dần, gợi ý nhanh, Claude đề xuất phương án thành thẻ để chọn.
- **Gen ảnh rồi video qua Higgsfield** (kết nối trong Claude): chọn model, tỉ lệ, độ phân giải, thời lượng; luôn báo giá credit trước khi gen; theo dõi tiến độ từng bước; chọn kết quả, gen lại.
- **Đủ model của Higgsfield**: 32 model ảnh + 32 model video (Grok Image 2.0, Nano Banana, Seedream 5, FLUX 3, Kling 4.0, Veo 3.1, Wan 3.0, Gemini Omni…), có ô tìm và nhóm "Đề xuất cho hook". Độ phân giải ghi rõ 480p / 720p / 1080p / 2K / 4K, chất lượng chọn riêng, đủ tỉ lệ theo từng model.
- **Credit hiện ngay khi kéo thời lượng** hoặc đổi số ảnh. Model có lượt gen không giới hạn mang nhãn **Unlimited** (gradient xanh hồng). Tìm model theo từng từ ("kling 3").
- **Chọn nơi xuất hook AI**: thư mục batch của creative (mặc định) hoặc thư mục khác bằng hộp chọn folder, nhớ các thư mục gần đây, tuỳ chọn tạo thư mục con theo creative, xem trước đường dẫn ghi thật.
- **Gõ @ trong prompt để gắn ảnh**: chọn ảnh nhân vật / bối cảnh / ảnh đã gen, `@Image1`, `@Image2`… tô màu nổi để dễ nhận.
- **Chấm điểm hook bằng Virality Predictor** (chặng mới trước Xuất): đưa tối đa 4 video ≤15 giây cho Higgsfield phân tích phản ứng não người xem, xem điểm realtime (Engagement, Virality, Hold rate, giây hook mạnh nhất, 5 vùng não), Higgsfield gợi ý video hay nhất để xuất.
- **Xuất thẳng vào batch**: ảnh khởi đầu + video vào `<batch>/<creative>/AI_Hook/`, không ghi đè; hook tự chuyển Xong + Đã dùng.

## Phát hành GitHub (08/11/2026)
- README mới: banner, quy trình, hướng dẫn cài, ảnh demo sáng/tối và GIF cho từng tính năng chính (`docs/media/`).
- Bỏ khỏi repo thư mục rác `.history/` và `test-results/` (thêm vào `.gitignore`).

## F15 · Chọn model cho từng việc, chỉnh giao diện (07/11/2026)
- **Chọn model + effort riêng** cho chọn hook, dựng body và brief hook AI ngay ở bước Yêu cầu khi tạo output (Fable, Opus, Sonnet, Haiku kèm logo Claude; effort kéo 5 nấc). Có sẵn 3 kiểu Tiết kiệm / Cân bằng / Chất lượng; giống nhau thì vẫn chạy 1 lượt như cũ, khác nhau mới tách lượt. Mặc định đặt ở Cài đặt › Công cụ.
- **Logo mới** sáng/tối và icon tab trình duyệt mới.
- **Nút Claude** trên thanh trên dùng logo Claude: sáng màu khi đã kết nối, xám khi chưa; bấm xem phiên bản, gói, model mặc định, lệnh cần chạy.
- **Thanh bên**: mục đang chọn có vạch xanh gọn; thu gọn thì rê chuột thấy giọt kính xanh nhạt trượt mượt.
- **Thư viện**: bảng Tất cả phim lên ngay dưới các thẻ số; mọi thẻ bấm được và có chú thích; số "Tập đã phân tích" giờ đúng (trước luôn 0) và tự cập nhật khi job xong.
- **Viền chạy** nhẹ cho phim đang có job chạy và poster phim đang chọn.
- **Studio**: Home / End về đầu / tới cuối timeline, khung xem to hơn, nút "nhắc" bấm ra danh sách ngay.
- **Intro khi mở app**: logo DramaCut vẽ nét và ghép chữ, rồi bay về và gắn gọn vào góc thanh bên, thanh nạp phát sáng; Thư viện hiện ra với số liệu nhảy số và biểu đồ mọc lên. Bấm phím bất kỳ để bỏ qua, tắt được ở Cài đặt › Giao diện.
- **Nền sao lấp lánh** sau lớp kính: sáng lên khi rê chuột, bấm vào khoảng trống để bung tia sáng; chữ và thẻ vẫn rõ. Tắt được ở Cài đặt › Giao diện. Icon tab trình duyệt to hơn.
- **Hàng đợi mới**: thẻ job có poster, bảng theo dõi trực tiếp với vòng % và 4 chặng Đo → Frame → Thoại → Claude, lưới tập nhìn là biết tập nào xong / đang chạy / lỗi, log mở sẵn có lọc nhanh và tự theo dòng mới.
- **Báo cáo**: tab Creative có dải tóm tắt (tỉ lệ A/B/C bấm để lọc, trạng thái giao, tổng thời lượng); tab Thống kê có KPI tuần này / chỉ tiêu và biểu đồ dạng thẻ có số trên cột.
- **Cài đặt**: menu bên trái đứng yên khi cuộn. Bong bóng chữ của pet sáng, dễ đọc hơn.
- **Thanh bên thu gọn**: giọt kính và nhãn hòa vào nhau như giọt nước, không còn che nhau. **Viền chạy** sáng quanh cả card phim đang chọn.

## F14 · Tiết kiệm usage Claude (06/11/2026)
- Một job tốn khoảng **1/8 usage so với trước**: chạy thử JEM Batch02 từ 4,95 USD xuống 0,57 USD (giá niêm yết), từ ~5,7 triệu xuống ~0,36 triệu token, plan đạt ngay lần đầu trong ~2 phút.
- Mặc định dùng **Sonnet**; đổi sang Opus ở Cài đặt › Công cụ khi cần chọn hook kỹ nhất.
- Claude chỉ đọc đúng các tập của batch (khoảng body + hook), dữ liệu được tool gom sẵn vào một file; tóm tắt tập lưu lại để batch sau dùng tiếp.
- Hàng đợi hiện model, số token và giá của mỗi job.

## F13 · Làm mới giao diện (06/11/2026)
- **Màu mới** trắng / xanh #0297DE / hồng #D83995 cho cả app, có icon riêng trên tab trình duyệt.
- **Thanh bên** gọn hơn: bỏ số phím tắt; thu gọn thành viên kính nổi, rê chuột thì tên mục "chảy" ra; chỉ tiêu có thanh tiến độ và tổng %; 12 bé pet cung hoàng đạo chạy qua lại kèm câu động viên (tắt được ở Cài đặt).
- **Icon** nét shadcn, mỗi màn và mỗi bộ lọc một icon riêng, hết trùng.
- **Studio** dựng được ngay trong tool: tab Đoạn (nhích In/Out từng frame, cắt, chèn, đổi hook, xóa), tab Sub (bấm câu để tua), tab Đánh dấu (phím M); thanh công cụ có dao cắt (C), bật/tắt bám shot (S), nhảy tới timecode. Phím tắt gom vào một bảng (nút Phím tắt hoặc `?`).
- **So sánh B1 | B2** gọn một màn, không phải cuộn: hai player + bảng điều khiển chung (phát cả hai, chọn tiếng, khóa đồng bộ, chênh lệch), hai timeline chung một thước.
- **Thư viện** mở đầu bằng tổng quan (creative 7 ngày, job đang chạy, cảnh báo bấm để lọc, tập đã phân tích), hàng "Tiếp tục làm" bằng poster, xem Bảng hoặc Lưới.
- **Hook Lab** kéo thả như Jira: khe thả mở ra đúng chỗ, các thẻ khác dạt ra mượt, thu gọn cột.
- Test: 559 unit test, 686 e2e (thêm Studio công cụ, so sánh, Thư viện tổng quan, Kanban).
- **Đợt 2**: Thư viện thành dashboard (KPI có xu hướng tuần, chỉ tiêu theo phim, hoạt động gần đây, thẻ Tiếp tục làm rõ chữ); trang Tạo output có danh sách giàu thông tin + xem trước + gợi ý batch + "Dùng lại cài đặt batch trước"; Hook Lab: hook vào cột Xong thì pet chạy ăn mừng, gợi ý phím lên cạnh bộ lọc; thanh bên thu gọn nằm giữa.

## F12 · Hoàn thiện, bảng lệnh, trợ năng, đóng gói (05/11/2026)
- **Mở app bằng double-click** `DramaCut.command`: tự kiểm tra máy, lần đầu tự cài thư viện + build, bật app và mở trình duyệt. `npm run doctor` kiểm tra máy bất cứ lúc nào (✓/✗ kèm lệnh sửa). README viết lại cho người mới (~15 phút từ cài tới chạy).
- **Bảng lệnh ⌘K** ở mọi màn: gõ "tạo output jared", "mở batch 03", "tối", "copy scenario GD_V9"… Không dấu, gõ mã phim cũng ra. **`?`** mở bảng phím tắt. Trong Studio, cắt bằng `B` (⌘K giờ là bảng lệnh).
- **Studio**: nút **Bản kiểm** (540p có sub như bản xuất); báo rõ khi trình duyệt không phát được video gốc (HEVC); rê chuột trên timeline hiện frame thật; bấm `B` rồi `Delete` liền tay không mất thao tác; mở cùng job ở hai tab thì tab kia tự cập nhật; QA bắt cả hình đứng ngắn ngay điểm cắt; nhắc khi hai creative dùng trùng hook; chặn tập nhánh (bad ending) vào body.
- **Hook Lab**: kéo hoặc ⌥↑/⌥↓ để sắp thứ tự thẻ trong cột; chọn lại frame đi đúng từng frame của tập 50/60 fps; Claude ghi luôn loại cảnh (hôn, đánh nhau, cứu…).
- **Báo cáo**: batch làm tay chỉ có CutPlan.md vẫn lên bảng; cùng Report.csv chép hai nơi chỉ đếm một lần; chỉ tiêu tự gắn lại khi phim quét lại ra id mới; quét ngược phân biệt được hook A với B.
- **Hàng đợi**: ẩn job đã xong/hủy khỏi danh sách (dữ liệu vẫn giữ). **Cài đặt**: bật/tắt thông báo macOS, số lượt tối đa của Claude.
- **Giao diện**: kính "liquid" (ánh sáng theo chuột, viền sáng, logo khúc xạ, nút chính có ánh kính), nền poster mờ theo phim đang làm, tự dừng hiệu ứng khi chuyển sang app khác; toast gọn (tối đa 3, gộp câu trùng, lỗi có nút gỡ); lỗi tải có nút Thử lại; Tạo output bước 2–4 có bảng chi tiết bên phải.
- **Trợ năng**: kiểm tra tự động (axe) mọi màn × sáng/tối × Kính/Trong/Đặc không còn lỗi; chữ đủ tương phản 4.5:1; Tab đầu tiên "Bỏ qua tới nội dung"; tooltip không bị cắt ở mép màn.
- **An toàn**: server từ chối request từ trang web lạ (Host/Origin), chống DNS rebinding.
- **Hiệu năng**: timeline Studio 60 fps khi zoom/cuộn; render bản kiểm, quét ngược và phân tích dùng chung một khe việc nặng (không chạy hai ffmpeg nặng cùng lúc).
- **Đợt 2 (trả hết nợ)**: Claude không còn bị từ chối ghi plan khi thư mục phim có `) ` trong tên (luật quyền qua `--settings`); Claude lên plan song song với bước máy của job khác; thumbnail ưu tiên khung có mặt nhân vật (Vision của macOS); thanh tiến độ Frame/Whisper chạy đều; chỉnh số luồng Whisper trong Cài đặt. Đã nghiệm thu thật trọn luồng Gold Digger + chế độ chỉ xuất hook.
- Test: 537 unit test; e2e thêm palette, a11y (43), đo FPS, ma trận ảnh 330 (thêm chế độ Trong + Hàng đợi / Studio / Hook Lab / Báo cáo).

## F11 · Báo cáo, đặt tên export, quét ngược, thống kê (05/11/2026)
- **Màn Báo cáo** (⌘6) có 4 tab. **Creative**: mọi creative của mọi phim trong một bảng như sheet lead (batch làm trong tool lẫn batch cũ trong `EDL_Cuts`), lọc theo phim / tuần / loại / trạng thái, **Copy cột Scenario** để dán thẳng vào sheet, **Xuất CSV** đúng các dòng đang xem.
- **Đặt tên export**: chọn folder Output → bảng xem trước tên `video<ID>_hypereels_en_<giây>s_1080x1920_<editor>_<ngày>.mp4` theo đúng thứ tự Output1, Output2… Output_6 → bấm Đổi tên. Không bao giờ đè file đã có, có **Hoàn tác**, lịch sử đổi tên, ghi vào story bible. ID là một bộ đếm chung, tự tăng.
- **Quét ngược**: chọn video đã export, tool so khung hình với các tập gốc để biết video dùng hook AI hay payoff tập nào, body từ tập mấy, end card dài bao nhiêu; hiện thành dải màu theo tập. Sửa tay được vai trò từng đoạn và chữ scenario.
- **Thống kê**: creative đã giao theo phim (A/B/C), theo tuần, tiến độ chỉ tiêu.
- Sidebar, Thư viện và Tạo output hiện **số creative đã giao thật** trên chỉ tiêu (✓ khi đủ); Thư viện có cột **Batch**.
- Nghiệm thu thật: quét ngược 6 video Gold Digger đã giao ra đúng bảng scenario trong story bible; đổi tên 6 video ra đúng tên 90035–90040.
- Test: 486 unit test, 535 test Playwright.

## F10 · Hook Lab (04/11/2026)
- **Màn Hook Lab** (⌘5): mọi hook Claude đề xuất ở các job trên bảng 3 cột Ý tưởng → Đang gen → Xong. Kéo thẻ sang cột khác (hoặc ⌥← / ⌥→), trạng thái lưu vào `hooks.json` của job, mở lại vẫn còn.
- Thẻ: loại A/B/C (dải màu ở mép như nhãn clip), creative gắn, tiêu đề, độ nóng (romance / hot / very hot), ảnh ref thu nhỏ; A/B có loại cảnh (hôn, đánh nhau, cứu, vả mặt, bắt quả tang) và độ dài đoạn.
- Lọc theo phim, loại, mức độ (có số đếm), tìm không dấu; đánh dấu **Đã dùng**.
- Chi tiết: ý tưởng, start frame, nhịp theo giây, overlay, **prompt + negative có nút Sao chép** (đúng nguyên văn), ảnh tham chiếu, nối với cliffhanger. A/B: phát đoạn nguồn ngay trong Inspector, nút mở creative trong Studio.
- **Ảnh tham chiếu**: xuất PNG full-res đúng frame vào `_Refs/`; bấm một ảnh để chọn lại frame trong ±3s (xem trước từng frame) rồi xuất. Tài liệu `<V>_Hook.md` + `_Docs/<SHOW>_Hook_Ideas.md` ghi vào batch; Xuất ở Studio tự kèm cả hai.
- Test: 446 unit test, 493 test Playwright.

## F09 · Preview tức thì khi sửa (04/11/2026)
- Player Studio phát thẳng video gốc theo các đoạn của timeline: mở timeline là xem được ngay, cắt / kéo mép / xóa / đổi hook xong là phát bản mới liền, không còn màn "Đang dựng preview".
- Đang phát mà cắt (B) thì vẫn phát tiếp, không khựng. Sub hiện chồng lên hình theo đúng câu sẽ xuất; hook AI loại C là màn đen có nhãn.
- Không còn cần ffmpeg-full để xem Studio.
- Test: 420 unit test, 451 test Playwright (bỏ 6 ảnh + 1 test của màn "đang dựng preview").

## F09 · Studio chỉnh sửa + QA + Xuất (03/11/2026)
- **Sửa ngay trong Studio**, không cần sửa lại trong Premiere: kéo mép đoạn để đổi IN/OUT, mép tự hút về điểm đổi shot gần nhất (±0.5s, OUT sớm 0.1s, IN muộn 0.05s như luật của skill), dừng ở mép câu nếu sắp cắt ngang thoại (giữ ⌥ để bỏ qua), có nhãn TC nổi theo mép.
- **B** hoặc **⌘K** cắt đôi đoạn tại playhead, **Delete** xóa đoạn (đoạn sau dồn lên), **⌘Z / ⇧⌘Z** hoàn tác / làm lại. Mọi thay đổi tự lưu; lần sửa đầu giữ bản Claude (`plan.claude.json`), menu "…" có **Về bản Claude**.
- **Thêm đoạn** từ tập khác (chọn tập trong khoảng body, kéo IN/OUT trên dải contact sheet), **Đổi hook** loại A/B từ các cao trào Claude đã ghi (hook 15–30s trong một tập), **đổi body** B1/B2 của creative, **Sub 1/2 dòng**.
- Body dùng chung: sửa B1 đổi mọi creative dùng B1, Inspector ghi rõ "Sửa đoạn này đổi N creative".
- Mỗi lần sửa, timeline + sub dựng lại ngay theo đúng builder, luật nghiệp vụ chạy lại; lỗi hiện ở thanh trên, trên timeline (tam giác ở đúng đoạn) và trong Inspector (luật tên tập có nút **Sửa tên**). Preview tự dựng lại, bản cũ đang chờ bị bỏ.
- **QA điểm cắt** trong Inspector: frame IN và OUT−1 thật của từng điểm cắt, báo frame đen/trắng ngay tại điểm cắt, đoạn < 1s, đứng hình ở đuôi.
- **Nút Xuất** trên thanh trên: "Xuất vào … [Đổi]" như Tạo output, ghi XML + SRT mỗi timeline, `_All.xml`, `_Docs/`. Mọi file ra từ cùng một lần dựng nên **SRT luôn khớp XML**. Thư mục đã có thì không ghi đè, xuất vào `_2`. Còn lỗi thì khóa nút và liệt kê lỗi. Tùy chọn **Chỉ xuất hook** (`<SHOW>_HooksNN`). Xong có toast "Mở trong Finder"; story bible được thêm mục "Output đã giao".
- Nghiệm thu thật: job JEM_b02 trên bản sao (video symlink): kéo mép, cắt, xóa, đổi hook, thêm đoạn, hoàn tác, về bản Claude; xuất 19 file giống từng byte bản build của job.
- Sửa sau review: lưu an toàn hơn khi server từ chối hoặc mất mạng, Xuất chỉ chạy khi đã lưu, hai lần Xuất cùng lúc không bao giờ ghi chung thư mục, story bible không bao giờ bị ghi đè khi đọc lỗi, tên plan lạ không ghi ra ngoài thư mục xuất.
- Test: 417 unit test, 454 test Playwright.

## F08 · Studio xem kết quả (03/11/2026)
- **Màn Studio** mở từ "Mở Studio" ở Hàng đợi (hoặc mục Studio: tự mở job xong gần nhất): bên trái B1, B2 và các creative (ô A/B/C, scenario, độ dài).
- **Preview 540p có sub in lên hình**, tự dựng lần đầu mở (4 phút preview ~14 giây), có thanh tiến độ; dựng một lần rồi lưu lại, plan đổi mới dựng lại. Clip 50/60 fps chạy đúng thời gian thật, 23.976 tự Interpret như Premiere.
- **Timeline**: track Hook (A xanh, B xanh nhạt, C sọc "AI hook Ns"), Body tô màu theo tập, Sub (câu bị cắt ngang viền đỏ), sóng âm; thước timecode; phóng to/thu nhỏ (⌘+/⌘−, pinch, nút), cuộn ngang; rê chuột thấy ô contact sheet + câu thoại; bấm đoạn → player nhảy tới đó.
- **Player**: Space, J/K/L (nhấn lặp nhanh 2×/4×), ↑/↓ điểm cắt trước/sau, ←/→ từng frame, tốc độ 0.5–2×; "Câu đang phát" hiện to bên cạnh để soát sub.
- **So sánh B1 | B2** cạnh nhau, cùng thang thời gian, nút phát cả hai.
- **Inspector**: đoạn đang chọn (tập, file, TC nguồn và timeline, ảnh frame IN/OUT, lý do chọn từ hook + beat của tập), cảnh báo (CLIPPED, body ngoài khoảng, lỗi khi job "Cần xem"), ghi chú Claude (giả định, cắt đầu/đuôi tập).
- Cần thêm `brew install ffmpeg-full` (libass) cho sub trên preview; thiếu thì Studio hiện lệnh cài.
- Nghiệm thu thật: Gold Digger Batch03, cả 4 timeline khớp đúng từng frame với XML chuẩn; sub preview lệch < 0,2s so với Whisper nghe lại ở 6 câu rải đều.
- Theo góp ý: thanh cuộn mảnh đồng bộ cả app; màu tập đủ sắc kiểu nhãn clip Premiere, hook nổi nhất (A xanh, B magenta, C sọc đậm), áp cả vòng A:B:C ở Tạo output và thước tập Thư viện; kéo tua trên timeline (thước hoặc track), so sánh B1 | B2 tua cùng nhau.
- Test: 375 unit test, 432 test Playwright.

## F07 · Claude lên plan (03/11/2026)
- Máy phân tích xong là Claude Code tự chạy ngầm (skill `drama-ua-cut`, tài khoản đã đăng nhập): đọc thoại cả bộ, xem contact sheet các tập đã chọn, viết kế hoạch cắt và brief hook. Màn Hàng đợi hiện "Claude đang xem E3…", chấm Claude của từng tập sáng dần.
- Tool tự soát kế hoạch theo luật cứng; sai thì gửi Claude sửa một lần, vẫn sai thì job "Cần xem" và liệt kê lỗi. Đạt thì dựng nháp XML + SRT + CutPlan ngay (chưa ghi ra thư mục xuất).
- Claude chưa cài / chưa đăng nhập: báo rõ cách làm + nút Mở Cài đặt, không tốn lượt.
- Claude chỉ được ghi trong `.dramacut/` của phim; video gốc, repo, thư mục xuất không bị đụng.
- Chạy thật Gold Digger 4 video: plan đạt ngay lần đầu, body 4:13, A/A/B/C, sub không bị cắt ngang.
- Test: 350 unit test, 397 test Playwright.

## F06 · Phân tích máy + Hàng đợi (03/11/2026)
- Bấm "Phân tích & tạo output" giờ chạy thật: đọc phụ đề mọi tập, rồi với các tập được chọn tìm chỗ đổi cảnh, chỗ đen / đứng hình / lặng ở đầu và đuôi tập (đề xuất điểm cắt, không bao giờ cắt vào câu thoại), chụp contact sheet 72 khung một tấm có ghi số giây, sheet quét hook cho tập ứng viên hook, chọn thumbnail và poster đẹp hơn. Tập thiếu phụ đề thì Whisper nghe và tạo phụ đề.
- Kết quả lưu lại: chạy lại cùng tập mà video không đổi thì gần như tức thì (Gold Digger E1–E4: 82s lần đầu, 0s lần hai).
- Máy không nóng: mỗi lúc một việc nặng, ffmpeg 2 luồng cả lúc giải mã, giải mã bằng phần cứng của Mac (CPU trung bình ~40%).
- **Màn Hàng đợi**: danh sách job, mỗi tập 4 chấm Đo → Frame → Thoại → Claude kèm %, thời gian còn lại, log thu gọn lọc theo tập, Tạm dừng / Tiếp tục / Hủy / Chạy lại bước lỗi. Tắt server giữa chừng, mở lại thì chạy tiếp. Xong có thông báo trong app và thông báo macOS.
- Chấm trạng thái job trên thanh trên (đang chạy / lỗi / tạm dừng), bấm mở Hàng đợi. Tạo job xong mở thẳng đúng job đó.
- Thư viện: "Xóa cache phân tích" trong menu "…" (hỏi lại, nói rõ giữ gì).
- Bước Claude hiện "chưa bật", sẽ có ở F07.
- Test: 319 unit test, 360 test Playwright.

## F05 · Wizard bước 2–4 + tạo job (03/11/2026)
- **Chọn tập**: dải ảnh mọi tập, kéo để chọn khoảng Body và khoảng Hook trả phí (bàn phím dùng được), thấy ngay số tập và tổng thời lượng, cảnh báo khi hai khoảng chồng nhau. Tập nhánh phụ tự bỏ.
- **Yêu cầu**: số video (mặc định = chỉ tiêu) và vòng A:B:C kéo được (4:3:3, ưu tiên A); bảng body với độ dài từng body và số A/B/C mỗi body; độ dài hook AI, Time, mức gợi cảm; sub có xem trước xuống dòng bằng câu thoại thật; định dạng xuất riêng cho batch; ghi chú cho Claude.
- **Chỉ xuất hook**: không dựng body, không loại C, xuất vào `<SHOW>_Hooks<NN>`.
- **Xem lại**: tóm tắt, số tập đọc SRT / xem ảnh, ước tính thời gian và mức quota Claude, cảnh báo (body có thể thiếu, fps lệch cần Interpret, clip 50/60 fps không Interpret, thiếu SRT, đường dẫn có emoji/chữ Hàn), đổi thư mục xuất cho riêng batch. Bấm "Phân tích & tạo output" ghi `job.json`, số Batch và số V không bao giờ trùng.
- Nháp tự lưu theo phim, mở lại vẫn ở đúng bước. Không sang được bước sau khi dữ liệu sai, chân trang ghi rõ lý do (đủ 3 ngôn ngữ).
- **Luật hook A/B + clip realtime (quyết định 03/11/2026)**: builder dựng clip 50/60 fps theo thời gian thật (giống hệt bản Python), quét phim tự nhận ra clip này; bộ soát kế hoạch chặn hook ghép 2 tập, nhắc hook quá ngắn/dài, hiểu chế độ chỉ xuất hook.
- Test: 286 unit test, 333 test Playwright.

## F04 · Quét series + Thư viện + Wizard bước 1 (02/11/2026)
- Quét folder phim: đọc số tập từ tên file (`2_.mp4` → E2, `2_A` → E2.1, `2_B` → E2.2), đo thời lượng / fps / kích thước bằng ffprobe (3 file cùng lúc), tự tìm folder SRT cạnh bên và ghép theo số tập. Tên SRT bị đặt ngược (Gold Digger `2_A` dùng `2_2.srt`) vẫn ghép đúng nhờ so độ dài thoại với độ dài video.
- Cảnh báo: thiếu SRT, tên SRT lệch, SRT dài hơn video, fps khác số đông, trùng số tập, file không có số, file không đọc được, SRT thừa. Quét lại giữ những gì user đã sửa.
- Kết quả lưu `<folder video>/.dramacut/series.json` + thumbnail mỗi tập + poster; folder được thêm vào Thư viện.
- **Thư viện** dạng bảng: tìm, lọc có số đếm, sắp xếp theo cột, chỉ tiêu chưa có folder có nút "Quét folder", Inspector có thước thời lượng tập (rê chuột xem từng tập), danh sách cần chú ý, nền poster mờ.
- **Tạo output · bước 1**: chọn folder video/SRT bằng hộp thoại macOS, sửa tên / mã / loại, bảng ghép tập với ô vàng đúng chỗ lỗi, đổi SRT, đánh dấu nhánh phụ, Inspector giải thích từng cảnh báo.
- Cài đặt › Dữ liệu: danh sách phim, bỏ khỏi Thư viện (không xóa file).
- Component mới theo mẫu shadcn/ui viết lại bằng JS thuần (skill `shadcn-patterns`): bảng dữ liệu, thanh lọc, hover card, Item, Alert, Progress. Menu xổ lật lên khi gần mép dưới.
- **Thêm series bằng hộp thoại** ngay trong Thư viện (nút hoặc phím N): gõ vài chữ ("gd", "italian") là ra folder phim có trong Downloads kèm số tập và folder SRT, cùng các tên đã dùng; chọn số video 4 / 6 / 10, xem luôn luật chia body; bấm Thêm & quét là xong, không phải sang trang khác.
- Chỉ tiêu sửa ngay trong Thư viện (Inspector), menu "…" cho mở bảng ghép, quét lại, xóa chỉ tiêu, bỏ khỏi Thư viện.
- Cài đặt gọn hơn: thanh mục bên trái, bỏ bảng chỉ tiêu và mục Dữ liệu (đã chuyển sang Thư viện), định dạng xuất thành một hàng nút bật/tắt.
- **Tạo output ở thanh bên** mở danh sách phim để chọn, phim mở gần nhất ở trên cùng; trong trang có nút Đổi phim và dòng Chỉ tiêu kèm cách chia body (lấy từ lúc thêm phim).
- Thư viện: nút **Tạo output** trên từng hàng; thêm phim xong bấm luôn "Tạo output" trong thông báo.
- Thước thời lượng tập gọn hơn: chỉ đánh dấu tập lệch fps (vd. "E9 · 50 fps"), không còn nhãn đè nhau.
- Gợi ý tên phim không che nút Thêm; folder tư liệu không có SRT gom vào "Folder khác".
- Cài đặt › **Dữ liệu** trở lại: mở folder trong Finder, quét lại, bỏ phim (có hỏi lại), quản lý tên đã lưu.
- Chọn nhầm folder cha của phim thì tool tự quét folder con chứa các tập.
- Test: 227 unit test, 272 test Playwright.

## F03b · Xuất Premiere XML + chọn định dạng (02/11/2026)
- Builder xuất **Premiere XML** (FCP7 xmeml v4) cho mỗi body và creative, giống từng byte bản Python mới (trừ `<uuid>`). EDL giữ làm tùy chọn, ra đúng như bản cũ.
- Chọn định dạng xuất XML / EDL / SRT trong Cài đặt, mặc định XML + SRT.
- Thư mục xuất mặc định `~/Downloads/claude_output` (tên ASCII vì Premiere lỗi với đường dẫn có emoji/chữ Hàn): đổi bằng hộp thoại macOS, mở trong Finder, cảnh báo khi đường dẫn có ký tự lạ, báo lỗi khi không ghi được.
- Golden chuyển sang `build_cuts.py` bản XML, thêm plan `gd_batch03` (Batch03 thật); báo cáo đổi "EDL length" thành "Timeline length".
- `<SHOW>_All.xml`: import cả batch một lần, mỗi body một bin (body chung + creative của nó).
- Số body theo số video: ≤4 video 1 body ~4:00; từ 5 video B1 3:00–3:30 + B2 ~6:30, chia đôi số video, loại A/B/C chia đều giữa hai body. Bộ soát kế hoạch kiểm độ dài từng body, số video và độ đều của từng body, tên output khớp tập body.
- Hook AI (loại C) mặc định chừa 10s đầu.
- Sửa: Cài đặt không còn gửi lại mãi một giá trị server đã từ chối.
- Test: 161 unit test, 153 test Playwright (thêm 18 ảnh mục Xuất).

## F03 · Builder EDL/SRT + kiểm plan (02/11/2026)
- Builder JS `server/src/services/builder/` (timecode, srt, edl, report, index) port 1-1 từ `engine-reference/build_cuts.py`: fps theo từng clip, khoảng trống đầu cho hook AI loại C, body B1/B2, scenario, xuống dòng sub không mồ côi, cảnh báo CLIPPED / dropped sliver / body ngoài min–max. Dựng trong bộ nhớ, lỗi thì dừng trước khi ghi file nào.
- Golden test: 4 plan mẫu Gold Digger (2 legacy, mixed fps, A/B/C + B1/B2 sub 1 dòng) ra EDL (CRLF), SRT (UTF-8), CutPlan.md, Report.csv (BOM) khớp từng byte với bản Python. `npm run golden:update` sinh lại đáp án bằng python3.
- `plan-validate.js` + `schemas/plan.schema.json`: kiểm cấu trúc rồi luật nghiệp vụ (tập chỉ đi tới, thời gian trong tập chỉ tăng, body/hook A trong khoảng body, hook B trong khoảng trả phí, OUT ≤ thời lượng, body trong min–max, đúng B1/B2, tỉ lệ A:B:C, tên không trùng). Lỗi có mã luật + câu tiếng Việt, `formatErrors` ra danh sách gửi lại Claude.
- Test: 122 unit test (thêm 52).

## F02 · Server nền tảng + Cài đặt + kiểm tra môi trường (01/11/2026)
- Server: settings ở `~/Library/Application Support/DramaCut/settings.json` (ghi nguyên tử, kiểm giá trị, sao lưu khi file hỏng), lỗi API thống nhất `{error, code}`, log gọn mỗi request, SSE `/api/events` có heartbeat.
- Kiểm tra môi trường: ffmpeg, ffprobe, whisper-cli, model Whisper, Claude Code và trạng thái đăng nhập (`claude auth status`), có timeout và lệnh cài khi thiếu.
- Hộp thoại chọn folder macOS; `/api/media` phát file có Range, chỉ trong folder phim đã đăng ký.
- Màn **Cài đặt** đầy đủ: hồ sơ, chỉ tiêu theo phim, giao diện (thêm độ trong suốt, giảm trong suốt, mật độ, giảm chuyển động), công cụ. Tự lưu lên server, đồng bộ giữa các tab, không mất thay đổi khi reload hay mất server.
- Badge Claude trên thanh trên và chỉ tiêu ở cuối sidebar dùng dữ liệu thật.
- Test: 70 unit test, 131 test Playwright (186 ảnh), e2e chạy trên cổng và thư mục settings riêng.

## F01 · sửa sau góp ý (01/11/2026)
- Tooltip trên thanh trên và sidebar thu gọn không còn bị vùng làm việc che (thứ tự lớp).
- Ô chọn ngôn ngữ thành menu kính xổ xuống (Tiếng Việt / 한국어 / English, có dấu tích), nhãn KO đổi thành **KR**. Mọi ô chọn dùng chung component `menu-select` (bỏ `<select>` gốc của macOS).
- Phím tắt nhận theo phím vật lý: `[` `]` `⌘1–7` chạy ngay lần bấm đầu khi bật bộ gõ Telex hoặc tiếng Hàn.
- Đổi sáng/tối đồng loạt trong một khung hình (tắt transition lúc đổi), mesh vẽ bằng gradient thay cho blur 80px: đo ~92ms + 200ms chuyển màu → ~33ms.
- Nút thu gọn/mở sidebar nằm trong sidebar (cạnh logo); bỏ nút trùng ở thanh trên.
- Kính/Trong/Đặc khác nhau rõ hơn (độ trong, độ mờ, độ đậm mesh); menu và toast cũng đổi theo chế độ; Đặc tắt hẳn mesh. Dải sáng theo con trỏ trên kính đã hoạt động.

## F01 · Nền tảng + design system + shell (01/11/2026)
- Chốt hướng thể hiện **"Sổ dựng"** (kính chỉ ở khung, vùng làm việc nền đặc, bảng thẳng cột, thước thời lượng tập là điểm nhấn). Ảnh tham chiếu trong `docs/design-refs/`.
- Repo: `package.json` gốc với `dev` (server + web), `test`, `e2e`, `lint`, `build`. Server Express `127.0.0.1:4317` có `GET /api/health`; Vite proxy `/api`.
- Token SCSS (màu, chữ, khoảng cách, bo, bóng, motion, kính), theme sáng/tối/hệ thống, chế độ hiển thị Kính/Trong/Đặc, tôn trọng `prefers-color-scheme`, `prefers-reduced-motion`, `prefers-reduced-transparency`.
- Font tự host: Geist, Geist Mono, Pretendard (chỉ tải khi có chữ Hàn).
- i18n vi/ko/en đổi ngay không reload, lưu lựa chọn; hash router 7 màn + `#/dev/components`; store pub/sub; phím tắt `[` `]` `⌘1–7`.
- Shell: sidebar (thu gọn được), top bar (breadcrumb, giao diện, ngôn ngữ, chỗ cho trạng thái job và Claude), inspector, nền mesh động.
- Component: Button, Field, Select, Segmented, Toggle, Slider, Tabs, Badge, Tooltip, Skeleton, Empty state (minh họa line-art riêng mỗi màn), Kbd, Toast.
- Test: 18 unit test (Vitest), 7 test hành vi + 72 ô ma trận chụp màn hình (Playwright).
