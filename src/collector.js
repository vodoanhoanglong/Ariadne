import { matchWhen } from './catalog.js';
import { shortHash } from './util.js';

const REQUIRED = ['schemaVersion', 'eventId', 'eventSource', 'flowCode', 'stationCode', 'service', 'status', 'startedAt', 'endedAt'];
const EVENT_STATUS = ['SUCCESS', 'FAILED', 'PENDING', 'UNKNOWN'];
const ST_OF = { SUCCESS: 'ok', FAILED: 'fail', PENDING: 'pend', UNKNOWN: 'unk' };
const PII_FIELDS = ['phone', 'msisdn', 'fullName', 'cardNumber', 'pin', 'otp'];

/** Cùng một giá trị nhưng mỗi team đặt tên khác nhau. */
const KEY_ALIAS = { tranId: 'tid', transId: 'tid', transactionId: 'tid' };
/** `parent` nối hai luồng với nhau, không gộp chúng thành một hành trình. */
const LINK_KEYS = new Set(['parent']);

export const canonKey = (k) => KEY_ALIAS[k] || k;

export const STATUS_LABEL = {
  ok: 'Thành công', fail: 'Không thành công', pend: 'Đang xử lý', unk: 'Chưa rõ', running: 'Đang chạy',
};

export class Collector {
  constructor(catalog, { now = () => Date.now(), retentionMs = 6 * 3600 * 1000 } = {}) {
    this.catalog = catalog;
    this.now = now;
    this.retentionMs = retentionMs;
    this.events = new Map();
    this.dlq = [];
    this.stats = { accepted: 0, duplicates: 0, rejected: 0, bySource: {} };
    this.dirty = true;
    this.cache = null;
  }

  validate(e) {
    if (!e || typeof e !== 'object') return ['sự kiện không phải object JSON'];
    const errs = [];
    for (const f of REQUIRED) if (e[f] === undefined || e[f] === null || e[f] === '') errs.push(`thiếu ${f}`);
    if (e.status && !EVENT_STATUS.includes(e.status)) errs.push(`status "${e.status}" không hợp lệ`);
    if (!e.keys || typeof e.keys !== 'object' || !Object.keys(e.keys).length) errs.push('thiếu keys để nối trạm');
    if (e.startedAt && Number.isNaN(Date.parse(e.startedAt))) errs.push('startedAt sai định dạng');
    if (e.endedAt && Number.isNaN(Date.parse(e.endedAt))) errs.push('endedAt sai định dạng');
    for (const f of PII_FIELDS) if (e[f] !== undefined || e.keys?.[f] !== undefined || e.attrs?.[f] !== undefined) errs.push(`chứa dữ liệu cá nhân thô (${f})`);
    return errs;
  }

  ingest(input) {
    const list = Array.isArray(input) ? input : [input];
    const res = { accepted: 0, rejected: 0, duplicates: 0, errors: [] };
    for (const e of list) {
      const errs = this.validate(e);
      if (errs.length) {
        this.dlq.push({ at: this.now(), errors: errs, event: e });
        if (this.dlq.length > 200) this.dlq.shift();
        res.rejected++;
        res.errors.push({ eventId: e?.eventId, errors: errs });
        continue;
      }
      if (this.events.has(e.eventId)) { res.duplicates++; continue; }
      this.events.set(e.eventId, { ...e, _t0: Date.parse(e.startedAt), _t1: Date.parse(e.endedAt) });
      this.stats.bySource[e.eventSource] = (this.stats.bySource[e.eventSource] || 0) + 1;
      res.accepted++;
    }
    this.stats.accepted += res.accepted;
    this.stats.rejected += res.rejected;
    this.stats.duplicates += res.duplicates;
    if (res.accepted) this.dirty = true;
    return res;
  }

  removeWhere(fn) {
    let n = 0;
    for (const [id, e] of this.events) if (fn(e)) { this.events.delete(id); n++; }
    if (n) this.dirty = true;
    return n;
  }

  prune() {
    const cut = this.now() - this.retentionMs;
    return this.removeWhere((e) => e._t1 < cut && !String(e._tag || '').startsWith('S'));
  }

  /** Ghép sự kiện thành hành trình rồi đánh giá theo danh mục luồng. */
  build() {
    if (!this.dirty && this.cache && this.now() - this.cache.at < 3000) return this.cache;
    const evs = [...this.events.values()].sort((a, b) => a._t0 - b._t0);

    // Union-find trên đồ thị (sự kiện, định danh). Chỉ nối trong cùng một luồng.
    const parent = new Map();
    const find = (x) => { while (parent.get(x) !== x) { parent.set(x, parent.get(parent.get(x))); x = parent.get(x); } return x; };
    const add = (x) => { if (!parent.has(x)) parent.set(x, x); };
    const union = (a, b) => { add(a); add(b); const ra = find(a), rb = find(b); if (ra !== rb) parent.set(ra, rb); };
    for (const e of evs) {
      const node = 'e:' + e.eventId;
      add(node);
      for (const [k, v] of Object.entries(e.keys)) {
        if (LINK_KEYS.has(k) || v === undefined || v === null || v === '') continue;
        union(node, `k:${e.flowCode}|${canonKey(k)}|${v}`);
      }
    }
    const groups = new Map();
    for (const e of evs) {
      const r = find('e:' + e.eventId);
      if (!groups.has(r)) groups.set(r, []);
      groups.get(r).push(e);
    }

    const drift = new Map();
    const journeys = [];
    for (const list of groups.values()) journeys.push(this.evaluate(list, drift));

    // Nối luồng với luồng: con mang parent = TID của giao dịch gốc.
    const byTid = new Map();
    for (const j of journeys) for (const t of j.keys.tid || []) byTid.set(`${j.flowCode}|${t}`, j);
    for (const j of journeys) {
      const flow = this.catalog.flows[j.flowCode];
      for (const link of flow?.links || []) {
        if (link.from !== 'parent') continue;
        for (const p of j.keys.parent || []) {
          const other = byTid.get(`${link.flowCode}|${p}`);
          if (!other) continue;
          j.links.push({ id: other.id, flowCode: other.flowCode, label: link.label, status: other.status, statusLabel: other.statusLabel, via: `parent = TID ${p}` });
          const back = this.catalog.flows[other.flowCode]?.links?.find((l) => l.flowCode === j.flowCode);
          other.links.push({ id: j.id, flowCode: j.flowCode, label: back?.label || flow.name, status: j.status, statusLabel: j.statusLabel, via: `parent = TID ${p}` });
        }
      }
    }

    // Chỉ mục tra cứu: mọi định danh, user, mã hành trình.
    const index = new Map();
    const put = (k, j) => { if (!index.has(k)) index.set(k, new Set()); index.get(k).add(j.id); };
    const byId = new Map();
    for (const j of journeys) {
      byId.set(j.id, j);
      put(j.id, j);
      for (const vals of Object.values(j.keys)) for (const v of vals) put(String(v), j);
      if (j.userIdHash) put(j.userIdHash, j);
    }

    this.cache = { at: this.now(), journeys, byId, index, drift: [...drift.values()].sort((a, b) => b.count - a.count) };
    this.dirty = false;
    return this.cache;
  }

  evaluate(list, drift) {
    const cat = this.catalog;
    const first = list[0];
    const flow = cat.flows[first.flowCode];
    const now = this.now();
    const dims = {};
    const attrs = {};
    const keys = {};
    let userIdHash = null;
    const sources = {};
    for (const e of list) {
      Object.assign(dims, e.dims || {});
      Object.assign(attrs, e.attrs || {});
      if (!userIdHash && e.userIdHash) userIdHash = e.userIdHash;
      sources[e.eventSource] = (sources[e.eventSource] || 0) + 1;
      for (const [k, v] of Object.entries(e.keys)) {
        const ck = canonKey(k);
        if (!keys[ck]) keys[ck] = [];
        if (!keys[ck].includes(String(v))) keys[ck].push(String(v));
      }
    }
    const id = 'j_' + shortHash(first.eventId, 10);
    const byStation = new Map();
    for (const e of list) {
      if (!byStation.has(e.stationCode)) byStation.set(e.stationCode, []);
      byStation.get(e.stationCode).push(e);
    }
    const lastT1 = Math.max(...list.map((e) => e._t1));

    const noteDrift = (kind, from, to, sample) => {
      const k = `${kind}|${from}|${to}`;
      const d = drift.get(k) || { kind, flowCode: first.flowCode, from, to, count: 0, sample };
      d.count++;
      drift.set(k, d);
    };

    if (!flow) {
      noteDrift('flow', first.flowCode, first.flowCode, first.eventId);
    }
    const defs = (flow?.stations || []).filter((s) => matchWhen(s.when, dims));
    const known = new Set((flow?.stations || []).map((s) => s.code));
    for (const code of byStation.keys()) if (!known.has(code)) noteDrift('station', first.flowCode, code, byStation.get(code)[0].eventId);

    const stations = [];
    let blocked = null;
    defs.forEach((def, i) => {
      const evs = (byStation.get(def.code) || []).slice().sort((a, b) => a._t1 - b._t1);
      if (!evs.length && def.optional) return;
      const last = evs.at(-1);
      const team = cat.team(def.team);
      let st;
      let note = null;
      if (last) st = ST_OF[last.status];
      else if (blocked) {
        st = 'skip';
        note = blocked === 'fail' ? 'Không chạy vì luồng đã dừng ở trạm trước.' : 'Chờ trạm trước có kết quả cuối.';
      } else {
        const laterHas = defs.slice(i + 1).some((d) => byStation.get(d.code)?.length);
        if (laterHas) {
          st = 'unk';
          note = 'Không thấy sự kiện từ trạm này dù các trạm sau đã chạy. Có thể trạm chưa tích hợp Ariadne hoặc adapter đang trễ.';
        } else if (now - lastT1 > (def.slaMs || 5000) * 3 + 15000) {
          st = 'unk';
          note = 'Quá SLA mà chưa thấy sự kiện. Cần kiểm tra trạm này.';
        } else {
          st = 'wait';
          note = 'Đang chờ trạm này chạy.';
        }
      }

      const deps = (def.dependencies || []).filter((d) => matchWhen(d.when, dims));
      let calls;
      if (last) {
        calls = (last.calls || []).map((c) => {
          const dep = deps.find((d) => d.target === c.target && (d.op ? d.op === c.op : true)) || deps.find((d) => d.target === c.target);
          if (!dep) noteDrift('call', def.service, c.target, last.eventId);
          const cst = ST_OF[c.status] || (c.status === 'SKIPPED' ? 'skip' : 'unk');
          return {
            target: c.target, op: c.op || null,
            label: cat.services[c.target]?.label || c.target,
            purpose: dep?.purpose || c.purpose || c.target,
            mode: dep?.mode || 'UNKNOWN', effect: dep?.effect || null,
            status: cst, ms: c.ms ?? null, note: c.note || null,
            error: c.errorCode !== undefined && c.errorCode !== null ? cat.error(c.errorCode) : null,
            team: cat.team(dep?.team || cat.serviceTeam(c.target)),
            inCatalog: !!dep,
          };
        });
      } else {
        calls = deps.map((d) => ({
          target: d.target, op: d.op || null, label: cat.services[d.target]?.label || d.target,
          purpose: d.purpose, mode: d.mode, effect: d.effect || null, status: st === 'wait' ? 'wait' : 'skip',
          ms: null, note: null, error: null, team: cat.team(d.team || cat.serviceTeam(d.target)), inCatalog: true,
        }));
      }

      // Lỗi của trạm: mã trạm trả ra, hoặc lời gọi chặn bị lỗi.
      let error = null;
      let cause = null;
      if (last && st !== 'ok') {
        const blockCall = calls.find((c) => c.mode === 'BLOCK' && c.status !== 'ok' && c.error);
        const code = last.error?.code ?? blockCall?.error?.code;
        if (code !== undefined && code !== null) {
          error = { ...cat.error(code), message: last.error?.message || null };
          cause = blockCall || null;
        }
        if (blockCall && error && blockCall.error && blockCall.error.code !== error.code) error.via = blockCall.error;
      }
      const owner = !error ? team : error.owner ? cat.team(error.owner) : error.side === 'CUSTOMER' ? cat.team('external') : cause ? cause.team : team;
      const softIssues = calls.filter((c) => c.status === 'fail' && c.mode !== 'BLOCK');
      const ins = def.inputKeys || [];
      const outs = def.outputKeys || [];
      const kv = (list2) => list2.filter((k) => last?.keys?.[k] !== undefined || (k === 'tid' && last?.keys?.tranId)).map((k) => ({ k, v: String(last.keys[k] ?? last.keys.tranId) }));

      stations.push({
        code: def.code, title: def.title, sub: def.sub, service: def.service,
        serviceLabel: cat.services[def.service]?.label || def.service,
        team, owner, st, note, purpose: def.purpose || null, eventNote: last?.note || null,
        startedAt: evs[0]?.startedAt || null, endedAt: last?.endedAt || null,
        ms: last ? last._t1 - evs[0]._t0 : null,
        attempts: evs.length, attempt: last?.attrs?.attempt || null, maxAttempts: last?.attrs?.maxAttempts || null,
        source: last?.eventSource || def.source || null, expectedSource: def.source || 'SDK',
        calls, error, softIssues: softIssues.map((c) => ({ target: c.target, purpose: c.purpose, mode: c.mode, effect: c.effect, error: c.error, team: c.team, note: c.note })),
        keysIn: last ? kv(ins) : [], keysOut: last ? kv(outs) : [],
        rawKeys: last?.keys || null,
        moneyMoved: !!def.moneyMoved, async: !!def.async,
        slaMs: def.slaMs || null, overSla: !!(last && def.slaMs && last._t1 - evs[0]._t0 > def.slaMs),
        resolved: null,
      });
      if (st === 'fail') blocked = 'fail';
      else if (st === 'pend' && !blocked) blocked = 'pend';
    });

    // Trạm lạ (chưa có trong danh mục) vẫn hiện, để người tra thấy đủ.
    for (const [code, evs] of byStation) {
      if (known.has(code)) continue;
      const last = evs.at(-1);
      stations.push({
        code, title: code, sub: 'Chưa có trong danh mục', service: last.service, serviceLabel: last.service,
        team: cat.team(cat.serviceTeam(last.service)), owner: cat.team(cat.serviceTeam(last.service)),
        st: ST_OF[last.status], note: 'Trạm này bắn sự kiện nhưng chưa có trong danh mục luồng.', purpose: null, eventNote: last.note || null,
        startedAt: evs[0].startedAt, endedAt: last.endedAt, ms: last._t1 - evs[0]._t0, attempts: evs.length,
        source: last.eventSource, calls: [], error: null, softIssues: [], keysIn: [], keysOut: [], rawKeys: last.keys,
        moneyMoved: false, async: false, slaMs: null, overSla: false, resolved: null, unknown: true,
      });
    }

    // Trạm "chưa rõ" mà trạm sau đã ghi nhận thành công thì coi như đã qua, kèm cảnh báo trễ.
    stations.forEach((s, i) => {
      if (s.st !== 'unk' || s.attempts === 0) return;
      const later = stations.slice(i + 1).find((x) => x.st === 'ok' && x.moneyMoved);
      if (later) {
        const lag = later.endedAt && s.startedAt ? Date.parse(later.endedAt) - Date.parse(s.startedAt) : null;
        s.resolved = { by: later.code, byTitle: `${later.title} · ${later.sub}`, at: later.endedAt, lagMs: lag };
      }
    });

    const open = stations.filter((s) => !s.resolved);
    let status;
    if (open.some((s) => s.st === 'fail')) status = 'fail';
    else if (open.some((s) => s.st === 'pend')) status = 'pend';
    else if (open.some((s) => s.st === 'unk')) status = 'unk';
    else if (open.some((s) => s.st === 'wait')) status = 'running';
    else status = 'ok';

    const warnings = [];
    for (const s of stations) {
      for (const c of s.softIssues) warnings.push({ station: s.code, kind: 'soft', text: `${s.title} · ${s.sub}: ${c.purpose} lỗi${c.error ? ` (${c.error.code})` : ''}. ${c.effect || 'Không chặn luồng'}.`, team: c.team });
      if (s.resolved) warnings.push({ station: s.code, kind: 'resolved', text: `${s.title} · ${s.sub} nhận ${s.error?.code || 'kết quả chưa rõ'}, nhưng ${s.resolved.byTitle} đã ghi nhận thành công.`, team: s.team });
      if (s.overSla && s.st === 'ok') warnings.push({ station: s.code, kind: 'slow', text: `${s.title} · ${s.sub} chạy ${Math.round(s.ms / 100) / 10}s, quá SLA ${s.slaMs / 1000}s.`, team: s.team });
    }

    let breakIndex = stations.findIndex((s) => !s.resolved && ['fail', 'pend', 'unk'].includes(s.st));
    if (breakIndex < 0) breakIndex = stations.findIndex((s) => s.resolved || s.softIssues.length);
    const focusIndex = breakIndex >= 0 ? breakIndex : Math.max(0, stations.length - 1);

    const moneyDefs = stations.filter((s) => s.moneyMoved);
    let money = 'NOT_MOVED';
    if (moneyDefs.some((s) => s.st === 'ok')) money = 'MOVED';
    else if (stations.some((s) => !s.resolved && s.error?.moneyMoved === 'MAYBE')) money = 'MAYBE';
    else if (moneyDefs.some((s) => s.st === 'unk' || s.st === 'pend')) money = 'MAYBE';
    const moneyLabel = flow?.moneyLabels?.[money] || money;

    const t0 = Math.min(...list.map((e) => e._t0));
    const okLabel = warnings.length ? 'Thành công · có cảnh báo' : 'Thành công';
    return {
      id, flowCode: first.flowCode, flowName: flow?.name || first.flowCode, flowVersion: flow?.version || null,
      dims, attrs, userIdHash, keys, stations, status,
      statusLabel: status === 'ok' ? okLabel : STATUS_LABEL[status],
      breakIndex, focusIndex, money: { state: money, label: moneyLabel }, warnings, links: [],
      startedAt: list.find((e) => e._t0 === t0).startedAt, endedAt: list.find((e) => e._t1 === lastT1).endedAt,
      t0, t1: lastT1, durationMs: lastT1 - t0, eventCount: list.length, sources,
      tag: first._tag || null,
    };
  }

  search(q, { fromMs, toMs, userIdHash } = {}) {
    const { index, byId } = this.build();
    let ids = new Set();
    if (userIdHash) ids = new Set(index.get(userIdHash) || []);
    else if (q) {
      ids = new Set(index.get(q) || []);
      if (!ids.size && q.length >= 6) {
        for (const [k, set] of index) if (k.includes(q)) for (const x of set) ids.add(x);
      }
    }
    let list = [...ids].map((x) => byId.get(x)).filter(Boolean);
    if (fromMs) list = list.filter((j) => j.t1 >= fromMs);
    if (toMs) list = list.filter((j) => j.t0 <= toMs);
    return list.sort((a, b) => b.t0 - a.t0);
  }

  get(id) {
    return this.build().byId.get(id) || null;
  }
}
