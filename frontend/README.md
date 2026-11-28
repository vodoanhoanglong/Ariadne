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
| `#/flows/:code/:ver` | Bản đồ luồng (trang chi tiết, mở từ Catalog › Luồng hoặc từ hành trình): bản đang chạy, thanh % khi đang chuyển bản, bước mới so với bản trước | 09, 10 |
| `#/catalog?tab=&flow=&comp=&team=` | Catalog: luồng (bản đang chạy hoặc thanh chuyển bản, các bản, publish); service (nhóm app / dịch vụ / đối tác, mã cấu hình, SDK); team (kênh trực có link, người phụ trách) | 11, 12 |

Giờ demo cố định `25/11/2026 10:44:00` để trạng thái "quá SLA" luôn tái hiện được.

## Ca mẫu

| Tra | Thấy gì |
|---|---|
| Mã khách hàng `10638291` | Ca thuận lợi: PAY_INAPP v4 đi hết 9 bước tới Thành công, không lỗi |
| Mã khách hàng `10293847` | 3 hành trình gốc: PAY_INAPP 10:41 kẹt Gạch nợ (quá SLA, Gift lỗi phụ); PAY_INAPP 10:20 xong 2/3 hóa đơn + hoàn tiền, có 1 hành trình con cashback; CASHIN 09:15 bị ngân hàng từ chối |
| Mã giao dịch `91530288103` | Hóa đơn nước bị từ chối, trạm Gạch nợ chọn sẵn |
| Mã giao dịch `148210494336` | Hành trình con cashback: SOF -9000 nhưng Core vẫn ghi |
| Mã khách hàng `10384756` | QR, nguồn ngân hàng liên kết bảo trì (-86002) |
| Mã khách hàng `10471236` | PAY_INAPP v4 đang chạy ở Chấm gian lận (nhận ra v4 vì Xác nhận không gửi `nextStep`) |
| Mã khách hàng `10562938` | PAY_QR đang chuyển v1 → v2, giao dịch dừng ngay chỗ hai bản khác nhau: "chưa chắc v1 hay v2" |
| Catalog → PAY_INAPP | Đang chuyển v3 → v4 (97%); hành trình 10:20 vẫn theo v3, hành trình 10:41 theo v4 |

## Cấu trúc

```
src/
  types.ts              Kiểu dữ liệu = hợp đồng FE ↔ BE
  api/client.ts         Interface AriadneApi + chọn mock hay http
  api/http.ts           Gọi REST thật (chưa có BE)
  api/mock/data.ts      Team, component, flow version, journey, event, trace, kết luận agent
  api/mock/index.ts     Mock API, cùng chữ ký với BE
  domain/version.ts     Suy ra version của hành trình từ cửa sổ active_from/active_to và event (BE port lại)
  domain/evaluate.ts    Tính trạng thái từng trạm và điểm gãy lúc xem (BE port lại logic này)
  lib/layout.ts         Xếp đồ thị bước thành pipeline trái → phải (cột, làn)
  components/Pipeline   Đồ thị bước bằng React Flow, dùng cho Hành trình và Bản đồ luồng
  pages/                4 màn hình
```

## Nối BE

Chạy với `VITE_API=http`. Dev server proxy `/api` sang `http://127.0.0.1:8080`, hoặc đặt `VITE_API_BASE`.

| Method | Path | Trả về (`types.ts`) |
|---|---|---|
| GET | `/api/catalog` | `CatalogSnapshot` |
| GET | `/api/flows/:code/versions/:ver` | `FlowVersion` |
| GET | `/api/journeys?mode=agent\|tid\|journey&q=&from=&to=` | `JourneySummary[]` (gốc, kèm `children`) |
| GET | `/api/journeys/recent?limit=` | `JourneySummary[]` (hành trình gốc mới nhất, cho màn tra cứu lúc mở) |
| GET | `/api/journeys/:id` | `JourneyDetail` (đã tính `eval`, kèm `children`, `parent`) |
| GET | `/api/traces/:traceId` | `TraceCall[]` |
| GET | `/api/journeys/:id/agent` | `AgentSummary` |
| POST | `/api/flows/:code/versions/:ver/publish` | `FlowSummary` |
| POST | `/api/flows/:code/versions/:ver/retire` | `FlowSummary` (ngừng bản cũ, điền `activeTo`) |
| PATCH | `/api/teams/:code` | `Team` |
| PATCH | `/api/components/:code` | `Component` (chỉ cho demo) |

## Version của hành trình

Event không mang version. Mỗi version có `activeFrom` / `activeTo` (hệ thống tự điền):

1. Ứng viên = các bản đã publish có cửa sổ chứa giờ bắt đầu hành trình. Thường một, đang chuyển bản thì hai.
2. Hai ứng viên thì giữ bản mà event khớp (`domain/version.ts › fits`): mọi bước có trong bản, mỗi bước có bước đứng trước cũng có event, `nextStep` đúng cạnh, bước rẽ nhánh đã xong phải có `nextStep`.
3. Khớp cả hai: `match.kind = "unsure"`, hiển thị theo bản mới, chỉ báo quá SLA khi quá ở mọi bản.

MVP:
- `activeFrom` điền lúc publish: luồng mới hoặc chỉ sửa SLA/tên thì bằng giờ publish; thêm bước thì bằng giờ bắt đầu sớm nhất của hành trình có event bước mới (một câu SQL).
- `activeTo` của bản cũ điền khi team bấm **Ngừng vN** ở Catalog (`retireFlow`), bằng giờ bấm.
- Publish lúc nào cũng được (catalog khai báo trước, các team bắn event sau). Tối đa hai bản cùng chạy: đang chuyển mà publish thêm thì bản cũ nhất ngừng luôn.
- `FlowSummary.switching` là % hành trình 30 phút qua đi theo bản mới.

Mở rộng sau (xem artifact, tab Lộ trình): tự ngừng bản cũ sau 30 phút không còn hành trình, nhận ra bỏ bước / đổi cạnh, quét lại khi xem, cảnh báo "event không khớp bản nào".

BE tính `JourneyEval` theo `domain/evaluate.ts`: đi từ bước đầu theo cạnh và `nextStep`, bước nhiều TID thành "x/y", bước chưa có event so với `sla_ms` tính từ `ended_at` bước trước, team trạm gãy lấy theo `error.component`.
