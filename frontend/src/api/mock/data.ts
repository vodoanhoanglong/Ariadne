/*
 * Dữ liệu mẫu, khớp các kịch bản và use case trong tài liệu thiết kế.
 * Giờ demo cố định: 25/11/2026 10:44:00 (+07:00). Mọi tên team, kênh, PIC, số liệu là minh họa.
 */
import type { Component, FlowStep, FlowVersion, Journey, StepCall, StepCallTry, StepEdge, StepEvent, Team } from "../../types";

export const DEMO_NOW = Date.parse("2026-11-25T10:44:00+07:00");
const DAY = "2026-11-25";
const at = (hms: string, day = DAY) => `${day}T${hms}+07:00`;

/* ---------------- Catalog ---------------- */

export const TEAMS: Team[] = [
  { teamCode: "billpay", name: "Thanh toán hóa đơn", description: "Điện, nước, internet: tra cứu và gạch nợ với nhà cung cấp", contactChannel: "#billpay-oncall", contactUrl: "https://slack.com/app_redirect?channel=billpay-oncall", picDefault: "Trần Minh Khoa", active: true },
  { teamCode: "payx", name: "Nền tảng thanh toán", description: "Lõi xử lý mọi giao dịch trả tiền trong app", contactChannel: "#payx-oncall", contactUrl: "https://slack.com/app_redirect?channel=payx-oncall", picDefault: "Lê Thu Hà", active: true },
  { teamCode: "app", name: "Ứng dụng MoMo", description: "Các màn hình người dùng chạm vào khi trả tiền", contactChannel: "#app-payment", contactUrl: "https://slack.com/app_redirect?channel=app-payment", picDefault: "Phạm Quốc Bảo", active: true },
  { teamCode: "sof", name: "Nguồn tiền", description: "Trừ tiền từ Ví MoMo hoặc ngân hàng liên kết", contactChannel: "#sof-oncall", contactUrl: "https://slack.com/app_redirect?channel=sof-oncall", picDefault: "Nguyễn Hoàng Yến", active: true },
  { teamCode: "ttt", name: "Túi Thần Tài", description: "Sản phẩm sinh lời, cũng dùng để trả tiền", contactChannel: "#ttt-oncall", contactUrl: "https://slack.com/app_redirect?channel=ttt-oncall", picDefault: "Võ Đức Thịnh", active: true },
  { teamCode: "core", name: "Sổ cái", description: "Ghi nhận giao dịch và số dư của mọi ví", contactChannel: "#core-oncall", contactUrl: "https://slack.com/app_redirect?channel=core-oncall", picDefault: "Đặng Ngọc Lan", active: true },
  { teamCode: "after", name: "Sau thanh toán", description: "Thông báo, lịch sử và các việc chạy sau khi trả tiền xong", contactChannel: "#after-payment", contactUrl: "https://slack.com/app_redirect?channel=after-payment", picDefault: "Bùi Gia Huy", active: true },
  { teamCode: "promo", name: "Khuyến mãi", description: "Mã giảm giá và ưu đãi khi thanh toán", contactChannel: "#promotion-oncall", contactUrl: "https://slack.com/app_redirect?channel=promotion-oncall", picDefault: "Hồ Thanh Tâm", active: true },
  { teamCode: "gift", name: "Quà tặng", description: "Voucher và tiền thưởng sau giao dịch", contactChannel: "#gift-oncall", contactUrl: "https://slack.com/app_redirect?channel=gift-oncall", picDefault: "Ngô Bảo Trân", active: true },
  { teamCode: "bank", name: "Ngân hàng", description: "Nạp, rút tiền và kết nối NAPAS", contactChannel: "#bank-oncall", contactUrl: "https://slack.com/app_redirect?channel=bank-oncall", picDefault: "Phan Tuấn Kiệt", active: true },
  { teamCode: "risk", name: "Chống gian lận", description: "Chấm điểm rủi ro, chặn giao dịch đáng ngờ", contactChannel: "#risk-oncall", contactUrl: "https://slack.com/app_redirect?channel=risk-oncall", picDefault: "Đỗ Mai Anh", active: true },
  { teamCode: "topup", name: "Nạp điện thoại", description: "Nạp tiền điện thoại, gói data cho mọi nhà mạng", contactChannel: "#topup-oncall", contactUrl: "https://slack.com/app_redirect?channel=topup-oncall", picDefault: "Lý Thanh Phong", active: true },
  { teamCode: "merchant", name: "Đối tác cửa hàng", description: "Báo kết quả thanh toán cho cửa hàng", contactChannel: "#merchant-oncall", contactUrl: "https://slack.com/app_redirect?channel=merchant-oncall", picDefault: "Huỳnh Nhật Nam", active: true },
];

export const COMPONENTS: Component[] = [
  { componentCode: "PaymentConfirm", layer: "APP", name: "Màn xác nhận thanh toán", description: "Người dùng xem lại số tiền và nhập mã PIN", teamCode: "app", active: true },
  { componentCode: "QrScanScreen", layer: "APP", name: "Màn quét mã QR", description: "Mở camera, đọc mã QR của cửa hàng", teamCode: "app", active: true },
  { componentCode: "CashoutScreen", layer: "APP", name: "Màn rút tiền", description: "Chọn ngân hàng và số tiền muốn rút", teamCode: "app", active: true },
  { componentCode: "billpay", layer: "BE", name: "Thanh toán hóa đơn", description: "Tra cứu hóa đơn, gạch nợ với nhà cung cấp", teamCode: "billpay", active: true },
  { componentCode: "payment-core", layer: "BE", name: "Lõi thanh toán", description: "Tạo đơn, điều phối các bước trả tiền, trả kết quả", teamCode: "payx", active: true },
  { componentCode: "sof", layer: "BE", name: "Nguồn tiền", description: "Trừ tiền từ Ví MoMo hoặc ngân hàng liên kết", teamCode: "sof", active: true },
  { componentCode: "ttt", layer: "BE", name: "Túi Thần Tài", description: "Trừ và cộng tiền ở Túi Thần Tài", teamCode: "ttt", active: true },
  { componentCode: "core", layer: "BE", name: "Sổ cái", description: "Ghi nhận giao dịch vào sổ kế toán", teamCode: "core", active: true },
  { componentCode: "after-payment", layer: "BE", name: "Xử lý sau thanh toán", description: "Gửi thông báo, lưu lịch sử, kích hoạt quà", teamCode: "after", active: true },
  { componentCode: "kindle", layer: "BE", name: "Khuyến mãi", description: "Áp mã giảm giá, tính ưu đãi cho giao dịch", teamCode: "promo", active: true },
  { componentCode: "gift", layer: "BE", name: "Quà tặng", description: "Phát voucher, hoàn tiền thưởng sau giao dịch", teamCode: "gift", active: true },
  { componentCode: "risk", layer: "BE", name: "Chống gian lận", description: "Chấm điểm rủi ro trước khi trừ tiền", teamCode: "risk", active: true },
  { componentCode: "bank-transfer", layer: "BE", name: "Nạp tiền từ ngân hàng", description: "Nhận tiền từ ngân hàng chuyển vào ví", teamCode: "bank", active: true },
  { componentCode: "napas", layer: "BE", name: "Cổng NAPAS", description: "Kết nối mạng thanh toán liên ngân hàng NAPAS", teamCode: "bank", active: true },
  { componentCode: "bank-cashout", layer: "BE", name: "Rút tiền về ngân hàng", description: "Chuyển tiền từ ví về tài khoản ngân hàng", teamCode: "bank", active: false },
  { componentCode: "topup", layer: "BE", name: "Nạp điện thoại", description: "Nhận lệnh nạp từ Lõi thanh toán, gọi cổng nhà mạng", teamCode: "topup", active: true },
  { componentCode: "telco-gw", layer: "BE", name: "Cổng nhà mạng", description: "Kết nối Viettel, Vinaphone, Mobifone để nạp tiền", teamCode: "topup", active: true },
  { componentCode: "carrier-viettel", layer: "BE", name: "Nhà mạng Viettel", description: "Nhà mạng, kết nối qua Cổng nhà mạng", teamCode: "topup", active: true, external: "Viettel, qua Cổng nhà mạng của team Nạp điện thoại" },
  { componentCode: "merchant-notify", layer: "BE", name: "Báo cửa hàng", description: "Báo cho cửa hàng biết đã nhận được tiền", teamCode: "merchant", active: true },
  { componentCode: "biller-evn", layer: "BE", name: "Điện lực EVN HCM", description: "Nhà cung cấp điện, kết nối qua Billpay", teamCode: "billpay", active: true, external: "EVN HCM, qua connector của Billpay" },
  { componentCode: "biller-water", layer: "BE", name: "Công ty cấp nước", description: "Nhà cung cấp nước, kết nối qua Billpay", teamCode: "billpay", active: true, external: "Nhà cung cấp nước, qua connector của Billpay" },
  { componentCode: "bank-issuer", layer: "BE", name: "Ngân hàng phát hành thẻ", description: "Ngân hàng của người dùng, duyệt hoặc từ chối giao dịch", teamCode: null, active: true, external: "Ngân hàng phát hành thẻ, bên ngoài MoMo" },
  { componentCode: "linked-bank", layer: "BE", name: "Ngân hàng liên kết", description: "Ngân hàng người dùng liên kết với ví", teamCode: null, active: true, external: "Ngân hàng liên kết, bên ngoài MoMo" },
  // Service chỉ xuất hiện như lời gọi phụ (không làm bước nào): vẫn phải khai báo để tra team, kênh trực theo target
  { componentCode: "fee", layer: "BE", name: "Tính phí", description: "Tính phí dịch vụ cho giao dịch", teamCode: "payx", active: false },
  { componentCode: "auth", layer: "BE", name: "Xác thực", description: "Kiểm mã PIN, sinh trắc học của người dùng", teamCode: "app", active: false },
  { componentCode: "wallet-balance", layer: "BE", name: "Số dư ví", description: "Đọc số dư Ví MoMo trước khi trừ tiền", teamCode: "sof", active: false },
  { componentCode: "risk-model", layer: "BE", name: "Mô hình rủi ro", description: "Chấm điểm rủi ro cho từng giao dịch", teamCode: "risk", active: false },
  { componentCode: "compass", layer: "BE", name: "Định tuyến Túi Thần Tài", description: "Xác định túi cũ hay túi mới khi cộng tiền", teamCode: "ttt", active: false },
  { componentCode: "rate-limiter", layer: "BE", name: "Giới hạn tốc độ Core", description: "Điều tiết lượng lệnh đi vào Sổ cái", teamCode: "core", active: false },
  { componentCode: "biller-inet", layer: "BE", name: "Nhà cung cấp internet", description: "Nhà cung cấp internet, kết nối qua Billpay", teamCode: "billpay", active: false, external: "Nhà cung cấp internet, qua connector của Billpay" },
];

type S = [code: string, title: string, comp: string, slaMs: number, seq: number];
const steps = (arr: S[]): FlowStep[] => arr.map(([stepCode, title, componentCode, slaMs, seq]) => ({ stepCode, title, componentCode, slaMs, seq }));
const edges = (arr: [string, string][]): StepEdge[] => arr.map(([fromStep, toStep]) => ({ fromStep, toStep }));
/** Cạnh gọi đồng bộ (request/response): bước sau chạy bên trong bước trước */
const calls = (arr: [string, string][]): StepEdge[] => arr.map(([fromStep, toStep]) => ({ fromStep, toStep, kind: "call" }));

const PAY3_STEPS = steps([
  ["BILL_INFO", "Truy vấn hóa đơn", "billpay", 3000, 10],
  ["CHECKOUT", "Checkout", "payment-core", 2000, 20],
  ["CONFIRM", "Xác nhận, PIN", "PaymentConfirm", 60000, 30],
  ["SOF_DEBIT", "Trừ Ví MoMo", "sof", 1000, 40],
  ["TTT_DEBIT", "Trừ Túi Thần Tài", "ttt", 1500, 41],
  ["LEDGER", "Ghi sổ", "core", 1000, 50],
  ["BILLER_SETTLE", "Gạch nợ", "billpay", 30000, 60],
  ["PENDING", "Xử lý pending", "payment-core", 600000, 71],
  ["RESULT_OK", "Thành công", "payment-core", 2000, 80],
  ["REFUND", "Hoàn tiền", "payment-core", 60000, 81],
  ["AFTER_PAY", "Sau giao dịch", "after-payment", 5000, 90],
]);
const PAY3_EDGES = edges([
  ["BILL_INFO", "CHECKOUT"], ["CHECKOUT", "CONFIRM"], ["CONFIRM", "SOF_DEBIT"], ["CONFIRM", "TTT_DEBIT"],
  ["SOF_DEBIT", "LEDGER"], ["TTT_DEBIT", "LEDGER"], ["LEDGER", "BILLER_SETTLE"],
  ["BILLER_SETTLE", "RESULT_OK"], ["BILLER_SETTLE", "PENDING"], ["BILLER_SETTLE", "REFUND"],
  ["PENDING", "RESULT_OK"], ["PENDING", "REFUND"], ["RESULT_OK", "AFTER_PAY"], ["REFUND", "AFTER_PAY"],
]);
const PAY4_STEPS: FlowStep[] = [
  ...PAY3_STEPS.map((s) => (s.seq >= 40 ? { ...s, seq: s.seq + 5 } : s)),
  { stepCode: "FRAUD_SCORE", title: "Chấm gian lận", componentCode: "risk", slaMs: 800, seq: 40 },
];
// v4: Chấm gian lận chen giữa Xác nhận và Trừ tiền; chỗ chọn Ví MoMo / Túi Thần Tài dời sang Chấm gian lận
const PAY4_EDGES = [
  ...PAY3_EDGES.filter((e) => e.fromStep !== "CONFIRM"),
  ...edges([["CONFIRM", "FRAUD_SCORE"], ["FRAUD_SCORE", "SOF_DEBIT"], ["FRAUD_SCORE", "TTT_DEBIT"]]),
];

const QR1_STEPS = steps([
  ["QR_SCAN", "Quét QR", "QrScanScreen", 60000, 10],
  ["CHECKOUT", "Checkout", "payment-core", 2000, 20],
  ["CONFIRM", "Xác nhận, PIN", "PaymentConfirm", 60000, 30],
  ["SOF_DEBIT", "Trừ nguồn tiền", "sof", 3000, 40],
  ["LEDGER", "Ghi sổ", "core", 1000, 50],
  ["RESULT_FAIL", "Báo thất bại", "payment-core", 2000, 51],
  ["MERCHANT_NOTIFY", "Báo merchant", "merchant-notify", 5000, 60],
  ["AFTER_PAY", "Sau giao dịch", "after-payment", 5000, 70],
]);
const QR1_EDGES = edges([
  ["QR_SCAN", "CHECKOUT"], ["CHECKOUT", "CONFIRM"], ["CONFIRM", "SOF_DEBIT"], ["SOF_DEBIT", "LEDGER"],
  ["SOF_DEBIT", "RESULT_FAIL"], ["LEDGER", "MERCHANT_NOTIFY"], ["MERCHANT_NOTIFY", "AFTER_PAY"], ["RESULT_FAIL", "AFTER_PAY"],
]);

export const FLOW_META: Record<string, { name: string; ownerTeam: string; description: string }> = {
  PAY_INAPP: { name: "Thanh toán dịch vụ trong app", ownerTeam: "payx", description: "Hóa đơn điện nước, nạp điện thoại, mua vé, mini app" },
  PAY_QR: { name: "Thanh toán QR tại quầy", ownerTeam: "payx", description: "Quét QR cửa hàng hoặc đưa mã cho thu ngân" },
  CASHIN: { name: "Nạp tiền vào ví", ownerTeam: "bank", description: "Ngân hàng liên kết, thẻ ATM qua NAPAS, VietQR" },
  PROMO_CASHBACK: { name: "Khuyến mãi sau giao dịch", ownerTeam: "promo", description: "Luồng con: trả cashback, xu sau giao dịch" },
  TOPUP: { name: "Nạp tiền điện thoại", ownerTeam: "topup", description: "Nạp tiền, gói data; chuỗi gọi đồng bộ tới nhà mạng" },
  CASHOUT: { name: "Rút tiền về ngân hàng", ownerTeam: "bank", description: "Rút từ ví hoặc Túi Thần Tài về ngân hàng" },
};

const fv = (flowCode: string, version: number, rest: Omit<FlowVersion, "flowCode" | "version" | "name" | "ownerTeam">): FlowVersion => ({
  flowCode,
  version,
  name: FLOW_META[flowCode].name,
  ownerTeam: FLOW_META[flowCode].ownerTeam,
  ...rest,
});

export const FLOW_VERSIONS: FlowVersion[] = [
  fv("PAY_INAPP", 2, {
    status: "RETIRED",
    publishedAt: at("09:00:00", "2026-08-12"),
    activeFrom: at("09:00:00", "2026-08-12"),
    activeTo: at("09:00:00", "2026-10-02"),
    steps: PAY3_STEPS.filter((s) => s.stepCode !== "TTT_DEBIT"),
    edges: PAY3_EDGES.filter((e) => e.fromStep !== "TTT_DEBIT" && e.toStep !== "TTT_DEBIT"),
    note: "Chỉ còn dùng để hiển thị hành trình đã chạy theo v2.",
  }),
  fv("PAY_INAPP", 3, {
    status: "RETIRED",
    baseVersion: 2,
    publishedAt: at("09:00:00", "2026-10-02"),
    activeFrom: at("09:00:00", "2026-10-02"),
    activeTo: at("10:30:00"),
    steps: PAY3_STEPS,
    edges: PAY3_EDGES,
    note: "Thêm nhánh Trừ Túi Thần Tài sau Xác nhận. Tự ngừng lúc 10:30 khi v4 được publish.",
  }),
  fv("PAY_INAPP", 4, {
    status: "PUBLISHED",
    baseVersion: 3,
    publishedAt: at("10:30:00"),
    activeFrom: at("10:30:00"),
    steps: PAY4_STEPS,
    edges: PAY4_EDGES,
    note: "Thêm Chấm gian lận (team Chống gian lận) giữa Xác nhận và Trừ tiền. Chỗ chọn Ví MoMo hay Túi Thần Tài dời sang Chấm gian lận. Có thêm bước nên publish sau khi deploy: team Chống gian lận deploy xong lúc 10:28, team Nền tảng thanh toán publish lúc 10:30.",
  }),
  fv("PAY_INAPP", 5, {
    status: "DRAFT",
    baseVersion: 4,
    steps: [
      ...PAY4_STEPS.map((s) => (s.stepCode === "AFTER_PAY" ? { ...s, slaMs: 8000 } : s)),
      { stepCode: "E_INVOICE", title: "Gửi hóa đơn điện tử", componentCode: "billpay", slaMs: 5000, seq: 85 },
    ],
    edges: [
      ...PAY4_EDGES.filter((e) => !(e.fromStep === "RESULT_OK" && e.toStep === "AFTER_PAY")),
      ...edges([["RESULT_OK", "E_INVOICE"], ["E_INVOICE", "AFTER_PAY"]]),
    ],
    note: "Team Thanh toán hóa đơn thêm bước Gửi hóa đơn điện tử sau khi thanh toán thành công. Có thêm bước nên chỉ publish sau khi Billpay deploy xong. Sau giao dịch nới SLA lên 8s vì phải chờ hóa đơn.",
  }),
  fv("PAY_QR", 1, {
    status: "RETIRED",
    publishedAt: at("09:00:00", "2026-09-15"),
    activeFrom: at("09:00:00", "2026-09-15"),
    activeTo: at("10:40:00"),
    steps: QR1_STEPS,
    edges: QR1_EDGES,
    note: "Rẽ nhánh ở Trừ nguồn tiền: trừ được thì ghi sổ và báo merchant, không thì báo thất bại.",
  }),
  fv("PAY_QR", 2, {
    status: "PUBLISHED",
    baseVersion: 1,
    publishedAt: at("10:40:00"),
    activeFrom: at("10:40:00"),
    steps: [...QR1_STEPS, { stepCode: "FRAUD_SCORE", title: "Chấm gian lận", componentCode: "risk", slaMs: 800, seq: 35 }],
    edges: [
      ...QR1_EDGES.filter((e) => !(e.fromStep === "CONFIRM" && e.toStep === "SOF_DEBIT")),
      ...edges([["CONFIRM", "FRAUD_SCORE"], ["FRAUD_SCORE", "SOF_DEBIT"]]),
    ],
    note: "Thêm Chấm gian lận giữa Xác nhận và Trừ nguồn tiền, giống PAY_INAPP v4. Có thêm bước nên publish sau khi deploy: team Chống gian lận deploy xong cho QR lúc 10:38, team Nền tảng thanh toán publish lúc 10:40.",
  }),
  fv("PROMO_CASHBACK", 5, {
    status: "PUBLISHED",
    publishedAt: at("09:00:00", "2026-07-01"),
    activeFrom: at("09:00:00", "2026-07-01"),
    steps: steps([
      ["KINDLE_MATCH", "Khớp campaign", "kindle", 1000, 10],
      ["GIFT_SEND", "Gửi cashback", "gift", 5000, 20],
      ["SOF_CREDIT", "SOF gửi Core", "sof", 30000, 30],
      ["CORE_CREDIT", "Core ghi vào túi", "core", 60000, 40],
      ["TTT_CREDIT", "Cộng tiền vào túi", "ttt", 5000, 50],
    ]),
    edges: edges([["KINDLE_MATCH", "GIFT_SEND"], ["GIFT_SEND", "SOF_CREDIT"], ["SOF_CREDIT", "CORE_CREDIT"], ["CORE_CREDIT", "TTT_CREDIT"]]),
    note: "Luồng con, được gọi từ bước Sau giao dịch của các luồng thanh toán.",
  }),
  fv("CASHIN", 2, {
    status: "PUBLISHED",
    publishedAt: at("09:00:00", "2026-09-01"),
    activeFrom: at("09:00:00", "2026-09-01"),
    steps: steps([
      ["CASHIN_INIT", "Khởi tạo lệnh", "bank-transfer", 2000, 10],
      ["NAPAS_INIT", "Gửi NAPAS", "napas", 3000, 20],
      ["BANK_OTP", "OTP ngân hàng", "napas", 120000, 30],
      ["LEDGER", "Ghi sổ", "core", 1000, 40],
      ["RESULT_FAIL", "Báo thất bại", "bank-transfer", 2000, 41],
      ["AFTER", "Thông báo", "after-payment", 5000, 50],
    ]),
    edges: edges([["CASHIN_INIT", "NAPAS_INIT"], ["NAPAS_INIT", "BANK_OTP"], ["BANK_OTP", "LEDGER"], ["BANK_OTP", "RESULT_FAIL"], ["LEDGER", "AFTER"], ["RESULT_FAIL", "AFTER"]]),
    note: "Rẽ nhánh duy nhất ở OTP ngân hàng.",
  }),
  fv("CASHIN", 3, {
    status: "DRAFT",
    baseVersion: 2,
    steps: steps([
      ["CASHIN_INIT", "Khởi tạo lệnh", "bank-transfer", 4000, 10],
      ["BANK_OTP", "OTP ngân hàng", "napas", 120000, 30],
      ["LEDGER", "Ghi sổ", "core", 1000, 40],
      ["RESULT_FAIL", "Báo thất bại", "bank-transfer", 2000, 41],
      ["AFTER", "Thông báo", "after-payment", 5000, 50],
    ]),
    edges: edges([["CASHIN_INIT", "BANK_OTP"], ["BANK_OTP", "LEDGER"], ["BANK_OTP", "RESULT_FAIL"], ["LEDGER", "AFTER"], ["RESULT_FAIL", "AFTER"]]),
    note: "Bản nháp: bỏ bước Gửi NAPAS, Khởi tạo lệnh gọi NAPAS luôn nên SLA nới từ 2s lên 4s. Có bỏ bước nên publish trước khi deploy.",
  }),
  fv("TOPUP", 1, {
    status: "PUBLISHED",
    publishedAt: at("09:00:00", "2026-10-15"),
    activeFrom: at("09:00:00", "2026-10-15"),
    steps: steps([
      ["CONFIRM", "Xác nhận, PIN", "PaymentConfirm", 60000, 10],
      ["PAY_ORDER", "Xử lý thanh toán", "payment-core", 20000, 20],
      ["TOPUP_EXEC", "Nạp tiền", "topup", 15000, 30],
      ["TELCO_CHARGE", "Gọi nhà mạng", "telco-gw", 10000, 40],
    ]),
    // Xác nhận xong thì Lõi thanh toán chạy (tuần tự). Từ đó là chuỗi request/response:
    // Lõi thanh toán gọi Nạp tiền, Nạp tiền gọi Cổng nhà mạng; mỗi bên chờ response của bên kia rồi mới xong
    edges: [...edges([["CONFIRM", "PAY_ORDER"]]), ...calls([["PAY_ORDER", "TOPUP_EXEC"], ["TOPUP_EXEC", "TELCO_CHARGE"]])],
    note: "Luồng request/response: Xử lý thanh toán gọi đồng bộ Nạp tiền, Nạp tiền gọi đồng bộ Gọi nhà mạng. SLA của mỗi bước gồm cả thời gian chờ bước nó gọi.",
  }),
  fv("CASHOUT", 1, {
    status: "DRAFT",
    steps: steps([
      ["CASHOUT_INIT", "Nhập số tiền", "CashoutScreen", 60000, 10],
      ["BANK_PAYOUT", "Chuyển về ngân hàng", "bank-cashout", 30000, 20],
      ["LEDGER", "Ghi sổ", "core", 1000, 30],
      ["AFTER", "Thông báo", "after-payment", 5000, 40],
    ]),
    edges: edges([["CASHOUT_INIT", "BANK_PAYOUT"], ["BANK_PAYOUT", "LEDGER"], ["LEDGER", "AFTER"]]),
    note: "Bản nháp do team Ngân hàng tạo.",
  }),
];

/* ---------------- Runtime: journey + journey_step_event ---------------- */

interface MockJourney extends Journey {
  events: Omit<StepEvent, "journeyId" | "journeyDt" | "flowCode">[];
}

const J1 = "0b7e2c4a-5d1f-4c8e-9a31-6f2d8e1b9f21";
const J2 = "7c41e9d0-3a6b-4e2f-9c15-8d0b2e7fa1b2";
const J2C = "2e8c47aa-91f3-4b6e-8d20-5a7c0e3b40d1";
const J3 = "5c1a90d2-7e4b-4f1a-b6c3-2d9e8f10e044";
const J4 = "9f20c6b1-4d8a-4c37-a1e5-3b7d6e2c8a90";
const J5 = "3d6e81f4-0c2b-4a9e-b7d1-6e4f2a9c1b75";
const J6 = "6a93d2e7-58c1-4f0b-9e46-c1b27f8d3a52";
const J7 = "8e5b2f10-6c3d-4a7e-91b8-0d4c7a2e6f33";
const J8 = "4b7d0e92-1f5a-4c68-a3d9-7e2b6c0f1a84";
const J9 = "c5f1a7e3-2b90-4d6c-8e14-9a3b7d0c5e28";
const J10 = "e1d47b20-8a35-4f6c-b912-3c0e5a7d9f16";
const J11 = "a7c3e915-2d48-4b0f-8e61-5f9b2c7d0a33";
const J12 = "d2f86b41-7e09-4c35-a1d8-6b4e0f9c2e57";
const J13 = "f4a19c62-3b7e-4d50-9c2a-8e1d5b7f0c94";

const ev = (
  stepCode: string,
  ok: boolean,
  a: string,
  b: string,
  o: Partial<StepEvent> = {},
): MockJourney["events"][number] => ({ stepCode, status: ok ? "SUCCESS" : "FAILED", startedAt: at(a), endedAt: at(b), ...o });

const MOCK_JOURNEYS: MockJourney[] = [
  {
    // Kẹt sau điểm rẽ nhánh: Gạch nợ xong, chưa bước kế nào có event. Event không có next_step nên chưa biết đi
    // Thành công, Xử lý pending hay Hoàn tiền: chờ cả 3 nhánh, hạn theo SLA lớn nhất (Xử lý pending 10 phút), đã quá
    journeyId: J9, journeyDt: DAY, agentId: "10829475", startedAt: at("10:26:05.000"), flowCode: "PAY_INAPP",
    events: [
      ev("BILL_INFO", true, "10:26:05.000", "10:26:05.420", { traceId: "w001a2b3c4d5", extra: { bill: "Điện 11/2026", amount: "640.000đ" } }),
      ev("CHECKOUT", true, "10:26:09.300", "10:26:09.900", { traceId: "w112b3c4d5e6", extra: { purchaseId: "PO-7C21D9…" } }),
      ev("CONFIRM", true, "10:26:10.000", "10:26:16.400", { traceId: "w223c4d5e6f7", extra: { sof: "Ví MoMo" } }),
      ev("SOF_DEBIT", true, "10:26:16.500", "10:26:16.620", { traceId: "w445e6f70819", extra: { amount: "640.000đ", source: "Ví MoMo" } }),
      ev("LEDGER", true, "10:26:16.650", "10:26:16.720", { tid: "91530296610", traceId: "w556f708192a" }),
      ev("BILLER_SETTLE", true, "10:26:16.800", "10:26:17.700", { tid: "91530296611", traceId: "w667081920ab", extra: { bill: "Điện", amount: "640.000đ" } }),
    ],
  },
  {
    journeyId: J1, journeyDt: DAY, agentId: "10293847", startedAt: at("10:41:52.100"), flowCode: "PAY_INAPP",
    events: [
      ev("BILL_INFO", true, "10:41:52.100", "10:41:52.440", { traceId: "5e0f19c2a811", extra: { customer: "PE0100•••", bill: "Điện 11/2026", amount: "1.250.000đ" } }),
      ev("CHECKOUT", true, "10:41:58.210", "10:42:00.120", { traceId: "a1b2c3d4e5f6", error: { code: "-408", message: "Gift không phản hồi sau 1,5 giây, đơn tính theo giá gốc", component: "gift" }, extra: { purchaseId: "PO-523E46…", voucher: "AUTO_PICK, không áp được" } }),
      ev("CONFIRM", true, "10:42:00.500", "10:42:09.800", { traceId: "c7d0e1f2a3b4", extra: { sof: "Ví MoMo" } }),
      ev("FRAUD_SCORE", true, "10:42:09.820", "10:42:09.900", { traceId: "c8e1f2a3b4c5", extra: { score: "12/100, cho qua", sof: "Ví MoMo" } }),
      ev("SOF_DEBIT", true, "10:42:09.950", "10:42:10.070", { traceId: "d1e20b7c0c9a", extra: { amount: "1.250.000đ", source: "Ví MoMo" } }),
      ev("LEDGER", true, "10:42:10.100", "10:42:10.160", { tid: "91530277416", traceId: "e3f4a9d277b0" }),
    ],
  },
  {
    journeyId: J2, journeyDt: DAY, agentId: "10293847", startedAt: at("10:20:05.000"), flowCode: "PAY_INAPP",
    events: [
      ev("BILL_INFO", true, "10:20:05.000", "10:20:05.520", { traceId: "11aa20c3d4e5", extra: { bills: "Điện, Nước, Internet", amount: "1.870.000đ" } }),
      ev("CHECKOUT", true, "10:20:11.100", "10:20:11.900", { traceId: "22bb31d4e5f6", extra: { purchaseId: "PO-7781C2…" } }),
      ev("CONFIRM", true, "10:20:12.000", "10:20:19.400", { traceId: "33cc42e5f607", extra: { sof: "Túi Thần Tài" } }),
      ev("TTT_DEBIT", true, "10:20:19.500", "10:20:20.300", { tid: "148210490017", traceId: "44dd53f60718", extra: { amount: "1.870.000đ" } }),
      ev("LEDGER", true, "10:20:20.350", "10:20:20.420", { tid: "91530288100", traceId: "55ee64071829" }),
      ev("BILLER_SETTLE", true, "10:20:20.500", "10:20:21.300", { tid: "91530288101", traceId: "9b8a77c01f02", extra: { bill: "Điện", amount: "1.250.000đ" } }),
      ev("BILLER_SETTLE", true, "10:20:21.300", "10:20:22.000", { tid: "91530288102", traceId: "9b8a77c01f02", extra: { bill: "Internet", amount: "200.000đ" } }),
      ev("BILLER_SETTLE", false, "10:20:22.000", "10:20:23.100", { tid: "91530288103", traceId: "9b8a77c01f02", error: { code: "4105", message: "Nhà cung cấp nước từ chối: hóa đơn đã thanh toán ở kênh khác", component: "biller-water" }, extra: { bill: "Nước", amount: "420.000đ" } }),
      ev("REFUND", true, "10:20:23.200", "10:20:24.000", { tid: "91530288199", traceId: "66ff7518293a", extra: { amount: "420.000đ", to: "Túi Thần Tài", parent_tid: "91530288103" } }),
      ev("RESULT_OK", true, "10:20:24.100", "10:20:24.300", { traceId: "77007629304b", extra: { result: "Thành công 2/3 hóa đơn" } }),
      ev("AFTER_PAY", true, "10:20:24.400", "10:20:25.000", { traceId: "8811873a415c", extra: { notify: "đã gửi", cashback: "đã kích hoạt" } }),
    ],
  },
  {
    journeyId: J2C, journeyDt: DAY, agentId: "10293847", startedAt: at("10:20:40.010"), flowCode: "PROMO_CASHBACK", parentJourneyId: J2, parentStepCode: "AFTER_PAY",
    events: [
      ev("KINDLE_MATCH", true, "10:20:40.010", "10:20:40.330", { traceId: "a0b1c2d3e4f5", extra: { campaign: "260827_cosmos_…", amount: "640đ" } }),
      ev("GIFT_SEND", true, "10:20:40.400", "10:20:42.800", { traceId: "b1c2d3e4f5a6", extra: { wait: "2,1s do giới hạn tốc độ vào Core" } }),
      ev("SOF_CREDIT", false, "10:20:42.900", "10:21:12.900", { traceId: "c2d3e4f5a6b7", error: { code: "-9000", message: "Core không trả lời kịp", component: "core" }, extra: { target: "tvam_root3, túi mới" } }),
      ev("CORE_CREDIT", true, "10:21:23.000", "10:21:23.900", { tid: "148210494336", traceId: "d3e4f5a6b7c8", extra: { parent_tid: "91530288100" } }),
      ev("TTT_CREDIT", true, "10:21:24.000", "10:21:24.300", { traceId: "e4f5a6b7c8d9", extra: { amount: "640đ" } }),
    ],
  },
  {
    journeyId: J3, journeyDt: DAY, agentId: "10293847", startedAt: at("09:15:03.000"), flowCode: "CASHIN",
    events: [
      ev("CASHIN_INIT", true, "09:15:03.000", "09:15:03.180", { traceId: "f001a2b3c4d5", extra: { amount: "2.000.000đ", card: "ATM •••• 4521" } }),
      ev("NAPAS_INIT", true, "09:15:03.200", "09:15:03.610", { traceId: "f112b3c4d5e6", extra: { napasRef: "0915•••42" } }),
      ev("BANK_OTP", false, "09:15:03.700", "09:15:51.700", { traceId: "f223c4d5e6f7", error: { code: "51", message: "Ngân hàng từ chối: vượt hạn mức giao dịch trong ngày", component: "bank-issuer" } }),
      ev("RESULT_FAIL", true, "09:15:51.800", "09:15:52.000", { traceId: "f334d5e6f708", extra: { message: "Nạp tiền không thành công" } }),
      ev("AFTER", true, "09:15:52.100", "09:15:52.190", { traceId: "f445e6f70819" }),
    ],
  },
  {
    journeyId: J4, journeyDt: DAY, agentId: "10384756", startedAt: at("10:31:12.000"), flowCode: "PAY_QR",
    events: [
      ev("QR_SCAN", true, "10:31:12.000", "10:31:14.400", { traceId: "q001a2b3c4d5", extra: { merchant: "Highlands Q1", amount: "59.000đ" } }),
      ev("CHECKOUT", true, "10:31:14.500", "10:31:15.100", { traceId: "q112b3c4d5e6", extra: { purchaseId: "PO-91A0F3…" } }),
      ev("CONFIRM", true, "10:31:15.200", "10:31:21.600", { traceId: "q223c4d5e6f7", extra: { sof: "Ngân hàng liên kết VCB" } }),
      ev("SOF_DEBIT", false, "10:31:21.700", "10:31:22.300", { traceId: "q334d5e6f708", error: { code: "-86002", message: "Nguồn ngân hàng liên kết đang bảo trì", component: "linked-bank" } }),
      ev("RESULT_FAIL", true, "10:31:22.400", "10:31:22.600", { traceId: "q445e6f70819", extra: { message: "Thanh toán không thành công, tiền chưa bị trừ" } }),
      ev("AFTER_PAY", true, "10:31:22.700", "10:31:22.900", { traceId: "q556f708192a" }),
    ],
  },
  {
    journeyId: J5, journeyDt: DAY, agentId: "10471236", startedAt: at("10:43:20.000"), flowCode: "PAY_INAPP",
    events: [
      ev("BILL_INFO", true, "10:43:20.000", "10:43:20.300", { traceId: "r001a2b3c4d5", extra: { phone: "10471236", amount: "100.000đ" } }),
      ev("CHECKOUT", true, "10:43:27.000", "10:43:27.600", { traceId: "r112b3c4d5e6", extra: { purchaseId: "PO-C40B77…" } }),
      ev("CONFIRM", true, "10:43:27.700", "10:43:59.600", { traceId: "r223c4d5e6f7", extra: { sof: "Ví MoMo" } }),
    ],
  },
  {
    // Ca thuận lợi: thanh toán hóa đơn internet, đi hết luồng, không lỗi
    journeyId: J7, journeyDt: DAY, agentId: "10638291", startedAt: at("10:35:08.000"), flowCode: "PAY_INAPP",
    events: [
      ev("BILL_INFO", true, "10:35:08.000", "10:35:08.380", { traceId: "t001a2b3c4d5", extra: { bill: "Internet 11/2026", amount: "220.000đ" } }),
      ev("CHECKOUT", true, "10:35:12.100", "10:35:12.700", { traceId: "t112b3c4d5e6", extra: { purchaseId: "PO-3F8A12…" } }),
      ev("CONFIRM", true, "10:35:12.800", "10:35:18.900", { traceId: "t223c4d5e6f7", extra: { sof: "Ví MoMo" } }),
      ev("FRAUD_SCORE", true, "10:35:18.950", "10:35:19.020", { traceId: "t334d5e6f708", extra: { score: "8/100, cho qua" } }),
      ev("SOF_DEBIT", true, "10:35:19.060", "10:35:19.170", { traceId: "t445e6f70819", extra: { amount: "220.000đ", source: "Ví MoMo" } }),
      ev("LEDGER", true, "10:35:19.200", "10:35:19.260", { tid: "91530301122", traceId: "t556f708192a" }),
      ev("BILLER_SETTLE", true, "10:35:19.300", "10:35:20.100", { tid: "91530301123", traceId: "t667081920ab", extra: { bill: "Internet", amount: "220.000đ" } }),
      ev("RESULT_OK", true, "10:35:20.200", "10:35:20.350", { traceId: "t778192a3b4c", extra: { result: "Thành công" } }),
      ev("AFTER_PAY", true, "10:35:20.400", "10:35:20.900", { traceId: "t8892a3b4c5d", extra: { notify: "đã gửi" } }),
    ],
  },
  {
    // Nhiều lần chạy hỏng ở cùng một bước: 4 hóa đơn, 3 lần gạch nợ lỗi với 2 loại lỗi khác nhau
    journeyId: J8, journeyDt: DAY, agentId: "10715364", startedAt: at("10:38:02.000"), flowCode: "PAY_INAPP",
    events: [
      ev("BILL_INFO", true, "10:38:02.000", "10:38:02.610", { traceId: "u001a2b3c4d5", extra: { bills: "Điện T10, Điện T11, Nước T10, Nước T11", amount: "2.180.000đ" } }),
      ev("CHECKOUT", true, "10:38:07.100", "10:38:07.800", { traceId: "u112b3c4d5e6", extra: { purchaseId: "PO-A91F07…" } }),
      ev("CONFIRM", true, "10:38:07.900", "10:38:14.300", { traceId: "u223c4d5e6f7", extra: { sof: "Ví MoMo" } }),
      ev("FRAUD_SCORE", true, "10:38:14.350", "10:38:14.420", { traceId: "u334d5e6f708", extra: { score: "15/100, cho qua" } }),
      ev("SOF_DEBIT", true, "10:38:14.460", "10:38:14.590", { traceId: "u445e6f70819", extra: { amount: "2.180.000đ", source: "Ví MoMo" } }),
      ev("LEDGER", true, "10:38:14.620", "10:38:14.690", { tid: "91530312200", traceId: "u556f708192a" }),
      // Dòng chung của cả bước (không TID): mở phiên với nhà cung cấp trước khi gạch nợ từng hóa đơn. Không tính vào x/y
      ev("BILLER_SETTLE", true, "10:38:14.650", "10:38:14.690", { traceId: "u667081920ab", extra: { batch: "4 hóa đơn" } }),
      ev("BILLER_SETTLE", true, "10:38:14.700", "10:38:15.500", { tid: "91530312201", traceId: "u667081920ab", extra: { bill: "Điện T11", amount: "980.000đ" } }),
      ev("BILLER_SETTLE", false, "10:38:15.500", "10:38:16.400", { tid: "91530312202", traceId: "u667081920ab", error: { code: "4105", message: "Nhà cung cấp nước từ chối: hóa đơn đã thanh toán ở kênh khác", component: "biller-water" }, extra: { bill: "Nước T10", amount: "310.000đ" } }),
      ev("BILLER_SETTLE", false, "10:38:16.400", "10:38:17.200", { tid: "91530312203", traceId: "u667081920ab", error: { code: "4105", message: "Nhà cung cấp nước từ chối: hóa đơn đã thanh toán ở kênh khác", component: "biller-water" }, extra: { bill: "Nước T11", amount: "290.000đ" } }),
      ev("BILLER_SETTLE", false, "10:38:17.200", "10:38:47.200", { tid: "91530312204", traceId: "u667081920ab", error: { code: "-63", message: "EVN HCM không phản hồi sau 30 giây, connector hủy lệnh gạch nợ", component: "biller-evn" }, extra: { bill: "Điện T10", amount: "600.000đ" } }),
      ev("REFUND", true, "10:38:47.300", "10:38:48.000", { tid: "91530312290", traceId: "u77819203a4b", extra: { amount: "310.000đ", to: "Ví MoMo", parent_tid: "91530312202" } }),
      ev("REFUND", true, "10:38:48.000", "10:38:48.600", { tid: "91530312291", traceId: "u77819203a4b", extra: { amount: "290.000đ", to: "Ví MoMo", parent_tid: "91530312203" } }),
      ev("REFUND", true, "10:38:48.600", "10:38:49.300", { tid: "91530312292", traceId: "u77819203a4b", extra: { amount: "600.000đ", to: "Ví MoMo", parent_tid: "91530312204" } }),
      ev("RESULT_OK", true, "10:38:49.400", "10:38:49.600", { traceId: "u8892a3b4c5d", extra: { result: "Thành công 1/4 hóa đơn" } }),
      // Ca mẫu extra lồng nhau (kết quả từng hóa đơn) và ended_at rỗng (gửi thông báo kiểu bắn rồi quên, không báo giờ xong).
      // Thêm lỗi phụ ở Khuyến mãi: hành trình có 2 bước Xong một phần, dải trạng thái ghi "Lỗi một phần tại 2 bước"
      ev("AFTER_PAY", true, "10:38:49.700", "", {
        traceId: "u99a3b4c5d6e",
        endedAt: undefined,
        error: { code: "1006", message: "Khuyến mãi từ chối: khách đã nhận quà sau thanh toán trong tháng", component: "kindle" },
        extra: {
          notify: "đã gửi",
          bills: [
            { bill: "Điện T11", result: "OK" },
            { bill: "Nước T10", result: "REFUNDED" },
            { bill: "Nước T11", result: "REFUNDED" },
            { bill: "Điện T10", result: "REFUNDED" },
          ],
          refund: { count: 3, total: 1200000 },
        },
      }),
    ],
  },
  {
    // Kẹt trong service: SDK gửi 2 event mỗi lần chạy bước (RUNNING lúc nhận việc, kết quả lúc xong).
    // Gạch nợ đã gửi RUNNING lúc 10:42:40 nhưng chưa có event kết thúc, quá SLA 30 giây tính từ lúc nhận việc.
    // Khác J1 (Gạch nợ chưa có event nào): ở đây Billpay đã nhận việc, kẹt nằm trong service Billpay
    journeyId: J10, journeyDt: DAY, agentId: "10950172", startedAt: at("10:42:28.000"), flowCode: "PAY_INAPP",
    events: [
      ev("BILL_INFO", true, "10:42:28.000", "10:42:28.360", { traceId: "v001a2b3c4d5", extra: { bill: "Điện 11/2026", amount: "480.000đ" } }),
      ev("CHECKOUT", true, "10:42:33.100", "10:42:33.700", { traceId: "v112b3c4d5e6", extra: { purchaseId: "PO-E4B9C0…" } }),
      ev("CONFIRM", true, "10:42:33.800", "10:42:40.200", { traceId: "v223c4d5e6f7", extra: { sof: "Ví MoMo" } }),
      ev("FRAUD_SCORE", true, "10:42:40.250", "10:42:40.320", { traceId: "v334d5e6f708", extra: { score: "9/100, cho qua" } }),
      ev("SOF_DEBIT", true, "10:42:40.360", "10:42:40.480", { traceId: "v445e6f70819", extra: { amount: "480.000đ", source: "Ví MoMo" } }),
      ev("LEDGER", true, "10:42:40.520", "10:42:40.590", { tid: "91530320416", traceId: "v556f708192a" }),
      // Event bắt đầu: chỉ có started_at. Event kết thúc (kèm ended_at, calls) sẽ ghi đè cùng khóa step_code + tid
      { stepCode: "BILLER_SETTLE", status: "RUNNING", startedAt: at("10:42:40.700"), tid: "91530320417", traceId: "v667081920ab", extra: { bill: "Điện", amount: "480.000đ" } },
    ],
  },
  {
    // Đã nhận việc, còn trong SLA: Gạch nợ gửi RUNNING lúc 10:43:50, tới giờ xem mới 10 giây trên hạn 30 giây
    journeyId: J11, journeyDt: DAY, agentId: "10967431", startedAt: at("10:43:36.000"), flowCode: "PAY_INAPP",
    events: [
      ev("BILL_INFO", true, "10:43:36.000", "10:43:36.310", { traceId: "x001a2b3c4d5", extra: { bill: "Nước 11/2026", amount: "300.000đ" } }),
      ev("CHECKOUT", true, "10:43:40.100", "10:43:40.650", { traceId: "x112b3c4d5e6", extra: { purchaseId: "PO-B17D2A…" } }),
      ev("CONFIRM", true, "10:43:40.700", "10:43:49.400", { traceId: "x223c4d5e6f7", extra: { sof: "Ví MoMo" } }),
      ev("FRAUD_SCORE", true, "10:43:49.450", "10:43:49.520", { traceId: "x334d5e6f708", extra: { score: "5/100, cho qua" } }),
      ev("SOF_DEBIT", true, "10:43:49.560", "10:43:49.680", { traceId: "x445e6f70819", extra: { amount: "300.000đ", source: "Ví MoMo" } }),
      ev("LEDGER", true, "10:43:49.720", "10:43:49.790", { tid: "91530321870", traceId: "x556f708192a" }),
      { stepCode: "BILLER_SETTLE", status: "RUNNING", startedAt: at("10:43:50.000"), tid: "91530321871", traceId: "x667081920ab", extra: { bill: "Nước", amount: "300.000đ" } },
    ],
  },
  {
    // Chuỗi request/response đang chạy: Xử lý thanh toán chờ Nạp tiền, Nạp tiền chờ Gọi nhà mạng.
    // Cả 3 bước đã gửi RUNNING, chưa bước nào xong; Gọi nhà mạng đang chờ Viettel, còn trong SLA 10 giây
    journeyId: J12, journeyDt: DAY, agentId: "10983305", startedAt: at("10:43:49.000"), flowCode: "TOPUP",
    events: [
      ev("CONFIRM", true, "10:43:49.000", "10:43:55.000", { traceId: "y001a2b3c4d5", extra: { phone: "098•••5521", amount: "100.000đ", telco: "Viettel" } }),
      { stepCode: "PAY_ORDER", status: "RUNNING", startedAt: at("10:43:55.100"), tid: "91530322310", traceId: "y112b3c4d5e6", extra: { amount: "100.000đ", sof: "Ví MoMo" } },
      { stepCode: "TOPUP_EXEC", status: "RUNNING", startedAt: at("10:43:55.300"), traceId: "y223c4d5e6f7", extra: { phone: "098•••5521", telco: "Viettel" } },
      { stepCode: "TELCO_CHARGE", status: "RUNNING", startedAt: at("10:43:55.500"), traceId: "y334d5e6f708", extra: { telco: "Viettel", amount: "100.000đ" } },
    ],
  },
  {
    // Chuỗi request/response bị lỗi ở bước cuối: Gọi nhà mạng lỗi -63 vì Viettel không phản hồi.
    // Nạp tiền và Xử lý thanh toán cũng FAILED (lỗi lan ngược), nhưng calls của hai bước này ghi lời gọi sang bước
    // nó gọi bị lỗi, nên chỉ cảnh báo. Gốc lỗi là Gọi nhà mạng: calls của nó không có lời gọi lỗi sang bước nào.
    // Xử lý thanh toán bọc lỗi thành mã riêng 2010: không cần cùng mã, chỉ dựa vào calls
    journeyId: J13, journeyDt: DAY, agentId: "10991184", startedAt: at("10:40:02.000"), flowCode: "TOPUP",
    events: [
      ev("CONFIRM", true, "10:40:02.000", "10:40:08.000", { traceId: "z001a2b3c4d5", extra: { phone: "097•••1830", amount: "50.000đ", telco: "Viettel" } }),
      ev("PAY_ORDER", false, "10:40:08.100", "10:40:18.800", { tid: "91530319001", traceId: "z112b3c4d5e6", error: { code: "2010", message: "Nạp tiền thất bại, đã mở lại tiền tạm giữ" }, extra: { amount: "50.000đ", sof: "Ví MoMo" } }),
      ev("TOPUP_EXEC", false, "10:40:08.300", "10:40:18.600", { traceId: "z223c4d5e6f7", error: { code: "-63", message: "Nhà mạng Viettel không phản hồi sau 10 giây" }, extra: { phone: "097•••1830", telco: "Viettel" } }),
      ev("TELCO_CHARGE", false, "10:40:08.500", "10:40:18.520", { traceId: "z334d5e6f708", error: { code: "-63", message: "Nhà mạng Viettel không phản hồi sau 10 giây", component: "carrier-viettel" }, extra: { telco: "Viettel", amount: "50.000đ" } }),
    ],
  },
  {
    // Pending rồi thành công: Gạch nợ chưa có phản hồi từ EVN nên chuyển Xử lý pending, thử lại vài lần rồi EVN xác nhận
    journeyId: J6, journeyDt: DAY, agentId: "10562938", startedAt: at("10:33:00.000"), flowCode: "PAY_INAPP",
    events: [
      ev("BILL_INFO", true, "10:33:00.000", "10:33:00.420", { traceId: "p001a2b3c4d5", extra: { bill: "Điện 11/2026", amount: "350.000đ" } }),
      ev("CHECKOUT", true, "10:33:04.100", "10:33:04.700", { traceId: "p112b3c4d5e6", extra: { purchaseId: "PO-6C2D41…" } }),
      ev("CONFIRM", true, "10:33:04.800", "10:33:11.300", { traceId: "p223c4d5e6f7", extra: { sof: "Ví MoMo" } }),
      ev("FRAUD_SCORE", true, "10:33:11.350", "10:33:11.420", { traceId: "p334d5e6f708", extra: { score: "6/100, cho qua" } }),
      ev("SOF_DEBIT", true, "10:33:11.460", "10:33:11.580", { traceId: "p445e6f70819", extra: { amount: "350.000đ", source: "Ví MoMo" } }),
      ev("LEDGER", true, "10:33:11.620", "10:33:11.680", { tid: "91530309874", traceId: "p556f708192a" }),
      ev("BILLER_SETTLE", true, "10:33:11.700", "10:33:26.700", { tid: "91530309875", traceId: "p667081920ab", extra: { bill: "Điện", result: "EVN chưa phản hồi, chuyển pending" } }),
      ev("PENDING", true, "10:33:26.800", "10:38:15.300", { traceId: "p778192a3b4c", extra: { retries: "3/6", result: "EVN xác nhận đã gạch nợ" } }),
      ev("RESULT_OK", true, "10:38:15.400", "10:38:15.600", { traceId: "p8892a3b4c5d", extra: { result: "Thành công" } }),
      ev("AFTER_PAY", true, "10:38:15.700", "10:38:16.200", { traceId: "p99a3b4c5d6e", extra: { notify: "đã gửi" } }),
    ],
  },
];

export const JOURNEYS: Journey[] = MOCK_JOURNEYS.map(({ events: _e, ...j }) => j);

/* ---------------- Lời gọi phụ: cột calls của journey_step_event ---------------- */
// Viết gọn theo trace_id cho dễ đọc; lúc dựng EVENTS mới gắn vào đúng event (bước nhiều lần chạy: theo TID).
// Trong DB thật, mỗi event tự mang mảng calls của nó.

type MockCall = StepCall & { tid?: string };
const c = (target: string, purpose: string, ok: boolean, msVal: number, error?: [code: string, message: string], tid?: string): MockCall => ({
  target,
  purpose,
  ok,
  ms: msVal,
  error: error ? { code: error[0], message: error[1] } : undefined,
  tid,
});
// Mã lỗi dùng chung, để cùng một service lỗi cùng kiểu thì cùng mã ở mọi journey
const E = {
  giftTimeout: ["-408", "Gift không phản hồi sau 1,5 giây, đơn tính theo giá gốc"] as [string, string],
  waterPaid: ["4105", "Nhà cung cấp nước từ chối: hóa đơn đã thanh toán ở kênh khác"] as [string, string],
  evnTimeout: ["-63", "EVN HCM không phản hồi sau 30 giây, connector hủy lệnh gạch nợ"] as [string, string],
  evnSlow: ["-63", "EVN HCM chưa phản hồi sau 15 giây, chuyển sang xử lý pending"] as [string, string],
  evnBusy: ["-3", "EVN HCM đang bận, connector gọi lại"] as [string, string],
  evnNoResult: ["9000", "EVN HCM chưa trả kết quả gạch nợ, hỏi lại sau"] as [string, string],
  coreTimeout: ["-9000", "Core không trả lời kịp"] as [string, string],
  bankLimit: ["51", "Ngân hàng từ chối: vượt hạn mức giao dịch trong ngày"] as [string, string],
  bankMaint: ["-86002", "Nguồn ngân hàng liên kết đang bảo trì"] as [string, string],
  kindleUsed: ["1006", "Khuyến mãi từ chối: khách đã nhận quà sau thanh toán trong tháng"] as [string, string],
  viettelTimeout: ["-63", "Nhà mạng Viettel không phản hồi sau 10 giây"] as [string, string],
};
/** Một lần thử trước lần cuối của lời gọi có gọi lại (calls[].retries) */
const tryOf = (ok: boolean, msVal: number, error?: [code: string, message: string]): StepCallTry => ({ ok, ms: msVal, error: error ? { code: error[0], message: error[1] } : undefined });
const CALLS_BY_TRACE: Record<string, MockCall[]> = {
  "5e0f19c2a811": [c("biller-evn", "Truy vấn nợ", true, 280)],
  a1b2c3d4e5f6: [c("fee", "Phí dịch vụ", true, 22), c("sof", "Gợi ý nguồn tiền", true, 35), c("gift", "Tự chọn voucher", false, 1500, E.giftTimeout), c("risk", "Chống gian lận", true, 48), c("sof", "Cấp TID đặt trước", true, 30)],
  c7d0e1f2a3b4: [c("auth", "Kiểm PIN", true, 40)],
  // Ca mẫu target chưa khai báo trong catalog (device-trust): UI vẫn hiện code, không đoán team
  t223c4d5e6f7: [c("auth", "Kiểm PIN", true, 38), c("device-trust", "Kiểm tra thiết bị tin cậy", true, 25)],
  c8e1f2a3b4c5: [c("risk-model", "Chấm điểm giao dịch", true, 62)],
  d1e20b7c0c9a: [c("wallet-balance", "Kiểm số dư", true, 18)],
  "9b8a77c01f02": [c("biller-evn", "Gạch nợ hóa đơn điện", true, 760, undefined, "91530288101"), c("biller-inet", "Gạch nợ hóa đơn internet", true, 640, undefined, "91530288102"), c("biller-water", "Gạch nợ hóa đơn nước", false, 1100, E.waterPaid, "91530288103")],
  "66ff7518293a": [c("ttt", "Hoàn tiền về Túi Thần Tài", true, 720, undefined, "91530288199")],
  b1c2d3e4f5a6: [c("rate-limiter", "Giới hạn tốc độ vào Core", true, 2100)],
  c2d3e4f5a6b7: [c("compass", "Xác định túi cũ hay mới", true, 18), c("core", "Chuyển lệnh", false, 30000, E.coreTimeout)],
  f112b3c4d5e6: [c("napas", "Khởi tạo giao dịch", true, 380)],
  f223c4d5e6f7: [c("napas", "Chờ kết quả OTP", true, 47800), c("bank-issuer", "Xác thực giao dịch", false, 210, E.bankLimit)],
  q334d5e6f708: [c("linked-bank", "Trừ tiền tài khoản liên kết", false, 520, E.bankMaint)],
  r223c4d5e6f7: [c("auth", "Kiểm PIN", true, 36)],
  p667081920ab: [c("biller-evn", "Gạch nợ hóa đơn điện", false, 15000, E.evnSlow)],
  p778192a3b4c: [{ ...c("biller-evn", "Hỏi lại kết quả gạch nợ", true, 820), retries: [tryOf(false, 60000, E.evnNoResult), tryOf(false, 60000, E.evnNoResult)] }],
  u667081920ab: [c("billpay", "Mở phiên gạch nợ theo lô", true, 35), { ...c("biller-evn", "Gạch nợ điện T11", true, 600, undefined, "91530312201"), retries: [tryOf(false, 160, E.evnBusy)] }, c("biller-water", "Gạch nợ nước T10", false, 880, E.waterPaid, "91530312202"), c("biller-water", "Gạch nợ nước T11", false, 790, E.waterPaid, "91530312203"), c("biller-evn", "Gạch nợ điện T10", false, 30000, E.evnTimeout, "91530312204")],
  u99a3b4c5d6e: [c("kindle", "Kích hoạt quà sau thanh toán", false, 240, E.kindleUsed)],
  // Chuỗi gọi TOPUP lỗi: mỗi bước ghi lời gọi sang bước nó gọi; bước cuối ghi lời gọi ra nhà mạng
  z112b3c4d5e6: [c("sof", "Tạm giữ tiền", true, 40), c("topup", "Gửi lệnh nạp", false, 10500, E.viettelTimeout), c("sof", "Mở lại tiền tạm giữ", true, 60)],
  z223c4d5e6f7: [c("telco-gw", "Gửi lệnh tới cổng nhà mạng", false, 10250, E.viettelTimeout)],
  z334d5e6f708: [c("carrier-viettel", "Nạp tiền Viettel", false, 10000, E.viettelTimeout)],
  u77819203a4b: [c("core", "Hoàn tiền nước T10 về ví", true, 620, undefined, "91530312290"), c("core", "Hoàn tiền nước T11 về ví", true, 540, undefined, "91530312291"), c("core", "Hoàn tiền điện T10 về ví", true, 650, undefined, "91530312292")],
};


/** Lời gọi phụ của một event: nhóm có TID thì chỉ lấy lời gọi cùng TID với event, không thì cả nhóm. API gắn thêm team (tra catalog) */
function callsOf(e: { traceId?: string; tid?: string }): StepCall[] | undefined {
  const group = e.traceId ? CALLS_BY_TRACE[e.traceId] : undefined;
  if (!group?.length) return undefined;
  const mine = group.some((x) => x.tid) ? group.filter((x) => x.tid === e.tid) : group;
  return mine.map(({ tid: _tid, ...x }) => ({
    ...x,
    // target là component_code trong catalog. Chưa khai báo thì không có team (UI ghi "Chưa khai báo trong catalog")
    teamCode: COMPONENTS.find((k) => k.componentCode === x.target)?.teamCode ?? undefined,
  }));
}

export const EVENTS: StepEvent[] = MOCK_JOURNEYS.flatMap((j) =>
  j.events.map((e) => ({ ...e, journeyId: j.journeyId, journeyDt: j.journeyDt, flowCode: j.flowCode, calls: callsOf(e) })),
);

/* ---------------- Agent: kết luận mẫu ---------------- */

export interface MockAgent {
  verdict: string;
  side: "customer" | "system" | "partner" | "none";
  moneyState: string;
  summary: string;
  similar?: { count: number; windowMin: number; stepTitle: string; component: string };
  evidence: { stepCode: string; ref: string }[];
  actions: { label: string; to?: string; draft: string; primary?: boolean }[];
}

export const AGENT: Record<string, MockAgent> = {
  [J9]: {
    verdict: "Kẹt sau Gạch nợ: EVN đã gạch nợ nhưng chưa có bước kết quả",
    side: "system",
    moneyState: "Đã trừ 640.000đ khỏi Ví MoMo, hóa đơn đã gạch nợ",
    summary: "Gạch nợ xong lúc 10:26:17 (TID 91530296611) nhưng sau đó chưa có event nào: chưa thấy Thành công, Xử lý pending hay Hoàn tiền. Đã quá 10 phút, hạn dài nhất của các nhánh. Hóa đơn đã gạch nợ nên khách không mất tiền, chỉ chưa nhận kết quả.",
    evidence: [{ stepCode: "BILLER_SETTLE", ref: "TID 91530296611, không có event sau 10:26:17" }],
    actions: [
      { label: "Báo Payment Core", to: "#payx-oncall", primary: true, draft: "[Ariadne] PAY_INAPP v3 dừng sau Gạch nợ (BILLER_SETTLE) hơn 10 phút, chưa có bước kết quả. TID 91530296611, journey c5f1a7e3…5e28. Hóa đơn đã gạch nợ, nhờ kiểm tra vì sao chưa trả kết quả cho khách." },
      { label: "Trả lời CSKH", draft: "Hóa đơn điện 640.000đ của anh/chị đã được nhà cung cấp ghi nhận thanh toán. Màn kết quả đang chậm, anh/chị không cần thanh toán lại." },
    ],
  },
  [J7]: {
    verdict: "Giao dịch thành công, không có bước nào lỗi",
    side: "none",
    moneyState: "Đã trừ 220.000đ khỏi Ví MoMo, hóa đơn đã gạch nợ",
    summary: "Đi hết 9 bước, các bước chạy tổng cộng 8,8 giây, bước nào cũng trong SLA. Hóa đơn internet đã gạch nợ lúc 10:35:20 (TID 91530301123), khách đã nhận thông báo.",
    evidence: [],
    actions: [
      { label: "Trả lời CSKH", primary: true, draft: "Hóa đơn internet 220.000đ của anh/chị đã thanh toán thành công lúc 10:35 ngày 25/11, mã giao dịch 91530301123. Nhà cung cấp đã ghi nhận, anh/chị không cần thao tác thêm." },
    ],
  },
  [J1]: {
    verdict: "Kẹt ở Gạch nợ, nhiều khả năng sự cố phía EVN HCM",
    side: "partner",
    moneyState: "Đã trừ 1.250.000đ khỏi Ví MoMo",
    summary: "Tiền đã trừ lúc 10:42:10 (TID 91530277416). Gạch nợ chưa có event, đã quá SLA 30 giây. Không hoàn tay: Payment Core xử lý pending theo quy trình. Khách mất giảm giá là chuyện riêng của Gift ở Checkout.",
    similar: { count: 23, windowMin: 15, stepTitle: "Gạch nợ", component: "biller-evn" },
    evidence: [{ stepCode: "LEDGER", ref: "TID 91530277416" }, { stepCode: "BILLER_SETTLE", ref: "không có event sau 10:42:10" }, { stepCode: "CHECKOUT", ref: "trace a1b2c3d4e5f6" }],
    actions: [
      { label: "Báo Billpay", to: "#billpay-oncall", primary: true, draft: "[Ariadne] PAY_INAPP v4 kẹt ở Gạch nợ (BILLER_SETTLE), quá SLA 30s. TID 91530277416, journey 0b7e2c4a…9f21. 23 ca cùng bước, cùng EVN HCM trong 15 phút: nghi sự cố đối tác." },
      { label: "Trả lời CSKH", draft: "Giao dịch đã trừ tiền và đang được xử lý với nhà cung cấp điện. Kết quả sẽ có trong tối đa 24 giờ, nếu không thành công tiền sẽ tự hoàn về ví. Anh/chị không cần thao tác thêm." },
      { label: "Báo Gift", to: "#gift-oncall", draft: "[Ariadne] Checkout PAY_INAPP: Gift timeout 1,5s (-408), đơn tính giá gốc. Trace a1b2c3d4e5f6, journey 0b7e2c4a…9f21." },
    ],
  },
  [J2]: {
    verdict: "Xong 2/3 hóa đơn, hóa đơn nước đã hoàn tiền",
    side: "partner",
    moneyState: "420.000đ đã hoàn về Túi Thần Tài",
    summary: "Điện và Internet đã gạch nợ. Hóa đơn nước (TID 91530288103) bị nhà cung cấp từ chối vì đã thanh toán ở kênh khác; tiền đã hoàn lúc 10:20:24. Cashback chạy thành hành trình con và đã vào túi. Không cần xử lý thêm.",
    evidence: [{ stepCode: "BILLER_SETTLE", ref: "TID 91530288103 FAILED" }, { stepCode: "REFUND", ref: "TID 91530288199" }],
    actions: [
      { label: "Trả lời CSKH", primary: true, draft: "Hóa đơn nước của anh/chị đã được thanh toán ở kênh khác nên nhà cung cấp từ chối. MoMo đã hoàn 420.000đ về Túi Thần Tài lúc 10:20. Hai hóa đơn còn lại đã thanh toán thành công." },
    ],
  },
  [J2C]: {
    verdict: "Cashback đã vào túi, không trả bù",
    side: "none",
    moneyState: "640đ đã vào Túi Thần Tài",
    summary: "SOF báo -9000 vì Core trả lời chậm, nhưng Core vẫn ghi lệnh sau đó (TID 148210494336). Nếu ca này nằm trong danh sách trả bù, cần gỡ ra để tránh trả hai lần.",
    evidence: [{ stepCode: "SOF_CREDIT", ref: "-9000 · trace c2d3e4f5a6b7" }, { stepCode: "CORE_CREDIT", ref: "TID 148210494336" }],
    actions: [
      { label: "Trả lời CSKH", primary: true, draft: "Cashback 640đ đã được cộng vào Túi Thần Tài của anh/chị lúc 10:21. Anh/chị kiểm tra lại lịch sử Túi Thần Tài giúp em." },
      { label: "Ghi chú SOF", to: "#sof-oncall", draft: "[Ariadne] PROMO_CASHBACK: SOF_CREDIT trả -9000 nhưng CORE_CREDIT có TID 148210494336 sau 41s. Không trả bù journey 2e8c47aa…40d1." },
    ],
  },
  [J3]: {
    verdict: "Lỗi phía tài khoản của khách",
    side: "customer",
    moneyState: "Tiền chưa rời ngân hàng",
    summary: "Ngân hàng phát hành từ chối vì thẻ vượt hạn mức trong ngày (mã 51). Không cần chuyển dev. Hướng dẫn khách thử lại sau 0 giờ hoặc liên hệ ngân hàng nâng hạn mức.",
    evidence: [{ stepCode: "BANK_OTP", ref: "mã 51 · bank-issuer" }],
    actions: [
      { label: "Trả lời CSKH", primary: true, draft: "Ngân hàng của anh/chị đã từ chối giao dịch vì thẻ vượt hạn mức trong ngày. Tiền chưa bị trừ. Anh/chị thử lại sau 0 giờ hoặc liên hệ ngân hàng để nâng hạn mức." },
    ],
  },
  [J4]: {
    verdict: "Nguồn ngân hàng liên kết đang bảo trì",
    side: "partner",
    moneyState: "Tiền chưa bị trừ",
    summary: "SOF trả -86002: ngân hàng liên kết đang bảo trì. Không phải lỗi MoMo. Gợi ý khách chọn Ví MoMo hoặc nguồn khác.",
    evidence: [{ stepCode: "SOF_DEBIT", ref: "-86002 · linked-bank" }],
    actions: [
      { label: "Trả lời CSKH", primary: true, draft: "Ngân hàng liên kết của anh/chị đang bảo trì nên giao dịch chưa thực hiện được, tiền chưa bị trừ. Anh/chị chọn Ví MoMo hoặc nguồn tiền khác để thanh toán giúp em." },
    ],
  },
  [J8]: {
    verdict: "Xong 1/4 hóa đơn, 3 hóa đơn lỗi đã hoàn tiền",
    side: "partner",
    moneyState: "1.200.000đ đã hoàn về Ví MoMo",
    summary: "Gạch nợ chạy 4 lần, hỏng 3 lần với 2 loại lỗi. Nước T10 và T11 bị nhà cung cấp từ chối vì đã thanh toán ở kênh khác. Điện T10 hỏng vì EVN HCM không phản hồi (-63), connector đã hủy lệnh. Cả 3 đã hoàn về Ví MoMo lúc 10:38:49. Điện T11 đã gạch nợ.",
    evidence: [{ stepCode: "BILLER_SETTLE", ref: "3/5 lần FAILED · 4105 ×2, -63 ×1" }, { stepCode: "REFUND", ref: "TID 91530312290, 91530312291, 91530312292" }],
    actions: [
      { label: "Trả lời CSKH", primary: true, draft: "Hóa đơn điện T11 của anh/chị đã thanh toán thành công. Hai hóa đơn nước đã được thanh toán ở kênh khác nên nhà cung cấp từ chối; hóa đơn điện T10 chưa gạch nợ được do nhà cung cấp không phản hồi. MoMo đã hoàn 1.200.000đ về Ví MoMo lúc 10:38, anh/chị có thể thanh toán lại hóa đơn điện T10." },
      { label: "Báo Billpay", to: "#billpay-oncall", draft: "[Ariadne] PAY_INAPP v4, Gạch nợ (BILLER_SETTLE): EVN HCM timeout -63 ở TID 91530312204, connector đã hủy và hoàn tiền. Journey 4b7d0e92…1a84." },
    ],
  },
  [J10]: {
    verdict: "Kẹt trong Gạch nợ: Billpay đã nhận việc nhưng chưa xong",
    side: "system",
    moneyState: "Đã trừ 480.000đ khỏi Ví MoMo",
    summary: "Billpay nhận lệnh gạch nợ lúc 10:42:40 (có event bắt đầu, TID 91530320417) và đã xử lý hơn 1 phút, quá SLA 30 giây, chưa có event kết thúc. Việc đã tới tay Billpay nên không phải lỗi chuyển giữa các bước: cần Billpay kiểm tra lệnh đang treo trong service hay ở lời gọi sang nhà cung cấp.",
    evidence: [{ stepCode: "LEDGER", ref: "TID 91530320416" }, { stepCode: "BILLER_SETTLE", ref: "RUNNING từ 10:42:40, chưa có event kết thúc" }],
    actions: [
      { label: "Báo Billpay", to: "#billpay-oncall", primary: true, draft: "[Ariadne] PAY_INAPP v4: Gạch nợ (BILLER_SETTLE) đã nhận việc lúc 10:42:40 nhưng chưa xong, quá SLA 30s. TID 91530320417, journey e1d47b20…9f16. Nhờ kiểm tra lệnh đang treo trong service hay ở lời gọi nhà cung cấp." },
      { label: "Trả lời CSKH", draft: "Giao dịch đã trừ tiền và đang được xử lý với nhà cung cấp điện. Kết quả sẽ có trong tối đa 24 giờ, nếu không thành công tiền sẽ tự hoàn về ví. Anh/chị không cần thao tác thêm." },
    ],
  },
  [J11]: {
    verdict: "Đang chạy: Billpay đã nhận lệnh gạch nợ, còn trong SLA",
    side: "none",
    moneyState: "Đã trừ 300.000đ khỏi Ví MoMo",
    summary: "Billpay nhận lệnh gạch nợ lúc 10:43:50 (TID 91530321871), đã xử lý 10 giây, còn trong SLA 30 giây. Chưa cần báo team. Nếu tới 10:44:20 vẫn chưa xong thì chuyển thành Đang kẹt và báo Billpay.",
    evidence: [{ stepCode: "LEDGER", ref: "TID 91530321870" }, { stepCode: "BILLER_SETTLE", ref: "RUNNING từ 10:43:50" }],
    actions: [
      { label: "Trả lời CSKH", primary: true, draft: "Giao dịch thanh toán hóa đơn nước 300.000đ của anh/chị đang được nhà cung cấp xử lý. Anh/chị vui lòng chờ trong giây lát, kết quả sẽ được thông báo ngay trong ứng dụng." },
    ],
  },
  [J12]: {
    verdict: "Đang chạy: chuỗi gọi đang chờ nhà mạng trả kết quả",
    side: "none",
    moneyState: "Đang giữ 100.000đ trong Ví MoMo, chưa trừ hẳn",
    summary: "Ba bước đang chờ nhau theo chuỗi gọi đồng bộ: Xử lý thanh toán chờ Nạp tiền, Nạp tiền chờ Gọi nhà mạng. Gọi nhà mạng đang chờ Viettel, đã 4,5 giây, còn trong SLA 10 giây. Chưa cần làm gì; nếu chậm thì team cần báo là Nạp điện thoại, không phải Lõi thanh toán.",
    evidence: [{ stepCode: "TELCO_CHARGE", ref: "RUNNING từ 10:43:55, bước sâu nhất của chuỗi" }, { stepCode: "PAY_ORDER", ref: "TID 91530322310, đang chờ Nạp tiền" }],
    actions: [
      { label: "Trả lời CSKH", primary: true, draft: "Lệnh nạp 100.000đ cho số 098•••5521 đang được nhà mạng xử lý. Anh/chị vui lòng chờ trong giây lát, nếu không thành công tiền sẽ không bị trừ." },
    ],
  },
  [J13]: {
    verdict: "Lỗi gốc ở Gọi nhà mạng: Viettel không phản hồi",
    side: "partner",
    moneyState: "Chưa trừ tiền, tiền tạm giữ đã mở lại",
    summary: "Gọi nhà mạng lỗi -63 vì Viettel không phản hồi sau 10 giây. Lỗi lan ngược lên Nạp tiền và Xử lý thanh toán: hai bước này cũng trả lỗi, nhưng calls cho thấy chúng chỉ nhận lỗi từ bước nó gọi, nên chỉ cảnh báo vàng. Cần báo team Nạp điện thoại, không phải Lõi thanh toán.",
    evidence: [{ stepCode: "TELCO_CHARGE", ref: "-63 · lời gọi Viettel lỗi, gốc lỗi" }, { stepCode: "TOPUP_EXEC", ref: "calls: gọi Cổng nhà mạng lỗi" }, { stepCode: "PAY_ORDER", ref: "2010 · calls: gọi Nạp tiền lỗi" }],
    actions: [
      { label: "Báo Nạp điện thoại", to: "#topup-oncall", primary: true, draft: "[Ariadne] TOPUP v1: Gọi nhà mạng (TELCO_CHARGE) lỗi -63, Viettel không phản hồi sau 10s. Lỗi lan lên Nạp tiền và Xử lý thanh toán (TID 91530319001). Journey f4a19c62…0c94." },
      { label: "Trả lời CSKH", draft: "Lệnh nạp 50.000đ cho số 097•••1830 chưa thành công do nhà mạng không phản hồi. Tiền chưa bị trừ, anh/chị có thể nạp lại sau ít phút." },
    ],
  },
  [J5]: {
    verdict: "Đang chạy, còn trong SLA",
    side: "none",
    moneyState: "Chưa trừ tiền",
    summary: "Khách vừa xác nhận lúc 10:43:59, giao dịch đang ở Chấm gian lận, còn trong SLA 800ms. Chưa trừ tiền, chưa cần làm gì.",
    evidence: [{ stepCode: "CONFIRM", ref: "xong 10:43:59" }],
    actions: [
      { label: "Trả lời CSKH", primary: true, draft: "Giao dịch thanh toán 100.000đ của anh/chị đang được xử lý, tiền chưa bị trừ. Anh/chị vui lòng chờ trong giây lát, kết quả sẽ được thông báo ngay trong ứng dụng." },
    ],
  },
  [J6]: {
    verdict: "Thành công sau khi chờ nhà cung cấp",
    side: "none",
    moneyState: "Đã trừ 350.000đ khỏi Ví MoMo, hóa đơn đã gạch nợ",
    summary: "Gạch nợ lúc 10:33:26 chưa có phản hồi từ EVN HCM nên giao dịch chuyển sang Xử lý pending. Payment Core hỏi lại 3 lần, EVN xác nhận đã gạch nợ lúc 10:38:15, vẫn trong SLA 10 phút. Không cần xử lý thêm.",
    evidence: [{ stepCode: "BILLER_SETTLE", ref: "chuyển sang Xử lý pending" }, { stepCode: "PENDING", ref: "thử lại 3/6, xong 10:38:15" }],
    actions: [
      { label: "Trả lời CSKH", primary: true, draft: "Hóa đơn điện 350.000đ của anh/chị đã được thanh toán thành công lúc 10:38 ngày 25/11, mã giao dịch 91530309875. Nhà cung cấp phản hồi chậm hơn bình thường nên kết quả có sau vài phút, anh/chị không cần thao tác thêm." },
    ],
  },
};
