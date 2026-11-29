# Video demo · Ariadne

File nộp: `~/Downloads/Ariadne_TechDay2026_Submission/Ariadne_Demo.mp4`.

| | |
|---|---|
| Định dạng | MP4 H.264 + AAC, 1920×1080, 30 khung hình/giây |
| Độ dài | **2 phút 56 giây** |
| Giọng đọc | Giọng nam neural `vi-VN-NamMinhNeural` (Microsoft Edge TTS) |
| Phụ đề | Khung tối ở dưới, căn giữa, có nhãn từng phần; chữ sáng lên theo nhịp đọc (đang đọc: hồng, đã đọc: trắng, sắp đọc: mờ) |
| Nhạc | Nhạc nền nhẹ tự tổng hợp, không bản quyền; tự hạ khi có giọng đọc |

File video không đưa vào repo vì nặng 39 MB.

Video quay tự động trên link thật https://ariadne-drab.vercel.app:
- Chrome chạy ẩn thao tác như người dùng.
- Camera zoom vào vùng đang nói tới; phần còn lại tối đi, vùng chính có viền hồng.
- Có con trỏ chuột, tiếng click khi bấm.
- Hiệu ứng của app chạy theo đồng hồ video nên hình mượt.

Video chỉ demo phần sử dụng: Tra cứu, các ca, Catalog. Không demo trang Tài liệu.

## Các phần

| Bắt đầu | Phần | Thao tác chính |
|---|---|---|
| 0:00 | Mở đầu | Thẻ Ariadne, đội, mã đội |
| 0:07 | Vấn đề, giải pháp | Trang Tra cứu; khách báo tiền đã trừ mà hóa đơn chưa thanh toán; CS phải hỏi từng đội |
| 0:31 | 1 · Tra cứu | Lướt 3 cách tra (mã khách hàng, mã giao dịch, mã hành trình), gõ mã khách hàng, Tìm, 3 giao dịch kèm trạng thái |
| 0:45 | 2 · Giao dịch đang kẹt | Kết luận; tiền đã trừ; 23 ca cùng chỗ; sơ đồ đường đi; rê chuột vào Chú thích của sơ đồ; Xem bước (gần 2 phút so với cam kết 30 giây); đội phụ trách; rê chuột vào Chú thích của Thời gian từng bước; Soạn tin → Báo Billpay, Trả lời CSKH |
| 1:37 | 3 · Xong một phần | 2/3 hóa đơn; 420 nghìn tự hoàn; kéo sơ đồ tới hành trình con; không cần xử lý thêm |
| 1:57 | 4 · Góc người vận hành | Thử nhanh → giao dịch chờ đối tác; Thời gian từng bước; Chi tiết → Gọi bên khác → Số lần thử lại |
| 2:20 | 5 · Catalog | Danh sách luồng → phiên bản v4 → bản đồ luồng → bấm bước Chấm gian lận (phụ trách, cam kết, vị trí trong luồng) → trang Service → trang Team |
| 2:49 | Kết | Thẻ link dùng thử (đọc nhanh 1,2 lần) |

## Dựng lại khi sản phẩm hoặc lời đọc thay đổi

Script nằm trong `video-tool/`. Cần Node 18 trở lên, Python 3, Google Chrome và ffmpeg.

| File | Vai trò |
|---|---|
| `lines.mjs` | Lời đọc và phụ đề (`cap`); `tts` là cách đọc khi cần phiên âm, ví dụ "A ri át nê" |
| `gen_vo_edge.py` | Tạo giọng NamMinh và mốc thời gian từng chữ, tự thử lại khi dịch vụ giới hạn tần suất |
| `timeline.mjs` | Thao tác, zoom, tô sáng theo từng câu |
| `engine.mjs` | Bộ dựng: camera, tô sáng, con trỏ, phụ đề karaoke, đồng bộ hiệu ứng của app |
| `music.mjs` | Nhạc nền và hiệu ứng âm thanh |
| `mix.mjs` | Trộn âm, xuất MP4 |

Cài thư viện:

```bash
cd nop-bai/video-tool && npm init -y && npm install playwright-core@1.48.2
```

```bash
python3 -m venv .venv && .venv/bin/pip install edge-tts==7.3.1
```

Tạo giọng đọc. Dịch vụ Microsoft hay giới hạn tần suất nên có thể mất 20–40 phút:

```bash
node -e "import('./lines.mjs').then(m=>require('fs').writeFileSync('lines.json',JSON.stringify(m.LINES)))" && .venv/bin/python gen_vo_edge.py lines.json vo
```

Dựng bản xem nhanh (3 khung hình/giây) để soát:

```bash
node timeline.mjs preview
```

Dựng bản cuối:

```bash
node timeline.mjs final && VO_DIR=vo node mix.mjs frames Ariadne_Demo.mp4
```

## Nộp

- Up `Ariadne_Demo.mp4` lên Google Drive của đội.
- Chia sẻ "Bất kỳ ai trong CÔNG TY CP DỊCH VỤ DI ĐỘNG TRỰC TUYẾN".
- Dán link **tới file**, không phải link thư mục.
