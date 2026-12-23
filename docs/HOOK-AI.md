# Hook AI trong DramaCut Studio

Mở [Hook AI](http://127.0.0.1:4317/hook-ai/) trên máy đang chạy Studio. Khi mở lại ứng dụng, chạy `DramaCut.command` rồi bấm **Hook AI** trên thanh bên hoặc trong **Hook Lab**. Bấm logo DramaCut để quay về Studio.

## Từ phim đến video

1. **Nguồn phim** — Chọn thư mục có video và phụ đề hoặc mở **Thư viện Studio**. Chọn model, mức suy luận và số ảnh mẫu. Tùy chọn **Đọc nhanh từng tập** dùng Low để ghi chú từng tập và giữ mức suy luận đã chọn khi tổng hợp phim. Chế độ này vẫn lấy cùng số ảnh và phụ đề, nhưng ghi chú có thể kém chi tiết. Kiểm tra số tập dùng lại và số lượt AI dự kiến. Gõ `$` để chọn hướng dẫn, mặc định là `$drama-hook-director`. Kiểm tra ảnh và phụ đề trước khi gửi.
2. **Phân tích** — Đọc mạch truyện, căn cứ và giới hạn. Trình duyệt lấy 3–8 khung hình mỗi video giải mã được và đọc tối đa 2 MB mỗi phụ đề. Ảnh phân tích có cạnh dài tối đa 480 px. Với nhiều tập, ứng dụng gửi từng nhóm rồi tổng hợp, có thể dùng nhiều lượt AI. Không gửi toàn bộ phim hoặc âm thanh cho bước này. Tìm theo tập, nhân vật hoặc tình tiết để đối chiếu ảnh với ghi chú. Bấm **Sửa** để điều chỉnh mạch phim và **Viết ý tưởng từ tập này** để bắt đầu từ một tập.
3. **Ý tưởng** — Chọn **Đề xuất thêm** để tạo 1–6 ý tưởng ngắn trong một lượt văn bản, hoặc chọn **Viết tay**. Chọn hướng mở đầu và tập nguồn. **Đề xuất nhanh** giới hạn mức suy luận ở Medium và rút ngắn ghi chú khi lấy toàn phim. Bỏ chọn để giữ mức suy luận đã chọn. Đồng hồ hiển thị thời gian chờ. Bấm **Tiếp tục làm việc** để thu gọn trong khi chờ, giữ tab mở để nhận kết quả. Sửa tên, nhân vật, cú lật và điểm cắt. Bấm ảnh mẫu để chọn mốc. **Nhân bản** giữ bản gốc khi thử hướng khác. **Xóa** bỏ ý tưởng ngay, bấm **Hoàn tác** trên thông báo hoặc **Khôi phục ý tưởng** để lấy lại.
   - **Viết kịch bản** gửi riêng ý tưởng đang chọn, ghi chú phim và tối đa 18 ảnh để đối chiếu nhân vật. Studio tìm thêm ảnh gần mốc khi có video gốc. Từng kịch bản có thể chỉnh ở bản Việt hoặc hai cột Việt và Anh. Các mục thoại, âm thanh và điểm cắt có thể mở riêng. Khi ngừng nhập, dòng vừa sửa sẽ được gửi cho model để cập nhật bản dịch ở cột còn lại. Nếu dịch lỗi, bấm **Dịch lại** trong màn hình kịch bản. Mặc định 12 giây, 4 beat. Nút **Kịch bản mới** ở tab Ý tưởng đặt số giây và số beat cho các kịch bản viết sau đó.
   - **Viết lại** sửa cả kịch bản bằng AI, **Viết lại shot này** chỉ sửa một shot. **Bối cảnh & nhân vật** mở phần mô tả chung. Tên hook, dải shot và các nút chính đứng yên khi cuộn.
   - **Làm ảnh & video** cho xem ref trước khi chuyển. Studio soạn sẵn prompt từ dữ liệu hiện có. Tùy chọn viết lại bằng AI gửi thêm một lượt văn bản.
4. **Hình ảnh** — Chọn sheet, bối cảnh hoặc khung đầu. Đối chiếu ảnh nhận dạng với tóc, mắt, trang phục và phong cách phim. Nếu đủ dữ liệu, Studio gắn ảnh và đánh số thẻ tự động, ưu tiên trích lại ảnh có cạnh dài tối đa 1920 px từ video gốc. Khi thiếu ảnh rõ, dùng **Tìm ref**, **Trích khung** hoặc thêm ảnh thủ công. Sheet cần ít nhất một ảnh. AI vẫn có thể nhận nhầm người, nhất là khi trang phục thay đổi. Ảnh kết quả được liên kết với video của đúng hook. **Dùng ảnh có sẵn** (tên cũ là Nhập ảnh kết quả) nhận một ảnh đã hoàn chỉnh làm nơi khác làm kết quả của mục đang mở, không gọi AI và không tốn credit. Ảnh chỉ để AI nhìn theo thì thêm ở **Ảnh ref**.
5. **Video** — Chọn model, tỉ lệ, độ phân giải và thời lượng được hỗ trợ. Chọn **Ảnh ref** hoặc **Start / End**. Đổi thứ tự từ trái qua phải bằng kéo thả hoặc phím mũi tên. Rê chuột lên thẻ xanh để xem ảnh, bấm để đổi. Bảng **Ref cần cho hook này** liệt kê nhân vật, bối cảnh, khung đầu và clip chuyển động theo kịch bản, kèm trạng thái và nút làm hoặc gắn ảnh. Dòng nhắc trên nút **Tạo video** nêu ref chính còn thiếu, vẫn cho tạo khi đã đủ điều kiện của model. Thêm video ref nếu model nhận clip. Xem lại prompt, thẻ ảnh và video trước khi bấm **Tạo video**. Ở cả hai màn hình media, nút **Tạo lại** trên mỗi phiên bản cũ nạp lại model, ref và prompt của bản đó để chỉnh rồi tạo tiếp. Khi chưa có kết quả, **Tạo biến thể** sao chép cấu hình sang phiên bản mới. **Kho ref** mở các ảnh và clip có sẵn trong dự án.
6. **Đa luồng** — Thẻ hiện sẵn bộ ref sẽ gửi và nhãn **Đủ ref**, **Thiếu ref**, **Chưa có ref** hoặc **Cần sửa**; bấm ô trống để bổ sung. **Chọn đủ ref** tích mọi hook đã đủ và chưa có kết quả. Hook chưa chạy được bị tách riêng, không chặn hook khác. Bản lấy lại từ bản cũ giữ ảnh cũ cho đến khi bấm **Dùng ảnh mới**. Chọn loại đầu ra, lọc thẻ và kiểm tra danh sách đã chọn. Đặt số luồng rồi duyệt báo giá từng hook và tổng giá. Giữ tab mở đến khi hàng đợi gửi xong. Hạn mức thực tế do tài khoản quyết định.

**Lịch sử** chỉ có một nút, ở hàng tên phim. Danh sách ghi bản đang dùng, bản có kết quả và gom bản nháp vào mục thu gọn. Trên màn hình từ 1031 px, các bước sau Nguồn phim giữ trang đứng yên và cuộn riêng từng cột.

Tác vụ đang chạy hiện ở góc phải, cùng hàng với tên phim. Bấm vào để xem danh sách và nhảy tới đúng ý tưởng hoặc hook. Tải lại trang khi đang viết kịch bản sẽ ngắt lượt viết, ý tưởng vẫn còn để viết lại.

## Sửa prompt và tự cập nhật

- Trong **Hình ảnh** và **Video**, chọn **Tiếng Việt** hoặc **English** rồi sửa thẳng trong khung Super Prompt. Chỉ dòng vừa sửa được dịch sang ngôn ngữ kia. Bản tiếng Anh là bản gửi đi, nên Studio chưa cho tạo khi dòng tiếng Việt vừa sửa chưa dịch xong. **Dịch lại** dịch dòng đang chọn hoặc các dòng lỗi.
- Bản dịch dùng Gemini 4 Hydrogen khi tài khoản Google còn hạn mức, nếu không thì dùng model đang chọn.
- Kịch bản đổi thì prompt ảnh và video cập nhật khi mở bước đó. Câu tự viết được giữ nếu tìm được đúng câu kịch bản cần thay. Nếu không, Studio soạn lại cả prompt. Bấm **Hoàn tác** để lấy lại bản trước, **Dùng kịch bản mới** để cập nhật lại.
- Ảnh và video đã tạo không tự tạo lại, vì việc đó tốn credit. Sửa ý tưởng thì bấm **Viết lại theo ý tưởng mới** một lần để AI viết kịch bản mới.

- Ở **Phân tích**, bấm một ô tập để xem chi tiết. **Dùng tập này làm ý tưởng** mở bảng đề xuất với tập đó đã chọn sẵn.
- **Tập nên mở**: Trích khung ghi sẵn từng nhân vật và bối cảnh nằm ở tập nào, ví dụ `Blaze · EP2, EP4–5`, lấy từ ghi chú phân tích phim và mốc của hook (tính ngay, không gọi AI). Có thể chọn cả thư mục, Studio tự quét đúng tập. Quét xong mà thiếu ai thì cột đó ghi tập cần mở thêm. Phim chưa có ghi chú từng tập thì chỉ gợi ý quanh mốc của hook hoặc không gợi ý.
- **Trích khung → Tự động**: mở các tập có nhân vật, Studio quét tối đa 8 tập (ưu tiên tập hook dẫn tới), bỏ khung mờ, đen, trùng, rồi AI chọn cận mặt, nghiêng, toàn thân, trang phục cho hai nhân vật và các góc bối cảnh. **Mỗi khung nhân vật chỉ còn một người**: AI đánh dấu vị trí từng người, Studio cắt bỏ người bên cạnh, không tách được thì dùng khung dự phòng hoặc ghi **Chưa thấy**. Mỗi góc xét tối đa 4 khung, AI kiểm tra hướng mặt, phần thân thấy được và trang phục; nhãn thân ghi đúng thực tế (Nửa người, Gần toàn thân, Toàn thân), khung khác trang phục chỉ dùng khi không còn lựa chọn. **Bối cảnh** chọn theo nơi chốn, ánh sáng, vị trí và hành động trong hook, gồm Toàn cảnh, **Chỗ diễn** (nơi hai nhân vật đứng, ngồi), Góc khác và Đồ vật. Ba góc phòng giữ nguyên khung, có người thì ghi **có người**; prompt tạo bối cảnh đã yêu cầu bỏ người ra. Phim không có đúng nơi thì ghi **gần giống** và nêu thứ còn thiếu ở chân bảng. Mọi mục đều được tick sẵn, trừ mục đã có ảnh tạo; ref cũ còn trong Lịch sử. Dùng hạn mức Gemini/Codex, không tốn credit Higgsfield; có thể đóng bảng trong lúc chờ.
- Trong **Trích khung → Tự chọn**, bấm **Mở video các tập** để chọn một hoặc nhiều tập, rồi đối chiếu và lấy khung. **Khung đầu** là ảnh tùy chọn, trừ khi dùng chế độ Start / End.

## Thời lượng và beat

- **Thời lượng · 12s · 4 beat** mở bảng chỉnh. Đổi số giây thì số beat tự đổi theo (khoảng 3 giây mỗi beat), có ba gợi ý Chậm, Vừa, Nhanh. Bỏ tick **Tự chỉnh số beat** để giữ số beat.
- Kéo vạch giữa hai beat, hoặc dùng phím trái/phải, để dời điểm cắt mà không đổi tổng. Nút − / + ở từng beat cộng trừ thẳng vào tổng. Bước 0,5 giây khi kéo, mỗi beat ít nhất 1 giây, tối đa 12 beat và 60 giây. Beat đã khóa không bị xóa hay viết lại.
- **AI chỉnh lại cho khớp** viết lại mọi beat chưa khóa theo số giây mới. **AI chỉ viết beat mới** giữ nguyên chữ của beat cũ. **Tự viết / Giữ nguyên chữ** không gọi AI. Có thể ghi ý cho từng beat mới.
- Mỗi lần áp dụng tạo một phiên bản kịch bản mới, có **Hoàn tác**. Chỉ đổi mốc giờ thì prompt video giữ câu chữ và sửa mốc; đổi beat thì prompt được soạn lại.
- Đổi cho nhiều hook: các hook khác chỉ co giãn beat của chính chúng, không gọi AI. Bảng báo hook có model video chưa hỗ trợ số giây đó.
- Kịch bản lưu `lens` (giây từng beat). Thiếu `lens` thì chia đều, nên kịch bản cũ không đổi. Mã ở `beats.js`, `beat-plan.js`, `beat-write.js`.

## Dừng và viết tiếp

- **Dừng** có ở Đề xuất ý tưởng, Viết kịch bản, Viết lại kịch bản và Viết lại prompt. Studio tắt tiến trình AI trên máy; phần hạn mức AI đã dùng trước lúc dừng không lấy lại được.
- Nội dung đã nhập được giữ. **Viết tiếp** gửi một lượt mới với nội dung vừa chỉnh, không nối vào bản đang viết dở.
- Tác vụ tạo ảnh và video đã gửi sang Higgsfield không dừng được từ Studio.
- `POST /api/hook-ai/analyze/:id/stop` dừng lượt chạy nền; `/rewrite-hook` dừng khi trang đóng yêu cầu.

- **Dừng phân tích** ở bước 2 tắt các lượt đang chạy. Tập đã đọc xong được giữ, **Phân tích tiếp** chỉ gửi phần còn thiếu.

## Khi đang gen trong Đa luồng

- Gen từ **Hình ảnh**, **Video** hay **Đa luồng** đều hiện trên thẻ của hook: viền sáng chạy quanh, ref mờ phía sau, bước **Gửi ref → Xếp hàng → Đang tạo** và đồng hồ. Tab loại đầu ra ghi số hook đang gen.
- Higgsfield không trả phần trăm nên Studio không hiện %. **Lần trước mất** chỉ có khi trang đã theo dõi trọn một lượt cùng model và cùng số giây.
- Thẻ chỉ vẽ lại khi đổi bước (`card-run.js`).

## Khi gen thất bại

- `higgs.cjs` trả `reason` là trạng thái gốc của Higgsfield (`nsfw`, `failed`, `canceled`…) và `refunded` lấy từ `account transactions`. `gen-error.js` đổi thành lý do, cách sửa và nút. Tác vụ lỗi cũ chưa có lý do được đọc lại khi mở trang.
- `nsfw` là bộ lọc nội dung của Higgsfield. Họ không cho biết chi tiết bị chặn, nên thẻ chỉ liệt kê các nhóm từ dễ bị chặn có trong prompt. **Viết lại nhẹ hơn** mở bảng viết prompt với yêu cầu giảm cảnh thật sự, người dùng duyệt rồi mới gen.
- Giao diện luôn dùng `@image N`. Lúc gửi, `nativeTags` đổi sang `<<<image_N>>>` cho Kling 4.5 và `@image_N` cho Kling Image 4.0.

## Nhật ký sử dụng

- Mỗi lượt AI văn bản ghi một dòng vào `hook-ai/usage.jsonl` trong thư mục dữ liệu: tác vụ, model, số token do Codex hoặc `agy` báo, thời gian, trạng thái, tên phim và hook. Không ghi prompt hay câu trả lời. Lượt bị dừng không có số token.
- Ảnh và video lấy từ `hook-ai/jobs/` ghép với danh sách và giao dịch Higgsfield (100 mục gần nhất mỗi loại). Credit đã trừ phần hoàn. Lượt gen ngoài Studio không có trong nhật ký.
- Tab có token GPT và Gemini, biểu đồ theo ngày, token theo tác vụ và credit theo model. Phần trăm tính trên số token. Lịch sử ghi số đã dùng (đỏ) và số được hoàn (xanh).
- Nhật ký hiện ngay từ dữ liệu trên máy, rồi cập nhật Higgsfield phía sau (`?fresh=1`).
- Ngày 24/12/2026 đã khôi phục 103 lượt Gemini cũ từ phiên lưu của CLI (`restored: true`). Lượt GPT cũ chạy `--ephemeral` nên không có số để khôi phục.
- Trang trừ credit ngay lúc bấm theo giá đang niêm yết, rồi chỉnh khi có giá thật, hoàn lại nếu bị từ chối.

## Thanh quy trình

- Ở **Nguồn phim** mọi bước về trạng thái ban đầu. Ở các bước khác chỉ bước đã xong có dấu tích; rê chuột để đọc trạng thái. Khi có tác vụ chạy, một vệt sáng xanh chạy quanh viền thanh (đứng yên khi máy bật giảm chuyển động).

## Dữ liệu và credit

- Quyền truy cập dùng phiên đăng nhập trên máy với Codex CLI, Antigravity CLI (`agy`) và Higgsfield CLI trong dự án. Các skill nằm trong `skills-codex/`, `DramaCut.command` gọi `scripts/install-skills.sh` để cài vào `~/.codex/skills`; bản có sẵn hoặc đã sửa tay không bị ghi đè. Sửa skill cho cả team thì sửa trong `skills-codex/`. Máy chưa có thì Studio dùng hướng dẫn sẵn trong app, prompt viết lại bằng AI sẽ ít chỉ dẫn riêng theo model hơn.
- ChatGPT và Gemini ưu tiên phiên 5 giờ khi có dữ liệu. Hạn mức tuần vẫn hiển thị trong **Kết nối AI**. Thanh hạn mức đọc lại mỗi phút khi tab đang hiển thị và sau mỗi lượt AI. **Đã hết hạn mức** nghĩa là phiên 5 giờ hoặc tuần đã về 0%, kèm giờ mở lại và nút đổi sang model còn dùng được. **Hạn mức sắp hết** chỉ hiện khi còn hơn 0%. Số có nhãn **Bản ghi** là lần đọc thành công trước. Dấu gạch cho biết chưa đọc được dữ liệu. Danh mục model dùng danh sách CLI và thông số đã lưu, một số model chuyên dụng cần dạng đầu vào khác.
- Tại **Hình ảnh** và **Video**, bộ lọc và kích thước phiên bản nằm trên khung kết quả. Bấm **Tạo ảnh** hoặc **Tạo video** để gửi prompt và ref, sử dụng credit Higgsfield ngay nếu đủ số dư. Máy chủ lấy giá đúng cấu hình và kiểm tra số dư. Mỗi mã yêu cầu được xử lý một lần trong một giờ trên cùng tiến trình máy chủ. Riêng **Đa luồng** vẫn cần duyệt tổng giá trước khi chạy.
- Dự án, nháp, lịch sử và ref nhập từ máy nằm trong IndexedDB của trình duyệt theo địa chỉ và cổng. Dùng cùng trình duyệt, cùng địa chỉ và một tab khi chỉnh dự án. Sau khi mở lại có thể cần chọn lại video gốc để trích thêm khung. Tải riêng các kết quả và prompt quan trọng trước khi xóa dữ liệu trình duyệt.
- Máy chủ lưu media đã nhận trong `~/Library/Application Support/DramaCut/hook-ai/` theo mặc định. Khi mở lại dự án, ứng dụng tiếp tục kiểm tra các tác vụ đã có mã. Nếu bị ngắt trước khi nhận mã, kiểm tra Assets trên Higgsfield trước khi gửi lại để tránh tạo trùng.

## Kiểm tra phim nhiều tập

- Khi video và phụ đề nằm ở hai thư mục riêng, chọn thư mục video trước. Bấm **Thêm phụ đề** và chọn đúng một bộ phụ đề. Ví dụ, EP1.mp4 ghép với EP1_EN.srt. Kiểm tra danh sách ghép trong màn duyệt trước khi gửi. Nếu tập nào thiếu cả ảnh và phụ đề, Studio dừng để anh bổ sung nguồn.
- Mỗi nhóm gồm tối đa 8 video, 24 ảnh mẫu và 24.000 ký tự phụ đề. Một tập có phụ đề dài có thể xuất hiện ở nhiều nhóm. Với phim nhiều tập, từng nhóm phải trả về ghi chú cho từng tập. Xem **Đối chiếu từng tập** trong màn Phân tích. Số tập có dữ liệu cho biết phạm vi đầu vào. Kiểm tra mục giới hạn để biết cảnh nào chưa xác minh được.
- Studio chạy tối đa hai nhóm cùng lúc rồi tổng hợp mạch phim một lần. Yêu cầu dài chạy ở máy chủ, trình duyệt kiểm tra trạng thái riêng. Mỗi lượt AI có hạn chờ 12 phút. Giữ tab mở để Studio gửi các nhóm tiếp theo. Nếu gặp lỗi, có thể tải ghi chú tạm và **Thử phân tích lại**. Máy chủ giữ kết quả trong 20 phút sau khi hoàn tất nếu chưa khởi động lại.
- Ảnh mẫu từ tệp cục bộ, ghi chú từng tập và mạch phim được lưu trong trình duyệt. Đổi phụ đề một tập sẽ phân tích lại tập đó và cập nhật mạch phim. Đổi model phân tích, mức suy luận, yêu cầu hoặc ảnh mẫu có thể cần chạy lại nhiều tập. Chọn **Phân tích mới** để bỏ qua ghi chú đã lưu. Đổi cách mở hoặc model viết ý tưởng ở bước sau giữ nguyên kết quả phân tích.
- Dùng **Phim gần đây** để tiếp tục chỉnh đúng dự án có sẵn. Bấm thẻ phim để về bước gần nhất. Quét cùng thư mục và chọn **Tiếp tục dự án** khi dữ liệu và thiết lập trùng khớp để giữ bản sửa, ý tưởng và phiên bản cũ. Tệp trong Thư viện Studio được đối chiếu bằng đường dẫn, kích thước và mốc sửa đổi. Cần dùng đúng trình duyệt và địa chỉ đã lưu dữ liệu. Với dự án cũ chưa lưu ảnh theo tập, chọn lại nguồn khi cần trích khung.
- **Lưu kịch bản** xuất nội dung phân tích và kịch bản song ngữ dưới dạng JSON. Vào **Nguồn phim → Mở kịch bản** để nhập lại. Tệp này không kèm video nguồn, media đã tạo hoặc lịch sử chỉnh sửa. Muốn có sẵn phim để trích ảnh, chọn thư mục video khớp tên tập trước khi nhập.

### Duyệt nguồn và thử nhiều cách mở

- **Ảnh mẫu mỗi video** mặc định tự chọn 3–8 khung. Với 50 tập, mặc định lấy 150 ảnh nếu giải mã đủ. Chọn 6 hoặc 8 ảnh để quét lại trên máy. Các khung được lấy cách đều nên vẫn có thể bỏ qua hành động nhanh. Xem số nhóm và lượt AI dự kiến trước khi gửi.
- **Xem theo tập** lọc riêng ảnh trong màn duyệt, kèm tên phụ đề và nhóm chứa tập đó. Chọn **Tất cả** để cuộn hết các ảnh. Bộ lọc giữ nguyên phạm vi phân tích. Studio cảnh báo số tập bị ngắt quãng hoặc lặp trong cùng thư mục khi tên bắt đầu bằng số tập hoặc dạng EP. Số video có dữ liệu được tính trên các tệp tìm được. Studio không biết tổng số tập đã phát hành.
- **Cách mở 0–3 giây** dùng cho lần viết đầu và lúc đề xuất thêm. Sau khi đọc phân tích, dùng **Đề xuất thêm → Cảnh nguồn** để chọn một tập và xem lại bằng chứng. Ví dụ, chọn một cảnh có đồng hồ đếm ngược, yêu cầu mở ngay khi còn ba giây và cắt về phim trước khi nhân vật bấm nút. Hệ thống gửi tóm tắt chung, ghi chú tập đã chọn và các ý tưởng cũ. Chọn ý tưởng phù hợp trước khi yêu cầu AI viết shot. Nếu viết shot gặp lỗi, có thể sửa và gửi lại ý tưởng đã chọn.
- **Thử mở đầu A/B** mở bản sửa cho riêng shot 1 khi shot này chưa khóa. Xem bản nháp song ngữ rồi lưu phiên bản mới. Giữ nguyên các shot còn lại để so sánh hai cách mở. Nếu đã đổi thời lượng, shot 1 dài bằng một phần tư tổng thời lượng. Kịch bản JSON giữ thời lượng và trạng thái khóa của từng shot.
- Khi mở **Trích khung**, Studio ưu tiên tệp được dẫn đầu tiên trong hook và tua đến mốc đi ngay sau tên tệp nếu nhận diện được, ví dụ `EP50.mp4 · 01:11`. Luôn kiểm tra hình gốc trước khi dùng làm ref.
