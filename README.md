# Ariadne

**Follow the thread. Find the break. Ping the owner.**

Bài dự thi MoMo TechDay 2026, Bảng Nội bộ, đội **꧁ᵀᵉᵃᵐAura꧂** (mã đội `TDNB-5L245R`).

Ariadne ghép sự kiện của nhiều team thành **hành trình của từng giao dịch**, vẽ thành đường đi qua các bước. CS nhìn vào là biết giao dịch đi tới đâu, gãy ở bước nào, vì service nào, và cần báo team nào, không phải hỏi dev.

## Link sản phẩm

**https://ariadne-drab.vercel.app** — mở trên trình duyệt, không cần đăng nhập, không cần tài khoản dùng thử.

**Tài liệu hệ thống**: https://ariadne-drab.vercel.app/tai-lieu.html (nút **Tài liệu** cạnh tên đội, cuối menu trái): sản phẩm làm gì, kiến trúc, ERD, trạng thái và thứ tự ưu tiên, các case của khối Chi tiết, ca mẫu có link mở thẳng.

Sản phẩm chạy bằng dữ liệu giả lập (mock) dựng sẵn trong trình duyệt. Giờ demo cố định `25/11/2026 10:44:00` để các ca "quá SLA" luôn tái hiện được. Ca mẫu để tra thử: mục **Ca mẫu** trong [frontend/README.md](frontend/README.md).

| Tra | Thấy gì |
|---|---|
| Mã khách hàng `10638291` | Giao dịch thành công, đi hết 9 bước |
| Mã khách hàng `10293847` | Kẹt ở Gạch nợ (quá SLA); hóa đơn bị từ chối + hoàn tiền + hành trình con cashback; nạp tiền bị ngân hàng từ chối |
| Mã khách hàng `10715364` | Gạch nợ 4 hóa đơn, hỏng 3; có lời gọi phải gọi lại |
| Mã khách hàng `10829475` | Kẹt sau điểm rẽ nhánh |

## Cấu trúc repo

| Thư mục | Nội dung |
|---|---|
| `frontend/` | **Sản phẩm nộp bài** (bản trên link). React + Vite, chạy bằng mock data, nối BE qua `VITE_API_BASE`. Hướng dẫn: [frontend/README.md](frontend/README.md); bối cảnh và các quyết định thiết kế: [frontend/HANDOFF.md](frontend/HANDOFF.md) |
| `docs/` | `tai-lieu.html` (nguồn trang Tài liệu; `sh docs/build-tai-lieu.sh` chép sang `frontend/public/`), `huong-dan-su-dung.pdf` (hướng dẫn 1 trang A4, nguồn `huong-dan-su-dung.html`) |
| `backend/` | **Khung BE** để mở rộng sau: Docker Compose (Postgres catalog, StarRocks runtime, API Node + TypeScript), schema, khai báo đủ route FE gọi. **Chưa chạy thử, các route trả 501**; bản nộp lần này không dùng BE. Xem [backend/README.md](backend/README.md) |
| `src/`, `web/`, `catalog/`, `test/` | Prototype đầu của đội (collector, simulator, agent bằng Node.js). Không nằm trong link sản phẩm, giữ lại để tham khảo cách nhận và ghép sự kiện |

Chạy sản phẩm ở máy:

```bash
cd frontend
npm install
npm run dev          # http://localhost:5173
npm run build        # typecheck + build ra frontend/dist/
```

Deploy: push lên `main` là Vercel tự build và đưa lên production (project `ariadne`, Root Directory = `frontend`).

## Prototype collector (Node.js)

### Chạy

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

### 6 kịch bản demo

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

### Cấu trúc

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

### Chuẩn sự kiện `ariadne.station.v1`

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

### API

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

Sản phẩm được phát triển trong thời gian Cuộc thi. Tài sản có sẵn dùng làm nền tảng (Điều 12 khoản 5 Thể lệ):

- **Thư viện mã nguồn mở** (sản phẩm `frontend/`): React 18.3, React DOM 18.3, `@xyflow/react` 12.3 (vẽ sơ đồ đường đi), Vite 5.4, TypeScript 5.6, `@vitejs/plugin-react`. Prototype Node.js chỉ dùng thư viện chuẩn của Node 20; tùy chọn `@anthropic-ai/sdk`.
- **Hạ tầng**: Vercel (host bản build tĩnh của `frontend/`). Khung `backend/` dùng image Docker công khai `postgres:16-alpine`, `starrocks/allin1-ubuntu`, `mysql:8.4`, `node:22-alpine` và thư viện `pg`, `mysql2`.
- **Tài liệu tham khảo**: bản đồ bối cảnh, danh mục luồng, mã lỗi và kiểu phụ thuộc dựng từ tài liệu các team trên wiki nội bộ (Payment Core checkout và quy ước `errorType`, VA Platform, NAPAS cash-in, cashback Túi Thần Tài, báo cáo sự cố). Chi tiết là giả định của đội để demo, team sở hữu chỉnh khi duyệt.
- **Công cụ AI**: code và tài liệu viết với sự hỗ trợ của Claude Code.

## Dữ liệu

Nguồn dữ liệu, phạm vi sử dụng và căn cứ (Điều 12 khoản 4 Thể lệ):

- **Nguồn**: toàn bộ là dữ liệu giả lập do đội tự tạo (`frontend/src/api/mock/data.ts`, `src/simulator.js`). Không lấy từ Kafka, log, DB hay hệ thống thật của MoMo.
- **Không có dữ liệu cá nhân**: mã khách hàng, mã giao dịch (TID), mã hành trình, số tiền, SĐT trong ca mẫu đều là số giả. Tên team, kênh trực, người phụ trách (PIC) là minh họa.
- **Dữ liệu doanh nghiệp**: chỉ dùng tên luồng, tên bước, mã lỗi dạng ví dụ để mô phỏng; không chứa số liệu kinh doanh thật.
- **Phạm vi**: chỉ để demo và chấm thi. Sản phẩm không gửi tin nhắn thật, không gọi ra hệ thống bên ngoài, không có BE chạy thật (dữ liệu nằm trong trình duyệt).

## Không làm trong bản demo

- Kết nối Kafka, log, DB thật. Collector đọc qua `POST /api/events` và adapter log, thay transport là việc của giai đoạn 1.
- Lưu trữ lâu dài: dữ liệu nằm trong bộ nhớ, giữ 6 giờ.
- Gửi tin vào kênh thật: agent chỉ soạn, người tra tự gửi.
