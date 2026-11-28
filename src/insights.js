/** Trang tổng quan: số liệu theo luồng, trạm hay gãy, phụ thuộc hay lỗi, và cảnh báo trước khi có ticket. */
export const ALERT_WINDOW_MS = 15 * 60 * 1000;
export const PENDING_THRESHOLD = 10;
export const FAIL_THRESHOLD = 5;

export function computeAlerts(journeys, now) {
  const from = now - ALERT_WINDOW_MS;
  const groups = new Map();
  for (const j of journeys) {
    if (j.t1 < from || j.breakIndex < 0) continue;
    const s = j.stations[j.breakIndex];
    if (!s || s.resolved) continue;
    let kind = null;
    if (s.st === 'pend') kind = 'pend';
    else if (s.st === 'fail' && s.error?.side !== 'CUSTOMER') kind = 'fail';
    if (!kind) continue;
    const partner = j.dims.partner || j.dims.bank || null;
    const key = `${kind}|${j.flowCode}|${s.code}|${partner || ''}|${s.error?.code || ''}`;
    const g = groups.get(key) || { kind, flowCode: j.flowCode, flowName: j.flowName, station: s.code, stationTitle: `${s.title} · ${s.sub}`, partner, errorCode: s.error?.code || null, errorName: s.error?.name || null, team: s.owner, ids: [], first: j.t0, last: j.t1 };
    g.ids.push(j.id);
    g.first = Math.min(g.first, j.t0);
    g.last = Math.max(g.last, j.t1);
    groups.set(key, g);
  }
  const alerts = [];
  for (const g of groups.values()) {
    const n = g.ids.length;
    if ((g.kind === 'pend' && n >= PENDING_THRESHOLD) || (g.kind === 'fail' && n >= FAIL_THRESHOLD)) {
      alerts.push({
        ...g, count: n,
        severity: n >= 20 ? 'high' : 'medium',
        title: g.kind === 'pend'
          ? `${n} giao dịch pending ở ${g.stationTitle}${g.partner ? ` · ${g.partner}` : ''}`
          : `${n} giao dịch lỗi ${g.errorCode || ''} ở ${g.stationTitle}${g.partner ? ` · ${g.partner}` : ''}`,
        hint: g.kind === 'pend'
          ? 'Nhiều giao dịch cùng đối tác pending trong 15 phút: nhiều khả năng sự cố phía đối tác. Không hoàn tay, báo team sở hữu trạm.'
          : 'Lỗi hệ thống lặp lại trong 15 phút. Báo team sở hữu trạm trước khi ticket dồn về.',
        sample: g.ids.slice(0, 5),
      });
    }
  }
  return alerts.sort((a, b) => b.count - a.count);
}

export function relatedAlert(j, alerts) {
  if (j.breakIndex < 0) return null;
  const s = j.stations[j.breakIndex];
  const partner = j.dims.partner || j.dims.bank || null;
  return alerts.find((a) => a.flowCode === j.flowCode && a.station === s.code && (a.partner || null) === partner && a.ids.includes(j.id)) || null;
}

export function overview(collector, now, windowMs = 60 * 60 * 1000) {
  const { journeys, drift } = collector.build();
  const recent = journeys.filter((j) => j.t1 >= now - windowMs);
  const flows = {};
  for (const code of Object.keys(collector.catalog.flows)) {
    const f = collector.catalog.flows[code];
    flows[code] = { flowCode: code, name: f.name, level: f.level, total: 0, ok: 0, okWarn: 0, fail: 0, failCustomer: 0, pend: 0, unk: 0, running: 0 };
  }
  const breaks = new Map();
  const soft = new Map();
  for (const j of recent) {
    const f = flows[j.flowCode] || (flows[j.flowCode] = { flowCode: j.flowCode, name: j.flowCode, total: 0, ok: 0, okWarn: 0, fail: 0, failCustomer: 0, pend: 0, unk: 0, running: 0 });
    f.total++;
    if (j.status === 'ok') { f.ok++; if (j.warnings.length) f.okWarn++; }
    else f[j.status]++;
    const s = j.breakIndex >= 0 ? j.stations[j.breakIndex] : null;
    if (j.status === 'fail' && s?.error?.side === 'CUSTOMER') f.failCustomer++;
    if (s && !s.resolved && ['fail', 'pend', 'unk'].includes(s.st)) {
      const k = `${j.flowCode}|${s.code}|${s.error?.code || s.st}`;
      const b = breaks.get(k) || { flowCode: j.flowCode, station: s.code, stationTitle: `${s.title} · ${s.sub}`, st: s.st, errorCode: s.error?.code || null, errorName: s.error?.name || null, side: s.error?.side || null, team: s.owner, count: 0, sample: j.id };
      b.count++;
      breaks.set(k, b);
    }
    for (const st of j.stations) for (const c of st.softIssues) {
      const k = `${st.service}|${c.target}|${c.error?.code || ''}`;
      const x = soft.get(k) || { from: st.serviceLabel, target: c.target, purpose: c.purpose, mode: c.mode, effect: c.effect, errorCode: c.error?.code || null, team: c.team, count: 0, sample: j.id };
      x.count++;
      soft.set(k, x);
    }
  }
  const totals = recent.reduce((a, j) => { a.total++; a[j.status] = (a[j.status] || 0) + 1; return a; }, { total: 0 });
  return {
    now, windowMs, totals,
    flows: Object.values(flows),
    alerts: computeAlerts(journeys, now),
    breaks: [...breaks.values()].sort((a, b) => b.count - a.count).slice(0, 12),
    softDeps: [...soft.values()].sort((a, b) => b.count - a.count).slice(0, 10),
    drift,
    ingest: { ...collector.stats, events: collector.events.size, dlq: collector.dlq.slice(-10).reverse(), dlqTotal: collector.stats.rejected },
  };
}
