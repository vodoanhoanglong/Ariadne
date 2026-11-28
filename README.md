# Ariadne

**Follow the thread. Find the break. Ping the owner.**

Bản demo cho MoMo Tech Contest 2026, bảng nội bộ, chủ đề tăng năng suất và tăng độ tin cậy.

Ariadne định nghĩa các luồng giao dịch theo một chuẩn chung (luồng → biến thể → trạm chính → lời gọi phụ), rồi ghép sự kiện của nhiều team thành **hành trình của từng giao dịch**, hiển thị dạng tiến trình qua các service chính. Nhìn vào là biết giao dịch đi tới đâu, gãy ở trạm nào, vì lời gọi phụ nào, tiền đang ở đâu, và cần báo team nào.

## Chạy

Cần Node.js 20 trở lên. Không cần cài gì thêm.

```bash
npm start            # http://127.0.0.1:8080
npm test             # 8 test, gồm 6 kịch bản demo
```

Bằng Docker:

```bash
docker compose up --build    # http://localhost:8080
```

Khi khởi động, service giả lập sinh khoảng 160 hành trình nền trong 60 phút qua, cộng 6 ca mẫu, và cứ 7 giây thêm một hành trình mới.

### Biến môi trường

| Biến | Mặc định | Ý nghĩa |
|---|---|---|
| `PORT`, `HOST` | `8080`, `127.0.0.1` | Cổng và địa chỉ lắng nghe. Docker dùng `0.0.0.0`. |
| `ARIADNE_DEMO_USER`, `ARIADNE_DEMO_PASS` | trống | Đặt cả hai để bật đăng nhập basic auth cho link demo. |
| `ARIADNE_BASE_URL` | trống | Tiền tố link trong tin nhắn agent soạn. |
| `ARIADNE_LIVE` | bật | `off` để tắt sinh dữ liệu liên tục. |
| `ARIADNE_NOISE` | `160` | Số hành trình nền lúc khởi động. |
| `ARIADNE_LLM` | `off` | `on` để agent viết lại tóm tắt bằng Claude. Cần `npm install` và `ANTHROPIC_API_KEY` (hoặc `ant auth login`). |
| `ARIADNE_MODEL` | `claude-opus-5-5` | Model dùng khi bật Claude. |

## 6 kịch bản demo

Mỗi ca có nút **Tra** và **Phát lại** trên màn Tra cứu. Phát lại sinh lại sự kiện với thời gian hiện tại.

| # | Tra bằng | Ariadne phải chỉ ra |
|---|---|---|
| 1 | `0909000101` | Thanh toán hóa đơn thành công, nhưng Gift timeout ở checkout. Phụ thuộc không chặn nên đơn tính giá gốc, khách mất giảm giá. Báo team Gift. |
| 2 | `0909000102` | Tiền đã trừ, nhà cung cấp EVN_HCM không phản hồi (9000, đầu nối trả -63), giao dịch pending, job đã thử 2/6 lần. Không hoàn tay. Báo Billpay, kèm 23 ca khác cùng đối tác. |
| 3 | `0912000103` | Nạp tiền qua NAPAS, ngân hàng từ chối vì vượt hạn mức. Lỗi phía khách, tiền chưa rời ngân hàng, CSKH tự đóng ticket. |
| 4 | `0938000104` | Quét QR, SOF trả -86002 vì nguồn ngân hàng liên kết đang bảo trì. Tiền chưa trừ, gợi ý chọn nguồn khác. |
| 5 | `0909000105` | Hai luồng nối nhau qua `parent = TID`. SOF Golden Goose nhận -9000 vì Core chậm, nhưng Core đã ghi lệnh cashback sau 41 giây: tiền đã vào túi, không trả bù. |
| 6 | màn Tổng quan | Hơn 20 giao dịch EVN_HCM pending trong 15 phút: cảnh báo trước khi có ticket. |

Có thể tra bằng bất kỳ mã nào: TID `91530277416`, `PO-523E46`, `CI-260011457781`, `napasRef`, `requestId`.

## Cấu trúc

```
catalog/                Danh mục luồng: tài liệu sống, collector dùng để đánh giá
  flows/*.json          8 luồng: 4 chi tiết (PAY_INAPP, PAY_QR, CASHIN, PROMO_CASHBACK), 4 mức danh mục
  errors.json           Từ điển mã lỗi: nghĩa, phía lỗi, tiền đã đi chưa, việc cần làm
  teams.json            Team, kênh, PIC (minh họa)
  services.json         Service → team, vùng trong bản đồ bối cảnh
  adapters.json         Luật đọc log cho service chưa tích hợp
src/
  collector.js          Kiểm chuẩn, chống trùng, DLQ, ghép trạm, đánh giá hành trình, nối luồng
  adapter.js            Giai đoạn 0: đọc log key=value có sẵn thành sự kiện trạm
  insights.js           Tổng quan, cảnh báo 15 phút, trạm hay gãy, phụ thuộc lỗi, danh mục lệch
  agent.js              Tóm tắt ca, phân loại phía lỗi, soạn tin cho team và CSKH (luật, tùy chọn Claude)
  simulator.js          15 service giả lập và 6 kịch bản
  server.js             HTTP API và web tĩnh, không phụ thuộc thư viện
web/                    Giao diện: Tra cứu, Tổng quan, Danh mục luồng, Bản đồ bối cảnh
test/                   node:test cho 6 kịch bản và chuẩn sự kiện
```

## Chuẩn sự kiện `ariadne.station.v1`

Mỗi trạm bắn một sự kiện khi xong việc. Lời gọi phụ đi kèm trong `calls`, không cần topic riêng.

```json
{
  "schemaVersion": "1.0",
  "eventId": "7f3c9a1e-…",
  "eventSource": "SDK",
  "flowCode": "PAY_INAPP",
  "stationCode": "PAYX_CHECKOUT",
  "service": "payment-core",
  "status": "SUCCESS",
  "startedAt": "2026-11-26T10:41:58.210+07:00",
  "endedAt": "2026-11-26T10:42:00.120+07:00",
  "keys": { "itemId": "EVN_HCM.PE0100…", "purchaseId": "PO-523E46", "tid": "91530277416" },
  "dims": { "vertical": "BILLPAY", "sof": "WALLET", "promo": "AUTO_PICK" },
  "attrs": { "amount": 1250000 },
  "calls": [
    { "target": "fee", "status": "SUCCESS", "ms": 22 },
    { "target": "gift", "status": "FAILED", "ms": 1500, "errorCode": "GIFT.4.TIMEOUT" }
  ],
  "userIdHash": "u_5b1e9c…"
}
```

Quy tắc:

- `keys` chỉ chứa định danh của **chính giao dịch** (TID, `purchaseId`, `requestId`…). Mã dùng chung cho nhiều giao dịch (campaign, merchant) để ở `attrs`, nếu không collector sẽ gộp nhầm.
- `parent` là khóa nối luồng: hành trình con (cashback, hoàn tiền) trỏ về TID gốc, hai hành trình hiện liên kết với nhau, không bị gộp.
- Không đưa SĐT, tên, số thẻ, PIN, OTP. Sự kiện có các trường này bị đẩy vào DLQ.
- `eventId` duy nhất, bắn lại không sao. Kiểu phụ thuộc và nghĩa mã lỗi tra từ danh mục, sự kiện chỉ mang dữ liệu thô.

Gửi sự kiện thật: `POST /api/events` với một sự kiện hoặc một mảng.

## API

| Method | Path | |
|---|---|---|
| GET | `/api/search?q=&range=` | Tra bằng SĐT (băm tại server), TID hoặc mã bất kỳ. `range` tính bằng phút. |
| GET | `/api/journeys/:id` | Hành trình đã đánh giá và phân tích của agent. |
| POST | `/api/journeys/:id/agent` | Agent viết lại bằng Claude (khi bật). |
| GET | `/api/overview` | Tổng quan, cảnh báo, trạm hay gãy, danh mục lệch, DLQ. |
| GET | `/api/flows`, `/api/flows/:code` | Danh mục luồng. |
| POST | `/api/events` | Nhận sự kiện trạm. |
| GET | `/api/scenarios`, POST `/api/scenarios/:id/replay` | Ca mẫu. |

## Công nghệ, tài sản có sẵn, công cụ AI

- Node.js 20+, chỉ dùng thư viện chuẩn (`node:http`, `node:test`, `node:crypto`). Giao diện HTML, CSS, JS thuần, không build step.
- Tùy chọn: `@anthropic-ai/sdk` để agent viết lại tóm tắt bằng Claude. Không bật thì agent chạy bằng luật, không gọi ra ngoài.
- Bản đồ bối cảnh, danh mục luồng, mã lỗi và kiểu phụ thuộc được dựng từ tài liệu các team trên wiki nội bộ (Payment Core checkout và quy ước `errorType`, VA Platform, NAPAS cash-in, cashback Túi Thần Tài, báo cáo sự cố). Chi tiết là giả định của đội để demo, team sở hữu chỉnh khi duyệt.
- Code viết với sự hỗ trợ của Claude Code.

## Dữ liệu

Toàn bộ là dữ liệu giả lập. SĐT trong ca mẫu là số giả. Tên team, kênh liên hệ, PIC là minh họa. Demo không kết nối Kafka, log hay DB thật của MoMo, không gửi tin nhắn thật.

## Không làm trong bản demo

- Kết nối Kafka, log, DB thật. Collector đọc qua `POST /api/events` và adapter log, thay transport là việc của giai đoạn 1.
- Lưu trữ lâu dài: dữ liệu nằm trong bộ nhớ, giữ 6 giờ.
- Gửi tin vào kênh thật: agent chỉ soạn, người tra tự gửi.
