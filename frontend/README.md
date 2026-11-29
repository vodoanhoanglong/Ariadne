# Ariadne FE

Giao diện Ariadne, chạy bằng mock data để duyệt UI trước khi có BE. Bám theo data model đã chốt (catalog Postgres, event `ariadne.step.v1`, runtime StarRocks).

```bash
cd frontend
npm install
npm run dev          # http://localhost:5173
npm run build        # typecheck + build ra dist/
```

## Màn hình

| Route | Màn | Use case chính |
|---|---|---|
| `#/search` | Tra cứu theo `agent_id`, TID, `journey_id` + khoảng ngày (bắt buộc) | 01, 02 |
| `#/journey/:id?step=` | Hành trình: điểm gãy, pipeline có hành trình con lồng bên dưới, chi tiết trạm, agent, thời gian từng trạm | 01–08 |
| `#/flows/:code/:ver` | Bản đồ luồng (trang chi tiết, mở từ Catalog › Luồng hoặc từ hành trình): bản đang chạy, thay đổi so với bản trước (bước mới, sửa, bỏ), nhắc thời điểm publish khi xem bản nháp | 09, 10 |
| `/tai-lieu.html` | Tài liệu hệ thống (trang tĩnh, mở từ nút Tài liệu cạnh tên đội cuối menu trái). Nguồn `docs/tai-lieu.html`, chép sang `public/` bằng `sh docs/build-tai-lieu.sh` | – |
| `#/catalog?tab=&flow=&comp=&team=` | Catalog: luồng (bản đang chạy, các bản kèm hiệu lực, publish); service (nhóm app / dịch vụ / đối tác, mã cấu hình, SDK); team (kênh trực có link, người phụ trách) | 11, 12 |

Giờ demo cố định `25/11/2026 10:44:00` để trạng thái "quá SLA" luôn tái hiện được.

## Ca mẫu

| Tra | Thấy gì |
|---|---|
| Mã khách hàng `10638291` | Ca thuận lợi: PAY_INAPP v4 đi hết 9 bước tới Thành công, không lỗi |
| Mã khách hàng `10293847` | 3 hành trình gốc: PAY_INAPP 10:41 kẹt Gạch nợ (quá SLA, Gift lỗi phụ); PAY_INAPP 10:20 xong 2/3 hóa đơn + hoàn tiền, có 1 hành trình con cashback; CASHIN 09:15 bị ngân hàng từ chối |
| Mã giao dịch `91530288103` | Hóa đơn nước bị từ chối, trạm Gạch nợ chọn sẵn |
| Mã giao dịch `148210494336` | Hành trình con cashback: SOF -9000 nhưng Core vẫn ghi |
| Mã khách hàng `10384756` | QR, nguồn ngân hàng liên kết bảo trì (-86002) |
| Mã khách hàng `10471236` | PAY_INAPP v4 đang chạy ở Chấm gian lận, còn trong SLA |
| Mã khách hàng `10562938` | PAY_INAPP đi qua Xử lý pending: Gạch nợ chưa có phản hồi, hỏi lại 3 lần, EVN xác nhận sau 5 phút, Thành công |
| Catalog → PAY_INAPP | v4 đang chạy từ 10:30; hành trình 10:20 (`10293847`) theo v3 vì bắt đầu trước 10:30, hành trình 10:41 theo v4 |
| Catalog → PAY_INAPP v5 (nháp) | Có thêm bước: bản đồ nhắc "chỉ publish sau khi deploy xong". Bấm Publish thì v4 tự ngừng đúng giờ đó |
| Mã khách hàng `10829475` | Kẹt sau điểm rẽ nhánh: Gạch nợ xong nhưng chưa có Thành công / Xử lý pending / Hoàn tiền, quá 10 phút → "Kẹt sau Gạch nợ" |
| Mã khách hàng `10715364` | PAY_INAPP 4 hóa đơn: Gạch nợ 5 event (mở phiên lô không TID + 4 hóa đơn, một hóa đơn có gọi lại), hỏng 3 với 2 loại lỗi (`2/5`), 3 lần hoàn tiền. Bước Sau giao dịch: lỗi phụ Khuyến mãi, `extra` lồng nhau (kết quả từng hóa đơn) và `ended_at` rỗng. Hai bước Xong một phần nên dải trạng thái ghi "Lỗi một phần tại 2 bước" |
| Catalog → CASHIN v3 (nháp) | So với v2: bỏ bước Gửi NAPAS (khối mờ, gạch ngang), Khởi tạo lệnh nới SLA (bước sửa), đường mới Khởi tạo lệnh → OTP |

## Cấu trúc

```
src/
  types.ts              Kiểu dữ liệu = hợp đồng FE ↔ BE
  api/client.ts         Interface AriadneApi + chọn mock hay http
  api/http.ts           Gọi REST thật (chưa có BE)
  api/mock/data.ts      Team, component, flow version, journey, event (kèm lời gọi phụ), kết luận agent
  api/mock/index.ts     Mock API, cùng chữ ký với BE
  domain/version.ts     Chọn version của hành trình theo giờ bắt đầu và khoảng hiệu lực (BE port lại)
  domain/evaluate.ts    Tính trạng thái từng trạm và điểm gãy lúc xem (BE port lại logic này)
  lib/layout.ts         Xếp đồ thị bước thành pipeline trái → phải (cột, làn)
  components/Pipeline   Đồ thị bước bằng React Flow, dùng cho Hành trình và Bản đồ luồng
  pages/                4 màn hình
```

## Nối BE

Bản nộp lần này chạy bằng mock, không cần BE. Khung BE ở [`backend/`](../backend/README.md) (Docker Compose: Postgres, StarRocks, API) đã khai báo đủ các route dưới đây nhưng **chưa cài đặt** (trả 501), chưa chạy thử.

Khi BE xong: chạy với `VITE_API=http`. Dev server proxy `/api` sang `http://127.0.0.1:8080`, hoặc đặt `VITE_API_BASE=http://localhost:8080`.

| Method | Path | Trả về (`types.ts`) |
|---|---|---|
| GET | `/api/catalog` | `CatalogSnapshot` |
| GET | `/api/flows/:code/versions/:ver` | `FlowVersion` |
| GET | `/api/journeys?mode=agent\|tid\|journey&q=&from=&to=` | `JourneySummary[]` (gốc, kèm `children`) |
| GET | `/api/journeys/recent?limit=` | `JourneySummary[]` (hành trình gốc mới nhất, cho màn tra cứu lúc mở) |
| GET | `/api/journeys/:id` | `JourneyDetail` (đã tính `eval`, kèm `children`, `parent`; mỗi event mang sẵn `calls` = lời gọi phụ) |
| GET | `/api/journeys/:id/agent` | `AgentSummary` |
| POST | `/api/flows/:code/versions/:ver/publish` | `FlowSummary` (bản nháp thành bản đang chạy; bản đang chạy cũ tự ngừng) |
| PATCH | `/api/teams/:code` | `Team` |
| PATCH | `/api/components/:code` | `Component` (chỉ cho demo) |

## Version của hành trình

Mục tiêu: người xem không phải nghĩ về version. **Mỗi hành trình luôn thuộc đúng một version**, và mỗi luồng chỉ có **một bản đang chạy**.

### Cách chọn version (chỉ theo thời gian, không đoán từ event)

- Mỗi version có khoảng hiệu lực **[`activeFrom`, `activeTo`)**:
  - `activeFrom` = giờ publish bản đó.
  - `activeTo` = giờ publish bản kế tiếp, hệ thống tự điền. Trống = đang chạy.
- Hành trình thuộc version có khoảng hiệu lực chứa **giờ bắt đầu** của nó (giờ event của bước đầu). Bắt đầu đúng mốc publish thì tính cho bản mới.
- Hành trình đang chạy dở lúc publish vẫn ở bản cũ tới khi xong. Bản nháp không có hiệu lực, không hành trình nào thuộc về nó.
- Publish bản mới thì bản đang chạy tự ngừng đúng lúc đó. Không có nút "Ngừng", không có % đang chuyển.

Ví dụ PAY_INAPP: v3 hiệu lực 02-10 09:00 → 25-11 10:30, v4 từ 25-11 10:30. Hành trình bắt đầu 10:29:59 thuộc v3 (kể cả khi 10:35 còn chạy), bắt đầu 10:30:00 thuộc v4.

### Quy tắc publish

| Thay đổi so với bản trước | Khi nào publish | Vì sao |
|---|---|---|
| **Sửa** (SLA, tên, mô tả, team, service) | Lúc nào cũng được, sửa bao nhiêu bước cũng được | Các bước không đổi nên đọc event không lệch. SLA mới áp cho hành trình bắt đầu sau lúc publish |
| **Thêm bước** | **Sau khi** các service đã deploy xong | Publish sớm thì máy chưa deploy không bắn event bước mới, hành trình bị báo kẹt giả |
| **Bỏ bước** | **Trước khi** deploy | Publish muộn thì máy đã deploy không bắn event bước cũ, hành trình bị báo kẹt giả |

Thêm và bỏ cần hai thời điểm ngược nhau, nên một bản không nên vừa thêm vừa bỏ bước: tách làm hai bản. Màn bản đồ luồng tự nhắc quy tắc đúng khi xem bản nháp.

### Đánh đổi đã chấp nhận: khoảng giao thoa lúc deploy

Trong lúc đang deploy, hành trình rơi vào khoảng giao thoa có thể có event của một bước không thuộc version của nó. Bước đó **không được vẽ** trên UI (các bước trước và sau vẫn nối liền):

| Trường hợp | Hành trình bị ảnh hưởng | Bước không hiện |
|---|---|---|
| Thêm bước | Bắt đầu trước lúc publish (thuộc bản cũ) nhưng đi qua máy đã deploy | Bước mới |
| Bỏ bước | Bắt đầu sau lúc publish (thuộc bản mới) nhưng đi qua máy chưa deploy | Bước cũ |

Event không mất, chỉ không được vẽ. **Nguồn sự thật** khi cần đối chiếu: bảng event của Ariadne (`journey_step_event`) hoặc log, trace của service. Mất event do produce lỗi thì service tự retry khi produce.

BE tính `JourneyEval` theo `domain/evaluate.ts`: ghép đường đã đi từ event và cạnh (service không gửi `next_step`; bước rẽ nhánh chưa có nhánh nào thì chờ mọi nhánh, hạn theo SLA lớn nhất), bước nhiều TID thành "x/y", bước chưa có event so với `sla_ms` tính từ `ended_at` bước trước, team trạm gãy lấy theo `error.component`. Trạng thái chung ưu tiên Kẹt → Lỗi → Đang chạy → Xong một phần → Thành công; điểm gãy là bước Kẹt, rồi Lỗi, rồi Xong một phần đầu tiên theo `seq`.
