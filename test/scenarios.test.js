import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadCatalog } from '../src/catalog.js';
import { Collector } from '../src/collector.js';
import { LogAdapter } from '../src/adapter.js';
import { Simulator } from '../src/simulator.js';
import { overview } from '../src/insights.js';
import { analyze } from '../src/agent.js';
import { hashUser } from '../src/util.js';

function boot({ noise = 0 } = {}) {
  const catalog = loadCatalog();
  const collector = new Collector(catalog);
  const adapter = new LogAdapter({ dir: null, rules: catalog.adapters, collector, direct: true });
  const sim = new Simulator({ collector, adapter });
  if (noise) sim.seedNoise(noise);
  sim.runAll();
  const alerts = overview(collector, Date.now()).alerts;
  const byPhone = (p) => collector.search(null, { userIdHash: hashUser(p) });
  return { catalog, collector, sim, alerts, byPhone };
}

const brk = (j) => j.stations[j.breakIndex];

test('S1: Gift timeout ở checkout không chặn, giao dịch vẫn thành công', () => {
  const { byPhone, alerts } = boot();
  const [j] = byPhone('0909000101');
  assert.equal(j.flowCode, 'PAY_INAPP');
  assert.equal(j.status, 'ok');
  assert.equal(brk(j).code, 'PAYX_CHECKOUT');
  assert.equal(brk(j).softIssues[0].target, 'gift');
  const a = analyze(j, { alerts });
  assert.equal(a.side, 'DEPENDENCY');
  assert.equal(a.owner.name, 'Gift');
  // trạm gạch nợ đến từ adapter đọc log
  assert.equal(j.stations.find((s) => s.code === 'PARTNER_SETTLE').source, 'ADAPTER_LOG');
});

test('S2: nhà cung cấp không phản hồi, tiền đã trừ, pending, báo Billpay, có cảnh báo cùng đối tác', () => {
  const { byPhone, alerts } = boot();
  const [j] = byPhone('0909000102');
  assert.equal(j.status, 'pend');
  assert.equal(brk(j).code, 'PARTNER_SETTLE');
  assert.equal(brk(j).error.code, '9000');
  assert.equal(j.money.state, 'MOVED');
  assert.equal(j.stations.find((s) => s.code === 'PAYX_PENDING').attempts, 2);
  assert.equal(j.stations.find((s) => s.code === 'AFTER_PAY').st, 'skip');
  const a = analyze(j, { alerts });
  assert.equal(a.owner.name, 'Billpay');
  assert.ok(a.relatedAlert && a.relatedAlert.count >= 20, 'phải thấy cảnh báo EVN_HCM');
  assert.match(a.summary, /Không hoàn tay/);
});

test('S3: ngân hàng từ chối vì hạn mức là lỗi phía khách, tiền chưa đi', () => {
  const { byPhone, alerts } = boot();
  const [j] = byPhone('0912000103');
  assert.equal(j.flowCode, 'CASHIN');
  assert.equal(j.status, 'fail');
  assert.equal(brk(j).code, 'ISSUER_BANK');
  assert.equal(brk(j).error.side, 'CUSTOMER');
  assert.equal(j.money.state, 'NOT_MOVED');
  assert.equal(j.stations.find((s) => s.code === 'CORE_POST').st, 'skip');
  const a = analyze(j, { alerts });
  assert.equal(a.needsDev, false);
  assert.equal(a.teamMessage, null);
});

test('S4: nguồn tiền bảo trì, lỗi ở SOF, tiền chưa trừ', () => {
  const { byPhone, alerts } = boot();
  const [j] = byPhone('0938000104');
  assert.equal(j.flowCode, 'PAY_QR');
  assert.equal(j.status, 'fail');
  assert.equal(brk(j).code, 'SOF_DEBIT');
  assert.equal(brk(j).error.code, '-86002');
  assert.equal(brk(j).owner.name, 'SOF');
  assert.equal(j.money.state, 'NOT_MOVED');
  assert.equal(analyze(j, { alerts }).side, 'SYSTEM');
});

test('S5: hai luồng nối nhau, -9000 nhưng Core đã ghi cashback nên không trả bù', () => {
  const { byPhone, alerts } = boot();
  const list = byPhone('0909000105');
  const pay = list.find((j) => j.flowCode === 'PAY_INAPP');
  const cb = list.find((j) => j.flowCode === 'PROMO_CASHBACK');
  assert.ok(pay && cb);
  assert.equal(pay.status, 'ok');
  assert.equal(cb.status, 'ok');
  assert.equal(cb.links[0].id, pay.id);
  assert.equal(pay.links[0].id, cb.id);
  const s = brk(cb);
  assert.equal(s.code, 'SOF_GG');
  assert.equal(s.error.code, '-9000');
  assert.equal(s.resolved.by, 'CORE_CASHBACK');
  assert.equal(cb.money.state, 'MOVED');
  assert.match(analyze(cb, { alerts }).summary, /Không trả bù/);
});

test('S6: cảnh báo pending cùng nhà cung cấp trước khi có ticket', () => {
  const { alerts } = boot();
  const a = alerts.find((x) => x.partner === 'EVN_HCM' && x.kind === 'pend');
  assert.ok(a);
  assert.ok(a.count >= 24);
  assert.equal(a.team.name, 'Billpay');
});

test('Có nhiễu: kịch bản vẫn đúng, có DLQ và phát hiện lời gọi chưa có trong danh mục', () => {
  const { collector, byPhone } = boot({ noise: 300 });
  assert.equal(byPhone('0909000102')[0].status, 'pend');
  const ov = overview(collector, Date.now());
  assert.ok(ov.ingest.dlqTotal >= 2);
  assert.ok(ov.drift.some((d) => d.to === 'loyalty-points'));
  // không gộp nhầm hành trình của các user khác nhau
  for (const j of collector.build().journeys) {
    assert.ok(j.stations.every((s) => s.attempts <= 3), `${j.id} ${j.flowCode} bị gộp nhầm`);
  }
});

test('Chuẩn sự kiện: thiếu keys hoặc có SĐT thô bị đẩy vào DLQ, sự kiện trùng bị bỏ', () => {
  const { collector } = boot();
  const ok = { schemaVersion: '1.0', eventId: 'x1', eventSource: 'SDK', flowCode: 'PAY_INAPP', stationCode: 'APP_CONFIRM', service: 'app', status: 'SUCCESS', startedAt: '2026-11-26T10:00:00.000+07:00', endedAt: '2026-11-26T10:00:00.010+07:00', keys: { cmdId: 'c1' } };
  assert.equal(collector.ingest(ok).accepted, 1);
  assert.equal(collector.ingest(ok).duplicates, 1);
  assert.equal(collector.ingest({ ...ok, eventId: 'x2', keys: {} }).rejected, 1);
  assert.equal(collector.ingest({ ...ok, eventId: 'x3', phone: '0909' }).rejected, 1);
});
