# Story Bible: Mistaken for a Gold Digger (show code: GD)

Ghi chú bộ nhớ cho skill `drama-ua-cut`. Đọc file này trước khi cắt output mới của phim này, và cập nhật lại sau mỗi lần làm thêm tập hoặc thêm output.

## Nguồn
- Folder video (máy Trace): `~/Downloads/4. 🟢[실사]Mistaken for a Gold Digger/Video(영상)` (folder có các file 1.mp4 … 33.mp4)
- Output đã giao: `Video(영상)/EDL_Cuts/`
- Thông số: 1080x1920, 23.976 fps (24000/1001), không có timecode nhúng → TC nguồn bắt đầu từ 00:00:00:00
- Lưu ý: hệ thống đo scene-change bị trễ khoảng 1 frame. Điểm OUT luôn đặt sớm hơn điểm đổi shot đo được ≥2 frame (~0.1s), điểm IN đặt muộn hơn ≥2 frame.

## Bảng map tập ↔ file ↔ sub
| Tập | File video | Thời lượng | File SRT do user gửi |
|---|---|---|---|
| 1 | 1.mp4 | 87.40s | 1.srt |
| 2 | **2_.mp4** (không phải 2.mp4) | 18.83s | 2_0.srt |
| 2.1 | 2_A.mp4 | 90.96s | **2_2.srt** (đánh tên ngược) |
| 2.2 | 2_B.mp4 | 27.73s | 2_1.srt. Nhánh BAD ENDING (Sophia rơi xuống biển). KHÔNG DÙNG |
| 3 | 3.mp4 | 133.07s | 3.srt |
| 4 | 4.mp4 | 75.15s | 4.srt |
| 5 | 5.mp4 (23.976) | 70.36s | 5.srt |
| 6 | 6.mp4 (**24 fps**) | 108.04s | 6.srt |
| 7 | 7.mp4 (24) | 92.46s | 7.srt |
| 8 | 8.mp4 (24) | 122.28s | 8.srt |
| 9 | 9.mp4 (24) | 84.50s | 9.srt |
| 10 | 10.mp4 (24) | 108.20s | 10.srt |
| 11–33 | 11.mp4 … 33.mp4 (24) | chưa phân tích | |

**FPS:** 1–5 là 23.976, từ 6 trở đi là 24. Batch02 dựng sequence 24 fps (Trace chọn), Interpret 1–5 → 24. Plan json đặt `"fps": [24000,1001]` cho clip 1–5, sequence `[24,1]`.
Bảng md user gửi cho tập 5–10 bị lệch nhãn tập/timecode → luôn đối chiếu bằng video thật.

## Nhân vật
Sophia Blake (nữ phục vụ mới trên tàu) · Alexander Hunt (CEO/Chủ tịch Big Ocean Crown) · Greg & Mark (nam nhân viên quấy rối Sophia) · Elena Kostolova (quản lý) · Marcus Chen (thư ký của Alexander) · Victoria Ashford (hôn thê của Alexander)

## Nhịp truyện theo tập (thời gian tính theo giây nguồn)
**Tập 1 (1.mp4):** 0–8 tiệc trên du thuyền · 8–12 Sophia ôm khăn đi qua hành lang ("My dream job…") · 12.9 mặt Sophia sững sờ ở cửa phòng 335 · 14.3 "Well, well, the new girl's here" · 23.5–27.0 cảnh biển (chuyển cảnh) · 26.1 "Time for a shower" · 27–49 Greg/Mark quấy rối → loa gọi nhân viên 42.4 → Sophia đá Greg 46.8 "Damn it!" · 49.8–57.8 nhà hàng, Elena: "Mr. Alexander himself is coming" · 57.8 Sophia trên boong đêm "My shift's over…" · 67.3 người đàn ông trèo lan can · 68.5 "Don't jump!" · 72–76 Sophia lao tới, hai người ngã · 77–80 thẻ tên Alexander Hunt (CEO) · 80–87 cận tay Sophia ôm lưng anh (bị lặp với đầu Tập 2)
- Shot cut: 12.80 23.48 27.03 … 49.80 50.51 51.80 55.18 57.81 59.89 62.65 67.28 71.40 72.07 73.11 73.95 75.28 77.16 80.08 81.66 84.83

**Tập 2 (2_.mp4):** 0–1.25 Alexander ngã đè xuống (lặp lại) · 1.25 cận hai khuôn mặt · 3.3 "What do you think you're doing?" · 7.7 "You were going to jump… I saved your life" · 15.6 "None of your business. Leave." · 14–18.8 Alexander bỏ đi, Sophia ngồi bệt trên sàn
- Shot cut: 1.25 3.21 5.71 10.72

**Tập 2.1 (2_A.mp4):** 0–1.5 Sophia níu vạt áo · 2.6 "Where do you sleep?" · 6–12 chung phòng với nam nhân viên, sợ · 16–20 Sophia kéo Alexander đi · 20.4 "Hey! Let go!" → hành lang · 22–35 "You're sleeping there tonight… I'll protect you" · 36.8 đẩy cửa · 37.4 phòng (Greg & Mark) · 39 "You brought a guy back!?" · 44.67 Greg "Well, well, this is fun… play together" · 47–49 Greg đưa tay sờ Sophia · 49.9 "Stop." · 54–56 Alexander chộp cổ tay · 58.4 "…put your hands on a female staff member?" · 66.6 "Messing around?" · 68.6 "Next time… it'll be your neck" · 72.9–74.7 Greg quỵ xuống · 74.9 "Thank you" · 78–84 Sophia chặn cửa: "you have to stay with me" · 84.6 Marcus (giọng off) "Sir! Where are you?" · 85.7–87.5 hành lang trống · 87.5–90.9 mặt Sophia + tay nắm cửa (dư, có thể bỏ)
- Shot cut: 1.54 2.38 4.05 5.71 9.09 12.26 16.18 20.19 24.19 25.48 28.28 30.07 35.66 36.79 37.37 43.63 44.67 46.59 49.88 51.47 53.80 56.18 58.18 59.73 61.69 63.15 64.94 67.82 68.61 71.03 72.86 74.74 76.87 78.33 79.50 82.75 84.75 85.71 87.59 88.92

**Tập 3 (3.mp4):** 0–5 Marcus mở cửa suite "Not here either" (nối mượt từ câu cuối 2_A) · 6.5 cabin, 8–10 vết thương chảy máu · 11.2 "Blood. You're bleeding." · 13.3 "Just a scratch" · 17 lấy hộp sơ cứu · 18.2 "I have to treat it…" · 22.15–25.7 cảnh biển (bỏ) · 26–56 băng bó (cơ bụng, tăm bông, "Does it hurt?" 39.0, "All done" 49.7, "Thank you" 55.4) · 56–59 Sophia mỉm cười · 59.1–62.1 tàu ban ngày · 62.1 an ninh tới · 63.7 "Sophia Blake?" · 73.2 "What was your intent in approaching the president?" · 75.5 "I've never even met the president" · 77–80 gót giày đỏ bước vào · 80–82.6 Victoria xuất hiện kèm thẻ tên · 82.7 "Who the hell… my fiancée?" · 87–91 tát + ném ảnh camera · 93 "This man is the president?" · 94.8–115 "gold digger" · 115–121 xé áo, lộ áo ngực · 121.5 Sophia bị đẩy ngã · 122–128.6 Victoria: "you need an outfit like this" · 128.6–133 "Someone please help me", mặt Sophia khóc dưới sàn
- Shot cut: 5.01 6.46 8.47 10.55 13.31 14.60 14.89 15.39 16.56 16.85 18.18 22.15 25.69 26.90 30.57 34.24 37.08 38.83 41.37 43.75 47.42 52.30 56.31 59.14 62.06 66.02 69.15 72.49 73.74 75.99 77.04 80.04 81.87 82.87 85.21 86.92 90.51 92.01 94.59 100.73 103.02 107.57 112.03 115.24 118.41 120.50 121.50 124.58 128.09

**Tập 4 (4.mp4):** 0–3.9 Marcus bước vào · 3.9 cảnh rộng: Victoria đứng, Sophia nằm dưới sàn · 8.9 "Mrs. Ashford, forgive me…" · 11.5 Victoria: "This little tramp…" · 17.9 "chairman's direct orders" · 21.7 Victoria tưởng "He's asking for me?" · 25.1 "Ms. Blake. The Chairman has asked me to bring you" · 28–33 Sophia gượng dậy (áo rách) · 33.3 "What did you just say?" · 38.5 "He'd pick that little slut over me?" · 44–48 Marcus khoác vest cho Sophia, dìu ra ngoài · 50.3 "FUCK!" · 52–57 hành lang sang trọng · 52.7 "Why is the chairman asking for me?" · 57–59 thang máy · 59.1–60.3 hành lang (bỏ) · 60.3–63.5 mặt Sophia "(God… look at the state of me)" · 63.6 suite · 65.3–66.3 phòng tắm (bỏ) · 66.3 hoàng hôn · 67.3 Alexander trên sofa ngước lên · 70–72 áo vest rơi · 72–75 lộ áo rách, KẾT
- Shot cut: 3.92 5.59 7.51 9.80 11.51 16.47 20.77 25.32 27.94 29.11 32.78 34.62 36.87 38.96 42.04 43.54 44.54 46.30 47.63 49.13 52.05 57.18 59.10 60.27 61.94 63.56 65.32 66.32 67.32 69.57 70.40 71.86


**Tập 5 (5.mp4):** 0–3 Sophia áo rách trong suite · 3 "Marcus. Bring her something to wear" · 8.4–13 cảnh rộng/Marcus đi (bỏ được) · 13.3 "The uniform, was that Victoria?" · 16.3 "I was being careless…" · 18.9 "Sophia." · 21.9–24.2 cận nắm tay (bỏ được) · 25.8 "It was Victoria." · 34.9 Marcus đưa đồ · 38.2 "Whose clothes are these?" · 41.9 "Feel free to use them" · 45.8–49 phòng ngủ trong (bỏ được) · 49.1 Sophia bước vào · 53.9 "These are all women's things" · 61.1 "This is Victoria's room?" · 65–68.4 "He wants me to wear his fiancée's clothes?"
- Shot cut: 3.00 5.84 6.72 8.38 12.97 15.02 17.98 19.56 21.90 24.23 25.61 27.32 28.78 30.82 33.62 34.74 39.21 40.54 42.71 45.84 49.09 52.05 53.39 54.39 57.31 62.60 64.98

**Tập 6 (6.mp4):** 0–4 soi gương (áo rách) · 4.9 "Just wash it and give it back. ASAP." · 8.4–12 giấy nhắn "Alexander… —Mom" · 14.7–19 lần đầu mặc sơ mi trắng · 20.3 "Give us the room." · 23.6 "take the inner room. It's empty." · 27.5–48.6 "Thank you, but no… You said you weren't interested in me… I'm not interested in you" · 50.8 "This room… is it Victoria's?" · 61.7–69 "I didn't board this ship to chase after some man." · 73–81 Sophia đi ra, Alexander ngồi lại · 81.5 "Wrong room." · 82.25–86.0 cận tay + lưng Alexander, **86.0 có frame đen** (IN ≥86.08) · 86–94 hành lang "Wash them, return them, done… Never going back" · 94.1 cầu thang, Victoria đi xuống · 104.1 "Where did you get that." · đến 108 cận mặt Victoria
- Shot cut: 4.13 8.38 14.71 16.13 19.54 21.25 22.63 27.46 31.50 32.96 34.96 39.71 42.04 45.00 48.96 52.63 54.96 57.13 59.21 60.42 64.63 67.17 69.29 70.83 72.75 74.75 78.54 82.25 83.75 94.08 97.79 99.79 102.33 105.92

**Tập 7 (7.mp4):** 0–9 Victoria ép sát, sờ áo · 9.6 "Which room was it in?" · 15.8 "You dare. YOU! Wearing something from that room?" · 20.5 "following Mr. Chen's instructions" · 23.9 "Alright. It suits you." · 28.3 "That smile… why is it so terrifying?" · 31.25 hồ bơi tiệc hoàng hôn · 32.58–42.75 một shot dài gái bikini (bỏ được) · 42.75 Sophia đẩy xe khăn · 46.4 "Why the hell am I here… don't go near the water" · 50.6–52.8 cận xe (bỏ được) · 56.4 Greg khoanh tay rình · 63–65 chân bị gạt · 65.9 "Oh, sorry" · 66–69 rơi xuống nước, khách sửng sốt · 69.7 dưới nước · 72.9 "No, I can't swim" · 74.8 bàn tay vươn lên · 77.5 Greg cười · 80.8 "Hey, she really can't swim" · 85.4 Greg "Victoria said." · 86.4–92.5 Sophia chìm xuống (KẾT)
- Shot cut: 2.92 4.25 6.67 8.63 10.83 13.58 15.17 20.42 22.79 27.42 31.25 32.58 42.75 45.50 50.63 52.83 56.38 58.46 62.96 64.54 65.33 65.83 68.42 69.67 74.79 77.54 79.88 82.71 86.38

**Tập 8 (8.mp4):** 0–3.8 Alexander bên cửa sổ cầm ly · 3.8–9 nhìn thấy Sophia chìm · 9–16 chạy xuyên đám đông · ~16 nhảy xuống · 18–21 kéo lên · 19.5 "You okay? Breathe." · 24–27 "Look at me. Right here." · 32 "Why were you here?" · 34.9 "I was just passing by." · 37–48 áo ướt, quấn khăn · 49.5 "Stop shaking." / "I'm not crying." / "I know." · 55–58 Greg siết tay · 59 chuyển trắng · 60–75 HỒI TƯỞNG Victoria + Greg: "Your contract renewal… Put that girl on pool-area cleanup… She told me she can't swim" · 75–80 Victoria nhìn xuống, đập ly · 80.5 (chuyển cảnh mềm, không detect được) → hành lang: Marcus đưa khăn · 84.7 "Sir, Greg Thompson—" · 88.4 "Terminate Greg and Mark's contracts" · 95.4 "Pull all the CCTV" · 98 "Victoria won't let this slide" · 101–102.8 "kick it to Legal" · 108.0 phòng y tế, Sophia mặc áo bệnh nhân · 110.4 "He saved me again. This man." · 116–122 cửa mở, Alexander bước vào
- Shot cut: 3.79 9.04 14.04 16.21 18.33 20.83 24.79 28.00 33.46 35.96 37.58 41.33 42.63 45.42 48.08 50.13 52.29 54.63 56.29 57.88 61.17 64.83 66.13 68.96 71.29 76.04 78.13 79.71 83.08 86.17 90.63 92.50 96.25 99.42 102.58 105.21 108.04 114.21 116.42 118.67

**Tập 9 (9.mp4):** 0.9 "What did the medic say?" · 10.8 "Can I actually ask you something?… Why were you there, for real?" · 17.9 "CCTV… I was watching the pool CCTV" · 22 "You were watching me?" · 23.25–38 hồi tưởng Alexander xem màn hình CCTV (23.25–29.6 ngồi trước màn hình, bỏ được) · 38.2 "Full-ship security monitoring" · 40.8 "So you saw what Victoria did yesterday too" · 47.9–54 "I don't want pity… next time you don't have to" · 55 "You think I jumped in because you looked pathetic?" · 59.6 "…Forget it." · 61–62 cửa sổ biển · 63.8 "About that room… is it Victoria's?" · 72–75 bình hoa lắc · 75 Sophia hoảng · 77–80 bình rơi xuống mặt · 80–84.5 Alexander lao tới chụp (KẾT)
- Shot cut: 1.96 4.50 6.67 8.08 9.50 12.17 13.29 15.13 16.50 17.58 18.71 19.50 20.88 23.25 29.63 32.83 34.08 35.42 36.29 39.54 42.75 43.63 46.67 48.50 52.38 56.88 58.25 60.38 60.96 62.88 64.67 65.79 69.88 72.42 79.71 82.88

**Tập 10 (10.mp4):** 0–0.7 flash trắng (IN ≥0.75) · 0.7–3 đặt bình hoa · 3 "Victoria's room? Why would you think that?" · 7 "It's my mother's room… helped design this cruise… Nobody uses it" · 16.9 "Alexander." · 19.2 "Thank you. For both times." · 22–25 cửa đóng · 25.6–33.9 độc thoại "his mother's clothes… Don't get any ideas. To him, you're just another employee" · 30.6–34.9 tàu ngoài biển · 35–39 tin nhắn sa thải Greg · 40 Victoria đập ly · 41.1 "Greg failed. Guess I'll do it myself." · 45.8 gọi Mark "Do one more job for me" · 51.9 căng tin "This seat taken?" Daniel (bartender, bạn học trường nhạc) · 61–65 "My brother's surgery… Three million dollars" · 65.4 "Wanna sing with me?" · 69.6 "I'm just a cleaner" · 73–76 "Singing… it's been so long" · 77–83 nhà hát VIP · 83.4 "The singer just collapsed!" · 86.8 "Who the hell do we put up there RIGHT NOW?!" · 89–94 Daniel thấy Sophia cạnh xe dọn · 96 "Her. I vouch for her." · 98–101 quản lý chạy tới · 102.3 "Ms. Blake!… Me?! I'm a CLEANER— / Please! We have VIP guests out there!" · đến 108.2 (KẾT)
- Shot cut: 0.04 0.71 3.58 4.88 6.54 7.71 9.33 12.63 14.17 16.83 18.88 21.58 22.38 24.08 25.46 30.63 34.92 39.21 41.13 43.50 54.42 55.63 59.88 62.17 62.92 65.29 69.17 71.38 73.04 80.08 80.92 83.21 83.29 94.67 101.46 102.58 103.96 105.29 107.04

Nhân vật mới: Daniel (bartender, bạn học trường nhạc của Sophia). Bối cảnh: em trai Danny cần phẫu thuật 3 triệu USD → Sophia làm tạp vụ. Trang phục: Sophia sơ mi trắng + quần đen (Tập 6–7, mượn từ phòng mẹ Alexander), áo bệnh nhân chấm bi (8–10). Alexander: sơ mi đen + quần trắng (8 cuối–10).

## Ứng viên Hook / Cliffhanger
| Loại | Tập @ giây | Khoảnh khắc |
|---|---|---|
| Hook | 1 @12.9 | Phòng 335, Greg/Mark "new girl" (đe dọa quấy rối) |
| Hook | 1 @62.6 | Người đàn ông trèo lan can, "Don't jump!" |
| Hook | 2 @0 | Alexander ngã đè lên Sophia, mặt sát mặt |
| Hook | 2.1 @44.67 | Greg sờ Sophia → Alexander bẻ cổ tay (payoff) |
| Hook | 3 @6.5 | Vết thương chảy máu + băng bó cơ bụng (gợi cảm) |
| Hook | 3 @80 | Hôn thê xuất hiện + cái tát |
| Cliff | 2.1 @84.6 | Marcus "Sir! Where are you?" |
| Cliff | 3 @77–82.6 | Gót giày đỏ → Victoria xuất hiện kèm thẻ tên |
| Cliff | 3 @133 | Bị xé áo, "Someone please help me" |
| Cliff | 4 @75 | Áo vest rơi trước mặt Alexander |
| Hook | 5 @0 | Sophia áo rách đứng trước Alexander |
| Hook | 6 @94 | Victoria trên cầu thang "Where did you get that." |
| Hook | 7 @63 | Bị gạt chân ngã xuống hồ |
| Hook | 8 @0–16 | Alexander vứt ly, chạy, nhảy xuống hồ cứu |
| Cliff | 6 @108 | Victoria nhìn chằm chằm chiếc áo |
| Cliff | 7 @92 | Chìm dưới hồ, "Victoria said." |
| Cliff | 9 @84.5 | Bình hoa rơi, Alexander chụp |
| Cliff | 10 @108 | Bị đẩy lên sân khấu thay ca sĩ |

## Output đã giao. Batch 01 (2026-10-29), folder `EDL_Cuts/GD_Batch01/`
| Tên | Tập | Dài | Hook trong body | Cliffhanger | Hook AI đề xuất |
|---|---|---|---|---|---|
| GD_V1_E1-3 | 1→2→2.1→3 | 3:57 | 1@12.9 | 3@82.6 Victoria xuất hiện | Làm tình trong cabin 335, Victoria bắt gian |
| GD_V2_E2-3 | 2→2.1→3 | 3:52 | 2@0 | 3@133 bị xé áo | Làm tình ở lan can boong tàu đêm, camera CCTV đang ghi |
| GD_V3_E2.1-4 | 2.1→3→4 | 3:58 | 2.1@44.67 | 4@75 áo vest rơi | Làm tình áp kính suite lúc hoàng hôn, vest rơi, Marcus gõ cửa |
(Tên cũ Output1/2/3_… đã chuyển vào `EDL_Cuts/_archive_old_names/`.)
**2026-10-29:** SRT của Batch01 đã được tạo lại theo sequence **24 fps** (Interpret 1–4 → 24), giống Batch02. EDL không đổi. Bản SRT cũ tính theo 23.976 nên lệch dần, đến cuối lệch khoảng 0.2s. Có file preview kiểm tra: `GD_Batch01/GD_V3_E2.1-4/GD_V3_preview_24fps.mp4`.

Các segment tái sử dụng được (giây nguồn):
- Tập 1: [12.90–23.48] [25.40–49.30] [57.81–79.95]
- Tập 2: [1.25–18.80] (hoặc 0–18.80 nếu mở màn bằng Tập 2)
- Tập 2.1: [0–87.45] (hoặc 44.67–87.45)
- Tập 3: [1.50–15.39] [16.85–23.00] [25.69–59.14] [59.14–60.60] [62.06–82.60 hoặc –133.00]. Bản ngắn: bỏ thêm [34.15–37.08]
- Tập 4: [1.00–59.00] [60.27–65.18] [66.32–75.15]

Ý tưởng chưa dùng: mở màn bằng 3@6.5 (vết thương/cơ bụng) → hết Tập 4 (ngắn quá: ~3:15 → cần thêm Tập 5). Tập 5 trở đi chưa phân tích.

## Output đã giao. Batch 02 (2026-10-29), folder `EDL_Cuts/GD_Batch02/`, sequence 24 fps
| Tên | Tập | Dài | Hook trong body | Cliffhanger | Hook AI đề xuất |
|---|---|---|---|---|---|
| GD_V4_E3-7 | 3→4→5→6→7 | 6:58 | 3@25.7 băng bó cơ bụng | 7@92 chìm, "Victoria said" | Hồ bơi nửa đêm, Victoria nhìn từ ban công |
| GD_V5_E6-10 | 6→7→8→9→10 | 6:50 | 6@94 Victoria cầu thang | 10@108 bị đẩy lên sân khấu | Sân khấu trống, trên grand piano, đèn bật |
| GD_V6_E5-9 | 5→6→7→8→9 | 6:56 | 5@0 áo rách trong suite | 9@84.5 bình hoa rơi | Giường phòng y tế, tàu chòng chành, Victoria mở cửa |

Segment Batch02 (giây nguồn): Tập 5 [0–8.30][13.02–21.85][24.28–45.79][49.14–70.30] · Tập 6 [0–82.20][86.08–108.00] (hoặc 94.12–108) · Tập 7 [0–32.50][42.80–50.60][52.88–92.40] · Tập 8 [0–122.20] hoặc [0–80.30][108.00–122.20] (bỏ đoạn hành lang sa thải Greg) · Tập 9 [0–84.45] hoặc [0–23.20][29.67–84.45] · Tập 10 [0.75–108.15]
Ý tưởng chưa dùng: hook 8@0 (Alexander nhảy xuống hồ cứu) → Tập 11+; cliff Tập 6@108.

## File export đã đặt tên (folder `Output/`, 2026-10-30)
Format: `video<ID>_hypereels_en_<giây>s_1080x1920_trace_<ddmmyy>.mp4` (thời lượng làm tròn đến giây, ID tăng dần)
| ID | File cũ | Thời lượng |
|---|---|---|
| 90035 | Output1_Ep1-2-2A-3 | 212s |
| 90036 | Output2_Ep1-2-2A-3 | 251s |
| 90037 | Output3_GD_V2_E2-3 | 224s |
| 90038 | Output4_GD_V4_E3-7 | 414s |
| 90039 | Output5_GD_V5_E6-10 | 398s |
| 90040 | Output_6_GD_V6_E5-9 | 412s |
ID tiếp theo: 90041.

## Scenario thực tế của các video đã export (nhận diện bằng cách so frame với tập gốc, 2026-10-30)
Mọi video đều có overlay đồng hồ "Free for a limited time 58:59" (= "Time") và end card HypeReels khoảng 5s.
| ID | Scenario | Chi tiết |
|---|---|---|
| 90035 | Hook AI + Time + E3 | AI hook ~6.5s (hôn trong suite, áo rách) → E3 toàn tập → E4 (đến áo vest rơi) |
| 90036 | Pay Off E2.1 + Time + E1 | Payoff 2_A 48–58s (Greg sờ → bẻ cổ tay) ~9.5s → E1 13s → E2 → E2.1 → E3 (đến Victoria xuất hiện) |
| 90037 | Hook AI + Time + E2.1 | AI hook ~7.5s (cảnh nóng trên giường) → E2.1 → E3 toàn tập |
| 90038 | Pay Off E3 + Time + E3 | Payoff E3 112.8–126.3s (xé áo) ~10.5s → E3 từ 25.7 → E4 → E5 → E6 → E7 |
| 90039 | Hook AI + Time + E6 | AI hook ~10s (Victoria đồ ngủ "Which color do you like? Choose!" + cảnh nóng) → E6 cuối → E7 → E8 → E9 → E10 (đến ~98s) |
| 90040 | Hook AI + Time + E5 | AI hook ~6.5s (Victoria và Sophia đánh nhau trên cầu thang, xé áo) → E5 → E6 → E7 → E8 → E9 |
Lưu ý: tên file gốc Output1/2 ghi "Ep1-2-2A-3" nhưng 90035 thực tế là E3–E4.
