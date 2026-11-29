# Ariadne FE: bàn giao bối cảnh

Tài liệu này để một phiên làm việc mới (người hoặc Claude) nắm nhanh những gì đã đổi ở FE và vì sao.
Đọc kèm `frontend/README.md` (cách chạy, ca mẫu, quy tắc version).

- Repo: `vodoanhoanglong/ariadne`, thư mục `frontend/`
- Branch: `claude/group-run-errors`, tách từ `main` tại `f4d91e0`
- Bản demo đang chạy (mock data, link nộp bài): https://ariadne-drab.vercel.app. Vercel project `ariadne`, Root Directory = `frontend`, nối GitHub: **push lên `main` là tự deploy production**. Không chạy `vercel deploy` trong `frontend/` (Vercel sẽ tìm `frontend/frontend`); deploy tay thì chạy ở gốc repo.
- Tài liệu hệ thống cho team / BTC: https://ariadne-drab.vercel.app/tai-lieu.html. Nguồn `docs/tai-lieu.html`; sửa xong chạy `sh docs/build-tai-lieu.sh` để chép sang `frontend/public/tai-lieu.html`. Sidebar: tên đội + nút Tài liệu ở cuối menu trái.
- BE: khung ở `backend/` (Docker Compose Postgres + StarRocks + API Node), **chưa cài đặt route, chưa chạy thử**. Bản nộp TechDay chỉ dùng mock. Xem `backend/README.md`
- Người dùng mục tiêu: non-tech, high level. Nguyên tắc chung: **tinh gọn, đồng nhất, ít chữ**; cùng một khái niệm thì cùng một chữ, cùng một kiểu ở mọi chỗ.

## Chạy

```bash
cd frontend
npm ci
npm run dev                  # http://localhost:5173
npx tsc -b --noEmit          # typecheck
npm run build                # typecheck + build ra dist/ (Vercel chạy lệnh này)
```

`npx tsc -b` ghi đè `frontend/tsconfig.tsbuildinfo` (file đang được track). Không commit thay đổi của file đó: `git checkout -- frontend/tsconfig.tsbuildinfo`.

## Quyết định sản phẩm (đã chốt với người dùng)

### 1. Version của hành trình: chỉ theo thời gian
- Mỗi version có hiệu lực `[activeFrom, activeTo)`: `activeFrom` = giờ publish bản đó, `activeTo` = giờ publish bản kế tiếp (tự điền).
- Hành trình thuộc version chứa **giờ bắt đầu** của nó. Không đoán version từ event, không có trạng thái "chưa chắc v1 hay v2".
- Mỗi luồng chỉ **một bản đang chạy**. Publish bản mới thì bản cũ tự ngừng. Đã bỏ: % đang chuyển, nút "Ngừng vN", API `retire`.
- Quy tắc publish (màn bản đồ luồng nhắc khi xem bản nháp):
  - Chỉ sửa (SLA, tên, mô tả, team, service): publish lúc nào cũng được.
  - Thêm bước: publish **sau** khi deploy xong.
  - Bỏ bước: publish **trước** khi deploy.
  - Vừa thêm vừa bỏ: tách làm hai bản.
- Đánh đổi đã chấp nhận: hành trình rơi vào khoảng giao thoa lúc deploy có thể thiếu khối bước trên UI; nguồn sự thật là bảng event (`journey_step_event`) hoặc log service.
- Code: `src/domain/version.ts`.

### 2. Trạng thái: 6 chữ, dùng chung mọi chỗ
`Thành công · Đang chạy · Đang kẹt · Lỗi · Xong một phần · Không đi qua` (`src/lib/format.ts`, `STEP_LABEL` / `OVERALL_LABEL`).
- **Đang kẹt** = bước kế tiếp chưa có event và đã quá SLA (tính từ lúc bước trước xong). Không phải "timeout" của service: service trả lỗi timeout là **Lỗi**.
- **Xong một phần** gộp hai trường hợp, kèm "phần thành công / tổng phần" (`StepState.parts`):
  - bước chạy nhiều lần (mỗi dòng event một lần, kể cả dòng `tid = ''`) có lần lỗi, ví dụ `2/5`;
  - bước xong nhưng có lời gọi phụ lỗi (lỗi phụ): tổng = bước + các lời gọi phụ (lời gọi gọi lại tính một, theo lần cuối), ví dụ Checkout `5/6`.
- **Không có `next_step`**: service chỉ gửi `step_code` của mình (đã bỏ cột `next_step` khỏi `journey_step_event`). Đường đã đi ghép từ event + `step_edge`: mỗi bước có event nối về các bước trước có event, bỏ bước trước nằm phía trên một bước trước khác (Gạch nợ → Xử lý pending → Thành công không tô thêm Gạch nợ → Thành công). Bước rẽ nhánh xong mà chưa nhánh nào có event thì chờ mọi nhánh, hạn = `sla_ms` lớn nhất của các nhánh (ít báo kẹt sai, đổi lại phát hiện chậm hơn); dải ghi "Đang chạy sau X" / "Kẹt sau X", Xem bước trỏ vào X (`StepState.waitAfter`). Bước Lỗi mà không bước kế nào có event thì dừng ở đó, không chờ.
- Trạng thái chung ưu tiên **Kẹt → Lỗi → Đang chạy → Xong một phần → Thành công** (`OVERALL_ORDER` trong `src/domain/evaluate.ts`). Đang chạy đứng trên Xong một phần: chưa xong thì chưa kết luận, CS bảo khách chờ.
- Điểm gãy (`breakPoint`): Kẹt, rồi Lỗi, rồi Xong một phần; cùng mức thì bước đầu tiên theo `seq`.
- Chip Kết luận agent: `Không cần xử lý · Lỗi phía khách · Lỗi phía đối tác · Sự cố hệ thống`.

### 3. Màu SLA: chỉ hai khái niệm
- Số thời gian / thanh: **xanh lá = trong SLA, đỏ = quá SLA**, kể cả bước đang chạy hay bước lỗi.
- Bước chưa có event: icon vòng xoay màu trung tính (Kết quả, Thời gian từng bước).
- Chip trên sơ đồ: đang chạy = chip xanh dương nhạt + vòng xoay; đang kẹt = y hệt nhưng đỏ; đã xong = xanh lá (trong SLA) hoặc đỏ đặc (quá SLA). Số trên chip dùng `fmtChip`: ms dưới 1 giây, còn lại giây nguyên, không số thập phân (`110s`), từ 10 phút là phút.
- Chip chỉ dùng đúng các kiểu có trong chú thích, không tự thêm kiểu: bước đã xong (thành công hay lỗi, chạy một hay nhiều lần) là `✓ thời gian` màu theo SLA; lỗi chỉ thể hiện ở màu khối. Chip `⚠ x/y` vàng chỉ cho bước Xong một phần.
- "Đã chạy / Tổng thời gian" ở đầu trang = thời gian thực tế các bước đã có event (hợp các khoảng), không tính bước đang chờ và khoảng chờ giữa các bước (`runTime` trong `src/domain/evaluate.ts`). Bằng tổng các dòng trong "Thời gian từng bước".

### 4. Hiển thị lỗi: một chuẩn
- Một component `ErrCode` (`src/components/ErrCode.tsx`): viên tròn nền nhạt. **Đỏ chỉ khi lỗi làm dừng hành trình** (bước Lỗi / Đang kẹt), còn lại vàng. Kết quả lời gọi: `Success` / `Failed` cùng kiểu.
- Mã lỗi là **số** (`-408`, `4105`, `-63`, `9000`, `-9000`, `51`, `-86002`). Cùng một service lỗi cùng kiểu thì cùng mã ở mọi journey (hằng `E` trong `src/api/mock/data.ts`).
- Dải trạng thái chung: một dòng, cùng một kiểu cho mọi biến thể (icon + "Kẹt tại / Lỗi tại / Đang chạy ở / Lỗi một phần tại X" hoặc "Hoàn tất" + nút Xem bước). Không mã lỗi, không "Quá SLA", không liệt kê lỗi. X = bước đầu tiên (theo `seq`) mang trạng thái chung (`focusSteps`); nhiều bước cùng trạng thái thì thay tên bằng tổng số bước ("Lỗi một phần tại 2 bước"). Xem bước và bước chọn sẵn khi mở trang đều trỏ vào X.
- Khối Kết quả, chuẩn cho mọi bước: Trạng thái, Thời gian / SLA, Lúc chạy, Mã giao dịch (TID, nếu có), **Mã lỗi chỉ khi bước Lỗi**. Bấm mã lỗi mở đúng popup của lời gọi gây lỗi.
- Bước không đi qua: một dòng có icon ở giữa khối ("Chưa tới lượt" / "Không đi qua bước này").

### 5. Khối Chi tiết (đổi tên từ "Chi tiết kỹ thuật")
Mỗi dòng event là **một lần chạy** của bước, khóa `step_code + tid`. Service tự quyết định gửi mấy dòng: cùng `tid` thì dòng sau **ghi đè** dòng trước (primary key, không cộng dồn `calls`); dòng `tid = ''` là một lần chạy như mọi dòng khác, **có tính** vào x/y (mỗi bước tối đa một dòng như vậy). Không dùng TID giả để gom, vì TID dùng để CS tra cứu.

6 case, chia 3 nhóm:

| Nhóm | Case | Dữ liệu |
|---|---|---|
| A · 1 event | 1. Không gọi bên khác | 1 dòng, `calls` rỗng |
| | 2. Có gọi bên khác | 1 dòng, `calls` có phần tử |
| B · N event | 3. Không gọi bên khác | N dòng (mỗi `tid` một dòng, kể cả `''`) |
| | 4. Có gọi bên khác | như 3, một số dòng có `calls` |
| C · Biến thể lời gọi (nằm trong 2 / 4) | 5. Gọi lại (retry) | một phần tử `calls` có `retries: [{ok, ms, error_code?, error_message?}]` = các lần thử trước; `ok` / `ms` / `error_*` của phần tử là lần cuối |
| | 6. Service chưa khai báo | `calls[].target` không có trong catalog |

Trạm chỉ retry lời gọi sang bên khác. "Retry cả trạm" là bước trước gọi lại trạm này, bước trước tự ghi trong `calls` của nó (case 5 ở bước trước).

- **1 event**: hai tab **Data** và **Gọi bên khác** (số lời gọi trên tab, đỏ khi có lời gọi lỗi theo lần cuối). Bấm một lời gọi mở popup chi tiết.
- **N event**: bảng các event xếp theo giờ (Giờ, TID, Nội dung = giá trị chuỗi ngắn đầu tiên trong `extra`, Kết quả, Gọi = số lời gọi, ↻ nếu có gọi lại). Tiêu đề chỉ "Chi tiết" + `?`. Bấm dòng mở popup có hai tab như trên; bấm một lời gọi trong popup thì popup chuyển sang lời gọi đó, có nút ← quay lại (giữ tab đang xem).
- Tab **Data**: TID đầy đủ ở đầu dạng khối bấm để copy (không có TID thì không có khối), bên dưới: Kết quả, Thời gian, Mã lỗi, Nội dung lỗi, Lỗi do (`error.component`, link catalog), Trace ID (copy, chỉ để team service tra log), rồi mỗi key `extra` một dòng (một cấp; object / mảng hiện JSON thu gọn). `ended_at` rỗng: hiện "—", không có dòng Thời gian / SLA, không vẽ thanh; bước kế tính SLA từ `started_at`.
- Tab trống: một icon + một dòng ngắn ("Không gọi bên khác").
- Popup lời gọi (`CallModal` / `CallBody`, dùng chung với bấm mã lỗi ở khối Kết quả): tiêu đề = mục đích, Success / Failed theo lần cuối, huy hiệu ↻ N (rê chuột: "kết quả theo lần gọi cuối"). Gọi tới, Team (tên + code, **link sang catalog** cùng kiểu link của hệ thống), Kênh trực, Mã giao dịch, Thời gian, Mã lỗi, Nội dung. Có gọi lại thì thêm bảng **Số lần thử lại** (Lần, Kết quả, Mã lỗi, Nội dung lỗi, Thời gian).
- Không khớp được catalog: hiện nguyên giá trị gốc + icon cảnh báo, rê chuột / bấm xem giải thích (`Unmapped`); không hiện dòng Team. Danh sách lời gọi bên ngoài không đánh dấu gì.
- Giải thích chỉ nằm sau icon (`Hint`, `src/components/Hint.tsx`): rê chuột hiện, bấm ghim; không chèn câu giải thích vào giao diện.
- Gọi lại do service khai báo trong `retries`, UI không tự đoán (không gộp các phần tử cùng target). `groupCalls` (`src/domain/calls.ts`) ghép `retries` + lần cuối thành danh sách lần thử; x/y lỗi phụ tính mỗi phần tử `calls` là một, theo lần cuối.
- Ca mẫu: N event + dòng không TID + gọi lại: Gạch nợ của KH `10715364`; gọi lại 1 event: Xử lý pending của KH `10562938`; service chưa khai báo: Xác nhận, PIN của KH `10638291`.

### 6. Bố cục trang hành trình
- Đầu trang: 3 khối (tên / thông tin / ghi chú một dòng) giãn đều theo chiều cao khối Kết luận.
- Thứ tự trang: Kết luận → Đường đi (kèm chi tiết bước) → Thời gian từng bước → Hành trình con → Hành trình cha (dưới cùng).
- Hành trình con: bảng riêng sau "Thời gian từng bước"; luồng và bước gọi cùng kiểu tên trên / code dưới, không lặp icon từng dòng. Khối Kết quả của bước gọi chỉ có link "N hành trình con" nhảy xuống bảng và tô sáng các dòng gọi từ bước đó.
- Kết luận agent: một nút **Soạn tin** mở popup danh sách tin theo thứ tự ưu tiên (cùng một kiểu), chọn tin thì xem bản nháp + Copy; "Xem thêm" chỉ hiện khi đoạn tóm tắt thật sự bị cắt; mọi thứ mở bằng popup (`src/components/Modal.tsx`), không làm giãn layout.
- Chú thích sơ đồ, bản đồ luồng và "Thời gian từng bước": nút "Chú thích" mở popup (`src/components/LegendPopover.tsx`).
- Màn Tra cứu: ô "có N hành trình con" trên dòng kết quả rê chuột thì hiện chú thích, bấm / chạm thì ghim (không mở hành trình); chú thích định vị fixed để không bị khối danh sách cắt (`KidBadge` trong `src/pages/SearchPage.tsx`).

### 7. Bản đồ luồng (Catalog)
- So với bản trước: bước mới (xanh), bước sửa (cam, phần bị sửa tô cam), **bước bỏ / đường bỏ** vẽ mờ, gạch ngang, nét đứt.
- SLA đổi hiện `⏱ 2s → 4s`, giá trị mới tô cam.
- Bản nháp không hiện hiệu lực. Ghi chú bản nháp: "Bản nháp" / "Chỉ cập nhật thông tin bước…" / "Có bước mới…" / "Có bước bị loại bỏ…" / "Có cả bước mới và bước bị loại bỏ…".
- Ô chọn phiên bản: chấm màu + số bản, trạng thái bằng chữ cùng màu, dòng dưới là hiệu lực.

## Hợp đồng dữ liệu BE cần thêm (mock đã có)
Schema đã chép vào `backend/db/` (`postgres/001_catalog.sql`, `starrocks/001_runtime.sql`); route khai báo ở `backend/api/src/routes/`.
- `StepEvent.endedAt` có thể rỗng; `StepEvent.extra` là JSON bất kỳ (theo `starrocks_schema.sql`).
- Cột mới `journey_step_event.calls JSON`: `[{target, purpose, ok, ms, error_code?, error_message?, retries?: [{ok, ms, error_code?, error_message?}]}]`, tối đa 50 phần tử, service gửi kèm event. API trả về `StepEvent.calls?: StepCall[]` (`error: {code, message}`, `retries?: StepCallTry[]`, thêm `teamCode` tra catalog theo `target`). "x/y" của lỗi phụ (`5/6`) tính từ mảng này.
- Bỏ `GET /api/traces/:traceId` và kiểu `TraceCall`: FE không gọi thêm API nào để lấy lời gọi phụ.
- `calls[].target` (và `error_component`) **bắt buộc là `component_code` trong `catalog.component`**: Ariadne tra tên, team, kênh trực theo đó. Đối tác ngoài MoMo cũng khai báo thành component (`team_code` NULL, có `external`). Target chưa khai báo: UI hiện nguyên code + icon cảnh báo (rê chuột xem giải thích), không có dòng Team, không đoán là đối tác bên ngoài (ca mẫu `device-trust` ở bước Xác nhận, PIN của KH `10638291`). Mock đã khai báo đủ các service chỉ xuất hiện như lời gọi phụ, bỏ bảng tra tạm `CALL_TEAM`.
- SDK nên có hàm bọc lời gọi ra ngoài (ví dụ `ariadne.call(target, purpose, fn)`) để tự đo thời gian và ghi `ok` / `error`.
- `VersionMatch` chỉ còn `{ version }`; bỏ `FlowSummary.switching`, `FlowSwitch`, API `retireFlow`.
- `POST /publish`: bản nháp thành bản đang chạy (`activeFrom` = bây giờ), bản đang chạy cũ tự ngừng (`activeTo` = bây giờ).

## Ca demo (giờ demo cố định 25-11 10:44:00)
| Tra | Tình huống |
|---|---|
| KH `10638291` | PAY_INAPP v4 thành công |
| KH `10562938` | PAY_INAPP đi qua Xử lý pending (EVN chậm, hỏi lại 3 lần) rồi thành công |
| KH `10471236` | Đang chạy ở Chấm gian lận |
| KH `10293847` | 3 hành trình: 10:41 đang kẹt ở Gạch nợ (Checkout có lỗi phụ Gift `5/6`); 10:20 xong một phần 2/3 + hành trình con cashback (TID `148210494336`, lỗi `-9000` nhưng tiền đã vào); 09:15 CASHIN lỗi phía khách `51` |
| KH `10384756` | PAY_QR lỗi `-86002` ngân hàng bảo trì |
| KH `10829475` | PAY_INAPP v3 kẹt sau Gạch nợ: Gạch nợ xong 10:26:17, chưa nhánh nào có event, quá 10 phút (hạn dài nhất là Xử lý pending) → "Kẹt sau Gạch nợ", 3 nhánh cùng Đang kẹt |
| KH `10715364` | Gạch nợ 5 event (1 dòng mở phiên lô không TID + 4 hóa đơn), hỏng 3 (`4105` ×2, `-63`) → `2/5`; hóa đơn Điện T11 có gọi lại EVN. 3 lần hoàn tiền. Sau giao dịch lỗi phụ Khuyến mãi `1006` (`1/2`), `extra` lồng nhau, `ended_at` rỗng → dải "Lỗi một phần tại 2 bước" |
| Catalog › PAY_INAPP v5 (nháp) | Có bước mới (Gửi hóa đơn điện tử), SLA Sau giao dịch 5s → 8s |
| Catalog › CASHIN v3 (nháp) | Bỏ bước Gửi NAPAS, Khởi tạo lệnh 2s → 4s |

## Còn tồn
- Cảnh báo build `Unexpected "}" [css-syntax-error]` có từ trước, chưa xử lý.
- `README.md` ở gốc repo đã ghi rõ: `frontend/` là sản phẩm nộp, `backend/` là khung, `src/` + `web/` là prototype Node cũ (phần đó vẫn ghi mã `GIFT.4.TIMEOUT`).
- `backend/`: seed ca mẫu, cài đặt route, dùng lại `evaluate.ts` / `calls.ts` (xem mục Việc tiếp theo trong `backend/README.md`).
