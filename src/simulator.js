import { isoVN, hashUser, uuid, digits, hex, pick, rnd, chance } from './util.js';

/**
 * Service giả lập. Mỗi hành trình bắn sự kiện trạm (SDK) hoặc ghi log (service chưa tích hợp, adapter đọc).
 * Không dùng dữ liệu khách hàng thật: SĐT là số giả, chỉ đi vào hashUser.
 */

const BILLERS = ['EVN_HCM', 'EVN_HN', 'SAWACO', 'VNPT_NET', 'FPT_NET'];
const TELCOS = ['VIETTEL', 'MOBIFONE', 'VINAPHONE'];
const BANKS = ['VCB', 'TCB', 'BIDV', 'ACB', 'MBB'];
const SOF_TARGET = { WALLET: 'wallet-balance', TTT: 'ttt', LINKED_BANK: 'bank-adapter' };

const C = (target, status, ms, extra = {}) => ({ target, status, ms, ...extra });
const randomPhone = () => '09' + digits(8);

class JB {
  constructor({ flowCode, dims, phone, t0, tag, attrs }) {
    this.flowCode = flowCode;
    this.dims = dims;
    this.phone = phone;
    this.uid = hashUser(phone);
    this.cur = t0;
    this.tag = tag || null;
    this.attrs = attrs || {};
    this.ctx = {};
    this.events = [];
    this.logs = [];
    this.trace = hex(16).toLowerCase();
  }

  gap(ms) { this.cur += ms; return this; }
  at(ms) { this.cur = ms; return this; }

  /** Trạm đã tích hợp SDK: bắn sự kiện theo chuẩn ariadne.station.v1. */
  st(stationCode, service, status, dur, o = {}) {
    const start = this.cur + (o.gap ?? rnd(8, 60));
    const end = start + dur;
    this.cur = end;
    Object.assign(this.ctx, o.out || {});
    const keys = {};
    for (const k of o.in || []) if (this.ctx[k] !== undefined) keys[k] = this.ctx[k];
    Object.assign(keys, o.out || {});
    const e = {
      schemaVersion: '1.0', eventId: uuid(), eventSource: 'SDK',
      flowCode: this.flowCode, stationCode, service, status,
      startedAt: isoVN(start), endedAt: isoVN(end),
      keys, dims: this.dims, attrs: { ...this.attrs, ...(o.attrs || {}) },
      calls: o.calls || [], traceId: this.trace, userIdHash: this.uid, _tag: this.tag,
    };
    if (o.error) e.error = o.error;
    if (o.note) e.note = o.note;
    this.events.push(e);
    return this;
  }

  /** Trạm chưa tích hợp: chỉ ghi log dạng key=value, adapter sẽ đọc. */
  log(file, fields, dur, o = {}) {
    const start = this.cur + (o.gap ?? rnd(8, 60));
    const end = start + dur;
    this.cur = end;
    Object.assign(this.ctx, o.out || {});
    const all = { ...fields, uid: this.uid, start: isoVN(start), ms: dur, tag: this.tag };
    const line = `${isoVN(end)} INFO ` + Object.entries(all)
      .filter(([, v]) => v !== undefined && v !== null && v !== '')
      .map(([k, v]) => `${k}=${v}`).join(' ');
    this.logs.push({ file, line });
    return this;
  }
}

/* ---------------- Builder theo luồng ---------------- */

export function payInapp(o) {
  const vertical = o.vertical || 'BILLPAY';
  const partner = o.partner || (vertical === 'BILLPAY' ? pick(BILLERS) : pick(TELCOS));
  const sof = o.sof || pick(['WALLET', 'WALLET', 'WALLET', 'TTT', 'LINKED_BANK']);
  const promo = o.promo || pick(['NONE', 'NONE', 'AUTO_PICK', 'USER_PICK']);
  const amount = o.amount || (vertical === 'BILLPAY' ? rnd(10, 300) * 10000 : pick([20000, 50000, 100000, 200000]));
  const out = o.outcome || 'ok';
  const j = new JB({
    flowCode: 'PAY_INAPP', dims: { vertical, sof, promo, bills: 'SINGLE', partner },
    phone: o.phone || randomPhone(), t0: o.t0, tag: o.tag, attrs: { amount, ...(o.attrs || {}) },
  });
  j.st('APP_CONFIRM', 'app', 'SUCCESS', rnd(5, 30), { out: { cmdId: o.cmdId || String(o.t0) + digits(3) } });
  if (vertical === 'BILLPAY') {
    j.st('BILL_QUERY', 'billpay-be', 'SUCCESS', rnd(220, 600), {
      in: ['cmdId'], out: { itemId: `${partner}.${o.customerCode || 'KH' + digits(8)}` },
      calls: [C('biller-connector', 'SUCCESS', rnd(150, 450), { op: 'query' })],
    });
  } else {
    j.st('TELCO_ORDER', 'telco-be', 'SUCCESS', rnd(60, 200), { in: ['cmdId'], out: { itemId: `${partner}.09${digits(8)}` } });
  }
  const giftFail = out === 'giftTimeout';
  const calls = [C('fee', 'SUCCESS', rnd(10, 40)), C('sof', 'SUCCESS', rnd(20, 60), { op: 'recommend' })];
  if (promo !== 'NONE') {
    calls.push(giftFail
      ? C('gift', 'FAILED', 1500, { errorCode: 'GIFT.4.TIMEOUT', note: o.giftNote || 'Voucher không được áp, đơn tính theo giá gốc.' })
      : C('gift', 'SUCCESS', rnd(40, 180)));
  }
  calls.push(C('risk', 'SUCCESS', rnd(30, 90)), C('sof', 'SUCCESS', rnd(20, 50), { op: 'tid' }));
  j.st('PAYX_CHECKOUT', 'payment-core', 'SUCCESS', calls.reduce((a, c) => a + c.ms, 0) + rnd(80, 300), {
    in: ['itemId'],
    out: { purchaseId: o.purchaseId || 'PO-' + hex(6), cartId: o.cartId || 'C-' + hex(8), tid: o.tid || digits(11) },
    calls, note: giftFail ? 'Gift timeout nên đơn tính theo giá gốc.' : null,
  });
  j.gap(o.pinMs ?? rnd(2500, 9000));
  j.st('PAYX_CONFIRM', 'payment-core', 'SUCCESS', rnd(120, 300), {
    in: ['purchaseId'], calls: [C('auth', 'SUCCESS', rnd(25, 60)), C('risk', 'SUCCESS', rnd(30, 70), { op: 'final' })],
  });
  if (out === 'insufficient' || out === 'sofMaintenance') {
    const code = out === 'insufficient' ? 'INSUFFICIENT_BALANCE' : '-86002';
    j.st('SOF_DEBIT', 'sof', 'FAILED', rnd(40, 120), { in: ['tid'], calls: [C(SOF_TARGET[sof], 'FAILED', rnd(20, 80), { errorCode: code })], error: { code } });
    return j;
  }
  j.st('SOF_DEBIT', 'sof', 'SUCCESS', rnd(60, 200), { in: ['tid'], out: { sourceToken: 'SOF-12.MOMO.' + hex(6) }, calls: [C(SOF_TARGET[sof], 'SUCCESS', rnd(15, 90))] });
  j.st('CORE_POST', 'core', 'SUCCESS', rnd(30, 120), { in: ['tid'] });
  if (vertical === 'BILLPAY') {
    if (out === 'pending') {
      j.log('billpay-be.log', { evt: 'billpay.settle', tranId: j.ctx.tid, biller: partner, status: 'PENDING', code: '9000', amount, depStatus: 'FAILED', depCode: '-63', depMs: 30000 }, 30000 + rnd(5, 40));
      for (let a = 1; a <= (o.attempts ?? 1); a++) {
        j.st('PAYX_PENDING', 'payment-core', 'PENDING', rnd(500, 1200), {
          gap: 60000, in: ['tid'], calls: [C('billpay-be', 'PENDING', rnd(400, 1000))],
          attrs: { attempt: a, maxAttempts: 6 }, error: { code: '9000' },
        });
      }
      return j;
    }
    j.log('billpay-be.log', { evt: 'billpay.settle', tranId: j.ctx.tid, biller: partner, status: 'SUCCESS', partnerRef: partner.slice(0, 3) + digits(9), amount, depStatus: 'SUCCESS', depMs: rnd(300, 2500) }, rnd(350, 2600));
  } else {
    j.st('TELCO_TOPUP', 'telco-be', 'SUCCESS', rnd(300, 1500), { in: ['tid'], out: { partnerRef: 'TP' + digits(10) } });
  }
  j.st('AFTER_PAY', 'after-payment', 'SUCCESS', rnd(40, 150), {
    in: ['tid'], calls: [C('notification', 'SUCCESS', rnd(30, 90)), C('history', 'SUCCESS', rnd(10, 40)), C('kindle', 'SUCCESS', rnd(5, 20))],
  });
  return j;
}

export function payQr(o) {
  const sof = o.sof || pick(['WALLET', 'WALLET', 'TTT', 'LINKED_BANK']);
  const promo = o.promo || pick(['NONE', 'USER_PICK']);
  const qr = o.qr || pick(['MERCHANT_QR', 'MERCHANT_QR', 'AIO_QR', 'PAY_CODE']);
  const amount = o.amount || rnd(3, 80) * 5000;
  const out = o.outcome || 'ok';
  const j = new JB({
    flowCode: 'PAY_QR', dims: { qr, sof, promo }, phone: o.phone || randomPhone(), t0: o.t0, tag: o.tag,
    attrs: { amount, merchant: o.merchant || pick(['Cửa hàng tiện lợi Q3', 'Quán cà phê Q1', 'Siêu thị mini Thủ Đức', 'Nhà thuốc Bình Thạnh']), merchantId: 'MC-' + digits(5), ...(o.attrs || {}) },
  });
  j.st('APP_SCAN', 'app', 'SUCCESS', rnd(5, 30), { out: { cmdId: o.cmdId || String(o.t0) + digits(3) } });
  const calls = [C('fee', 'SUCCESS', rnd(10, 40)), C('sof', 'SUCCESS', rnd(20, 60), { op: 'recommend', ...(o.recommendNote ? { note: o.recommendNote } : {}) })];
  if (promo === 'USER_PICK') calls.push(C('gift', 'SUCCESS', rnd(40, 160)));
  calls.push(C('risk', 'SUCCESS', rnd(30, 80)));
  if (o.extraCall) calls.push(o.extraCall);
  j.st('PAYX_CHECKOUT', 'payment-core', 'SUCCESS', calls.reduce((a, c) => a + c.ms, 0) + rnd(60, 200), {
    in: ['cmdId'], out: { purchaseId: o.purchaseId || 'PO-' + hex(6), tid: o.tid || digits(11) }, calls,
  });
  j.gap(o.pinMs ?? rnd(2000, 6000));
  j.st('PAYX_CONFIRM', 'payment-core', 'SUCCESS', rnd(100, 250), { in: ['purchaseId'], calls: [C('auth', 'SUCCESS', rnd(25, 60))] });
  if (out === 'insufficient' || out === 'sofMaintenance') {
    const code = out === 'insufficient' ? 'INSUFFICIENT_BALANCE' : '-86002';
    j.st('SOF_DEBIT', 'sof', 'FAILED', rnd(40, 120), { in: ['tid'], calls: [C(SOF_TARGET[sof], 'FAILED', rnd(20, 80), { errorCode: code })], error: { code } });
    return j;
  }
  j.st('SOF_DEBIT', 'sof', 'SUCCESS', rnd(60, 200), { in: ['tid'], out: { sourceToken: 'SOF-12.MOMO.' + hex(6) }, calls: [C(SOF_TARGET[sof], 'SUCCESS', rnd(15, 90))] });
  j.st('CORE_POST', 'core', 'SUCCESS', rnd(30, 120), { in: ['tid'] });
  j.st('MERCHANT_NOTIFY', 'merchant-notify', 'SUCCESS', rnd(80, 400), { in: ['tid'], calls: [C('merchant-pos', 'SUCCESS', rnd(60, 350))] });
  j.st('AFTER_PAY', 'after-payment', 'SUCCESS', rnd(40, 150), {
    in: ['tid'], calls: [C('notification', 'SUCCESS', rnd(30, 90)), C('history', 'SUCCESS', rnd(10, 40)), C('kindle', 'SUCCESS', rnd(5, 20))],
  });
  return j;
}

export function cashin(o) {
  const channel = o.channel || pick(['NAPAS', 'LINKED_BANK', 'LINKED_BANK']);
  const bank = o.bank || pick(BANKS);
  const amount = o.amount || rnd(5, 200) * 10000;
  const out = o.outcome || 'ok';
  const j = new JB({ flowCode: 'CASHIN', dims: { channel, target: 'WALLET', bank }, phone: o.phone || randomPhone(), t0: o.t0, tag: o.tag, attrs: { amount } });
  j.st('APP_CASHIN', 'app', 'SUCCESS', rnd(5, 30), { out: { cmdId: o.cmdId || String(o.t0) + digits(3) } });
  j.st('TRANSFER_INIT', 'transfer', 'SUCCESS', rnd(120, 260), {
    in: ['cmdId'], out: { requestId: o.requestId || 'CI-' + digits(12) },
    calls: [C('fee', 'SUCCESS', rnd(10, 30)), C('risk', 'SUCCESS', rnd(30, 70)), C('auth', 'SUCCESS', rnd(25, 50))],
  });
  j.st('DISPATCH', 'dispatcher', 'SUCCESS', rnd(10, 40), { in: ['requestId'], note: channel === 'NAPAS' ? 'Chọn kênh NAPAS theo đầu số thẻ.' : 'Chọn ngân hàng liên kết.' });
  let failed = null;
  if (channel === 'NAPAS') {
    const napasRef = o.napasRef || '0915' + digits(8);
    j.ctx.napasRef = napasRef;
    j.log('napas-cashin.log', { evt: 'napas.init', requestId: j.ctx.requestId, napasRef, status: 'SUCCESS', depStatus: 'SUCCESS', depMs: rnd(250, 500) }, rnd(300, 560));
    const otpMs = o.otpMs ?? rnd(15000, 60000);
    if (out === 'bankLimit' || out === 'otpExpired') {
      failed = out === 'bankLimit' ? 'BANK_LIMIT_EXCEEDED' : 'OTP_EXPIRED';
      j.log('napas-cashin.log', { evt: 'napas.result', napasRef, bank, status: 'FAILED', code: failed, depStatus: 'FAILED', depCode: failed, depMs: otpMs }, otpMs + rnd(100, 300));
    } else {
      j.log('napas-cashin.log', { evt: 'napas.result', napasRef, bank, status: 'SUCCESS', depStatus: 'SUCCESS', depMs: otpMs }, otpMs + rnd(100, 300));
    }
  } else if (out === 'insufficient') {
    failed = 'INSUFFICIENT_BALANCE';
    j.st('LINKED_DEBIT', 'bank-adapter', 'FAILED', rnd(400, 1500), { in: ['requestId'], calls: [C('issuer-bank', 'FAILED', rnd(300, 1400), { op: 'debit', errorCode: failed })], error: { code: failed } });
  } else {
    j.st('LINKED_DEBIT', 'bank-adapter', 'SUCCESS', rnd(400, 1500), { in: ['requestId'], out: { bankRef: bank + digits(10) }, calls: [C('issuer-bank', 'SUCCESS', rnd(300, 1400), { op: 'debit' })] });
  }
  if (!failed) j.st('CORE_POST', 'core', 'SUCCESS', rnd(30, 120), { in: ['requestId'], out: { tid: digits(11) } });
  j.st('AFTER_PAY', 'after-payment', 'SUCCESS', rnd(50, 120), {
    in: ['requestId'], calls: [C('notification', 'SUCCESS', rnd(40, 100))],
    note: failed ? 'Gửi thông báo nạp không thành công kèm lý do.' : null,
  });
  return j;
}

export function cashback(o) {
  const out = o.outcome || 'ok';
  const amount = o.amount || rnd(1, 30) * 500;
  const j = new JB({
    flowCode: 'PROMO_CASHBACK', dims: { pocket: o.pocket || pick(['OLD', 'NEW', 'NEW']), campaign: o.campaign || 'TTT_PLUS' },
    phone: o.phone, t0: o.t0, tag: o.tag,
    attrs: { amount, campaignId: o.campaignId || '260827_cosmos_ttt_plus', parentAmount: o.parentAmount },
  });
  j.st('CORE_EVENT', 'core', 'SUCCESS', rnd(5, 20), { out: { parent: o.parentTid, eventId: 'kev-' + hex(10).toLowerCase() } });
  j.st('KINDLE_MATCH', 'kindle', 'SUCCESS', rnd(180, 400), { in: ['eventId'], calls: [C('cdp', 'SUCCESS', rnd(80, 160))] });
  const wait = o.rateWaitMs ?? rnd(50, 600);
  j.st('GIFT_SEND', 'gift', 'SUCCESS', wait + rnd(200, 400), {
    in: ['eventId'], out: { requestId: 'giftv3-cb-' + hex(6).toLowerCase() },
    calls: [C('rate-limiter', 'SUCCESS', wait)],
    note: wait > 1500 ? `Chờ ${Math.round(wait / 100) / 10} giây do giới hạn tốc độ vào Core.` : null,
  });
  if (out === 'noTtt') {
    j.st('SOF_GG', 'golden-goose', 'FAILED', rnd(40, 90), { in: ['requestId'], calls: [C('compass', 'FAILED', rnd(15, 30), { errorCode: '-228' })], error: { code: '-228' } });
    return j;
  }
  const s = j.cur;
  if (out === 'slowCore') {
    const lag = o.lagMs ?? 41000;
    j.st('SOF_GG', 'golden-goose', 'UNKNOWN', 30020, {
      in: ['requestId'], error: { code: '-9000' },
      calls: [C('compass', 'SUCCESS', 18), C('core', 'FAILED', 30000, { op: 'cashback', errorCode: '-9000' })],
      attrs: { target: 'tvam_root3' }, note: 'Túi mới (tvam_root3). Core không trả lời trong 30 giây.',
    });
    const afterSof = j.cur;
    j.at(s).st('CORE_CASHBACK', 'core', 'SUCCESS', lag - 1500, { gap: 1500, in: ['requestId', 'parent'], out: { cbTid: digits(11) }, note: `Core xử lý chậm, ghi nhận lệnh sau ${Math.round(lag / 1000)} giây.` });
    j.at(Math.max(afterSof, j.cur));
  } else {
    j.st('SOF_GG', 'golden-goose', 'SUCCESS', rnd(120, 400), {
      in: ['requestId'], calls: [C('compass', 'SUCCESS', rnd(10, 30)), C('core', 'SUCCESS', rnd(90, 300), { op: 'cashback' })],
    });
    j.st('CORE_CASHBACK', 'core', 'SUCCESS', rnd(60, 200), { in: ['requestId', 'parent'], out: { cbTid: digits(11) } });
  }
  j.st('AFTER_CB', 'after-payment', 'SUCCESS', rnd(40, 120), { in: ['cbTid'], calls: [C('notification', 'SUCCESS', rnd(30, 90))] });
  return j;
}

/* ---------------- 6 kịch bản demo ---------------- */

const MIN = 60 * 1000;

export const SCENARIOS = [
  {
    id: 1, flowCode: 'PAY_INAPP', query: '0909000101',
    title: 'Thanh toán hóa đơn xong nhưng mất giảm giá',
    ticket: 'Khách: "Thanh toán hóa đơn nước, app có voucher mà không được giảm."',
    expect: 'Giao dịch thành công. Gift timeout ở checkout là phụ thuộc không chặn nên đơn tính giá gốc. Thuộc team Gift.',
    build(now) {
      return [payInapp({
        t0: now - 6 * MIN, tag: 'S1', phone: '0909000101', partner: 'SAWACO', sof: 'WALLET', promo: 'AUTO_PICK',
        amount: 850000, tid: '91530270001', purchaseId: 'PO-7A21C9', customerCode: 'KH09217735',
        outcome: 'giftTimeout', giftNote: 'Voucher giảm 20.000đ không được áp, đơn tính theo giá gốc.',
      })];
    },
  },
  {
    id: 2, flowCode: 'PAY_INAPP', query: '0909000102',
    title: 'Bị trừ tiền mà hóa đơn chưa gạch',
    ticket: 'Khách: "Đã trừ 1.250.000đ mà hóa đơn điện vẫn báo nợ."',
    expect: 'Tiền đã trừ, nhà cung cấp không phản hồi, giao dịch pending. Không hoàn tay, báo team Billpay.',
    build(now) {
      return [payInapp({
        t0: now - 4 * MIN, tag: 'S2', phone: '0909000102', partner: 'EVN_HCM', sof: 'WALLET', promo: 'NONE',
        amount: 1250000, tid: '91530277416', purchaseId: 'PO-523E46', cartId: 'C-26112026.50BB', customerCode: 'PE01000123',
        outcome: 'pending', attempts: 2,
      })];
    },
  },
  {
    id: 3, flowCode: 'CASHIN', query: '0912000103',
    title: 'Nạp tiền qua NAPAS bị ngân hàng từ chối',
    ticket: 'Khách: "Nạp 2 triệu từ thẻ ATM không được."',
    expect: 'Ngân hàng từ chối vì vượt hạn mức ngày. Lỗi phía khách, tiền chưa đi, CSKH tự trả lời.',
    build(now) {
      return [cashin({
        t0: now - 8 * MIN, tag: 'S3', phone: '0912000103', channel: 'NAPAS', bank: 'VCB', amount: 2000000,
        requestId: 'CI-260011457781', napasRef: '091526117742', outcome: 'bankLimit', otpMs: 48000,
      })];
    },
  },
  {
    id: 4, flowCode: 'PAY_QR', query: '0938000104',
    title: 'Quét QR, nguồn tiền đang bảo trì',
    ticket: 'Khách: "Quét QR ở quán thanh toán không được."',
    expect: 'SOF trả -86002, nguồn ngân hàng liên kết đang bảo trì. Tiền chưa trừ, gợi ý khách chọn nguồn khác.',
    build(now) {
      return [payQr({
        t0: now - 10 * MIN, tag: 'S4', phone: '0938000104', sof: 'LINKED_BANK', promo: 'USER_PICK', qr: 'MERCHANT_QR',
        amount: 185000, merchant: 'Quán cà phê Q1', tid: '91530279904', purchaseId: 'PO-QR81F2', outcome: 'sofMaintenance',
        recommendNote: 'Gợi ý ngân hàng liên kết mặc định của user.',
      })];
    },
  },
  {
    id: 5, flowCode: 'PROMO_CASHBACK', query: '0909000105',
    title: 'Thanh toán xong không thấy cashback',
    ticket: 'Khách: "Thanh toán 640.000đ, chương trình hứa hoàn 640đ vào Túi Thần Tài mà không thấy."',
    expect: 'Hai luồng nối nhau. SOF nhận -9000 vì Core chậm, nhưng Core đã ghi lệnh cùng parent: tiền đã vào túi, không trả bù.',
    build(now) {
      const pay = payInapp({
        t0: now - 9 * MIN, tag: 'S5', phone: '0909000105', partner: 'EVN_HN', sof: 'WALLET', promo: 'NONE',
        amount: 640000, tid: '86342376950', purchaseId: 'PO-86A4C1', pinMs: 4000,
      });
      const cb = cashback({
        t0: pay.cur + 1200, tag: 'S5', phone: '0909000105', parentTid: '86342376950', parentAmount: 640000,
        amount: 640, pocket: 'NEW', outcome: 'slowCore', rateWaitMs: 2100, lagMs: 41000,
      });
      return [pay, cb];
    },
  },
  {
    id: 6, flowCode: 'PAY_INAPP', query: null, view: 'tong-quan',
    title: 'Nhiều giao dịch cùng nhà cung cấp pending',
    ticket: 'Chưa có ticket nào. Trang tổng quan tự phát hiện.',
    expect: 'Cảnh báo trên trang tổng quan: hơn 20 giao dịch EVN_HCM pending trong 15 phút, báo team Billpay trước khi ticket dồn về.',
    build(now) {
      const list = [];
      for (let i = 0; i < 23; i++) {
        list.push(payInapp({ t0: now - rnd(3 * MIN, 13 * MIN), tag: 'S6', partner: 'EVN_HCM', vertical: 'BILLPAY', promo: 'NONE', outcome: 'pending', attempts: 1 }));
      }
      return list;
    },
  },
];

export class Simulator {
  constructor({ collector, adapter, now = () => Date.now() }) {
    this.collector = collector;
    this.adapter = adapter;
    this.now = now;
    this.generated = 0;
  }

  emit(j) {
    if (j.events.length) this.collector.ingest(j.events);
    for (const l of j.logs) this.adapter.append(l.file, l.line);
    this.generated++;
  }

  flush() { if (!this.adapter.direct) this.adapter.poll(); }

  runScenario(id) {
    const sc = SCENARIOS.find((s) => s.id === Number(id));
    if (!sc) return null;
    this.collector.removeWhere((e) => e._tag === 'S' + sc.id);
    for (const j of sc.build(this.now())) this.emit(j);
    this.flush();
    return sc;
  }

  runAll() { for (const s of SCENARIOS) this.runScenario(s.id); }

  randomJourney(t0, tag) {
    const r = Math.random();
    const list = [];
    if (r < 0.42) {
      const outcome = pick([...Array(17).fill('ok'), 'giftTimeout', 'insufficient', 'pending']);
      const promo = outcome === 'giftTimeout' ? 'AUTO_PICK' : undefined;
      const partner = outcome === 'pending' ? pick(['SAWACO', 'VNPT_NET', 'FPT_NET']) : undefined;
      const p = payInapp({ t0, tag, outcome, promo, partner });
      list.push(p);
      if (outcome === 'ok' && p.dims.promo !== 'NONE' && chance(0.5)) list.push(this.cashbackFor(p, tag));
    } else if (r < 0.64) {
      const outcome = pick([...Array(18).fill('ok'), 'insufficient', 'sofMaintenance']);
      const extraCall = chance(0.12) ? C('loyalty-points', 'SUCCESS', rnd(10, 30)) : undefined;
      const p = payQr({ t0, tag, outcome, extraCall });
      list.push(p);
      if (outcome === 'ok' && chance(0.3)) list.push(this.cashbackFor(p, tag));
    } else if (r < 0.86) {
      const channel = pick(['NAPAS', 'LINKED_BANK', 'LINKED_BANK']);
      const outcome = channel === 'NAPAS' ? pick([...Array(8).fill('ok'), 'otpExpired', 'bankLimit']) : pick([...Array(12).fill('ok'), 'insufficient']);
      list.push(cashin({ t0, tag, channel, outcome }));
    } else {
      const p = payInapp({ t0, tag, vertical: 'TELCO' });
      list.push(p);
    }
    return list;
  }

  cashbackFor(p, tag) {
    const outcome = pick([...Array(14).fill('ok'), 'noTtt']);
    return cashback({ t0: p.cur + rnd(800, 4000), tag, phone: p.phone, parentTid: p.ctx.tid, parentAmount: p.attrs.amount, amount: Math.max(500, Math.round(p.attrs.amount * 0.001 / 100) * 100), outcome });
  }

  seedNoise(n = 140, windowMs = 60 * MIN) {
    const now = this.now();
    for (let i = 0; i < n; i++) {
      const t0 = now - rnd(3 * MIN, windowMs);
      for (const j of this.randomJourney(t0, 'N')) this.emit(j);
    }
    // Hai sự kiện sai chuẩn để trang tổng quan có DLQ thật.
    this.collector.ingest([
      { schemaVersion: '1.0', eventId: uuid(), eventSource: 'SDK', flowCode: 'PAY_INAPP', stationCode: 'TELCO_TOPUP', service: 'telco-be', status: 'SUCCESS', startedAt: new Date(now - 5 * MIN).toISOString(), endedAt: new Date(now - 5 * MIN).toISOString(), keys: {} },
      { schemaVersion: '1.0', eventId: uuid(), eventSource: 'SDK', flowCode: 'CASHIN', stationCode: 'TRANSFER_INIT', service: 'transfer', status: 'DONE', startedAt: new Date(now - 7 * MIN).toISOString(), endedAt: new Date(now - 7 * MIN).toISOString(), keys: { requestId: 'CI-0' }, phone: '09xxxxxxxx' },
    ]);
    this.flush();
  }

  startLive(intervalMs = 7000) {
    this.liveTimer = setInterval(() => {
      for (const j of this.randomJourney(this.now() - 90 * 1000, 'L')) this.emit(j);
      this.flush();
      this.collector.prune();
    }, intervalMs);
    this.liveTimer.unref?.();
  }

  stop() { clearInterval(this.liveTimer); }
}
