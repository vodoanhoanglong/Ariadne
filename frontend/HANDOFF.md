# Ariadne FE: bàn giao bối cảnh

Tài liệu này để một phiên làm việc mới (người hoặc Claude) nắm nhanh những gì đã đổi ở FE và vì sao.
Đọc kèm `frontend/README.md` (cách chạy, ca mẫu, quy tắc version).

- Repo: `vodoanhoanglong/ariadne`, thư mục `frontend/`
- Branch: `claude/group-run-errors`, tách từ `main` tại `f4d91e0`
- Bản demo đang chạy (mock data): https://claude.ai/artifact/VrsM2YXBaZ7QreArTvrtbm
- Người dùng mục tiêu: non-tech, high level. Nguyên tắc chung: **tinh gọn, đồng nhất, ít chữ**; cùng một khái niệm thì cùng một chữ, cùng một kiểu ở mọi chỗ.

## Chạy

```bash
cd frontend
npm ci
npm run dev                  # http://localhost:5173
npx tsc -b --noEmit          # typecheck
npx vite build --base=./     # build tĩnh (dùng --base=./ khi đăng lên artifact)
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
  - bước chạy nhiều lần (mỗi TID một lần) có lần lỗi, ví dụ `1/4`;
  - bước xong nhưng có lời gọi phụ lỗi (lỗi phụ): tổng = bước + các lời gọi phụ, ví dụ Checkout `5/6`.
- Điểm gãy (`breakPoint`): ưu tiên Kẹt / Lỗi trước, rồi mới Xong một phần.
- Chip Kết luận agent: `Không cần xử lý · Lỗi phía khách · Lỗi phía đối tác · Sự cố hệ thống`.

### 3. Màu SLA: chỉ hai khái niệm
- Số thời gian / thanh: **xanh lá = trong SLA, đỏ = quá SLA**, kể cả bước đang chạy hay bước lỗi.
- Bước chưa có event: icon vòng xoay màu trung tính (Kết quả, Thời gian từng bước).
- Chip trên sơ đồ: đang chạy = chip xanh dương nhạt + vòng xoay; đang kẹt = y hệt nhưng đỏ; đã xong = xanh lá (trong SLA) hoặc đỏ đặc (quá SLA). Số trên chip dùng `fmtChip`: ms dưới 1 giây, còn lại giây nguyên, không số thập phân (`110s`), từ 10 phút là phút.
- "Đã chạy / Tổng thời gian" ở đầu trang = thời gian thực tế các bước đã có event (hợp các khoảng), không tính bước đang chờ và khoảng chờ giữa các bước (`runTime` trong `src/domain/evaluate.ts`). Bằng tổng các dòng trong "Thời gian từng bước".

### 4. Hiển thị lỗi: một chuẩn
- Một component `ErrCode` (`src/components/ErrCode.tsx`): viên tròn nền nhạt. **Đỏ chỉ khi lỗi làm dừng hành trình** (bước Lỗi / Đang kẹt), còn lại vàng. Kết quả lời gọi: `Success` / `Failed` cùng kiểu.
- Mã lỗi là **số** (`-408`, `4105`, `-63`, `9000`, `-9000`, `51`, `-86002`). Cùng một service lỗi cùng kiểu thì cùng mã ở mọi journey (hằng `E` trong `src/api/mock/data.ts`).
- Dải trạng thái chung (một dòng): chỉ hiện mã của lỗi làm dừng hành trình (luôn một mã), hoặc "Quá SLA" khi kẹt. Xong một phần không hiện mã.
- Khối Kết quả, chuẩn cho mọi bước: Trạng thái, Thời gian / SLA, Lúc chạy, Mã giao dịch (TID, nếu có), **Mã lỗi chỉ khi bước Lỗi**. Bấm mã lỗi mở đúng popup của lời gọi phụ gây lỗi.
- Bước không đi qua: một dòng có icon ở giữa khối ("Chưa tới lượt" / "Không đi qua bước này").

### 5. Chi tiết kỹ thuật
- Tab **Dữ liệu event**: event của trạm chính; trạm chạy nhiều lần thì event mới nhất.
- Tab **Lời gọi phụ** (số đếm màu trung tính): gộp lời gọi của mọi lần chạy; **mỗi lần chạy cũng là một lời gọi**, có cột TID (chỉ hiện khi có lời gọi mang TID). Không có lời gọi phụ thì không hiện Trace ID.
- Bấm một dòng mở popup `CallDetail` (dùng chung với bấm mã lỗi): Gọi tới (tên + code), Team (tên + code), Kênh trực, Mã giao dịch, Thời gian, Mã lỗi + Nội dung (error desc). Lời gọi có event riêng (một lần chạy) thì thêm mục "Dữ liệu event".

### 6. Bố cục trang hành trình
- Đầu trang: 3 khối (tên / thông tin / ghi chú một dòng) giãn đều theo chiều cao khối Kết luận.
- Hành trình cha / con: khối riêng ngay trên "Thời gian từng bước", không nằm ở đầu trang.
- Kết luận agent: một nút **Soạn tin** mở popup danh sách tin theo thứ tự ưu tiên (cùng một kiểu), chọn tin thì xem bản nháp + Copy; "Xem thêm" chỉ hiện khi đoạn tóm tắt thật sự bị cắt; mọi thứ mở bằng popup (`src/components/Modal.tsx`), không làm giãn layout.
- Chú thích sơ đồ, bản đồ luồng và "Thời gian từng bước": nút "Chú thích" mở popup (`src/components/LegendPopover.tsx`).

### 7. Bản đồ luồng (Catalog)
- So với bản trước: bước mới (xanh), bước sửa (cam, phần bị sửa tô cam), **bước bỏ / đường bỏ** vẽ mờ, gạch ngang, nét đứt.
- SLA đổi hiện `⏱ 2s → 4s`, giá trị mới tô cam.
- Bản nháp không hiện hiệu lực. Ghi chú bản nháp: "Bản nháp" / "Chỉ cập nhật thông tin bước…" / "Có bước mới…" / "Có bước bị loại bỏ…" / "Có cả bước mới và bước bị loại bỏ…".
- Ô chọn phiên bản: chấm màu + số bản, trạng thái bằng chữ cùng màu, dòng dưới là hiệu lực.

## Hợp đồng dữ liệu BE cần thêm (mock đã có)
- `StepEvent.calls?: { total, failed }`: đếm lời gọi phụ trong trace của event (để ra `5/6`).
- `TraceCall.error?: { code, message }`: lời gọi lỗi nào cũng có mã + nội dung riêng.
- `TraceCall.teamCode?`, `TraceCall.tid?` (lời gọi thuộc lần chạy nào; không bắt buộc).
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
| KH `10715364` | Gạch nợ 4 lần, hỏng 3 (`4105` ×2, `-63`), 3 lần hoàn tiền |
| Catalog › PAY_INAPP v5 (nháp) | Có bước mới (Gửi hóa đơn điện tử), SLA Sau giao dịch 5s → 8s |
| Catalog › CASHIN v3 (nháp) | Bỏ bước Gửi NAPAS, Khởi tạo lệnh 2s → 4s |

## Còn tồn
- Cảnh báo build `Unexpected "}" [css-syntax-error]` có từ trước, chưa xử lý.
- `README.md` ở gốc repo (bản demo BE cũ trong `web/`) vẫn ghi mã `GIFT.4.TIMEOUT`; không thuộc FE nên chưa sửa.
