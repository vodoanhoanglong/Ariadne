import fs from 'node:fs';
import path from 'node:path';
import { shortHash } from './util.js';

/**
 * Giai đoạn 0: service chưa bắn sự kiện thì đọc log có sẵn.
 * Mỗi dòng log dạng `<ISO time> <LEVEL> k=v k=v ...` được map sang sự kiện trạm theo catalog/adapters.json.
 */
export class LogAdapter {
  constructor({ dir, rules, collector, direct = false }) {
    this.dir = dir;
    this.rules = rules;
    this.collector = collector;
    this.direct = direct;
    this.offsets = new Map();
    this.rest = new Map();
    this.stats = { lines: 0, events: 0, unmatched: 0, byRule: {} };
    this.files = [...new Set(rules.map((r) => r.file))];
    if (!direct) {
      fs.mkdirSync(dir, { recursive: true });
      for (const f of this.files) fs.writeFileSync(path.join(dir, f), '');
    }
  }

  /** Service giả lập ghi log. Ở chế độ direct (dùng cho test) thì xử lý ngay. */
  append(file, line) {
    if (this.direct) return this.handleLine(file, line);
    fs.appendFileSync(path.join(this.dir, file), line + '\n');
    return null;
  }

  start(intervalMs = 400) {
    this.timer = setInterval(() => this.poll(), intervalMs);
    this.timer.unref?.();
  }

  stop() { clearInterval(this.timer); }

  poll() {
    for (const f of this.files) {
      const p = path.join(this.dir, f);
      let size;
      try { size = fs.statSync(p).size; } catch { continue; }
      const off = this.offsets.get(f) || 0;
      if (size <= off) continue;
      const fd = fs.openSync(p, 'r');
      const buf = Buffer.alloc(size - off);
      fs.readSync(fd, buf, 0, buf.length, off);
      fs.closeSync(fd);
      this.offsets.set(f, size);
      const text = (this.rest.get(f) || '') + buf.toString('utf8');
      const lines = text.split('\n');
      this.rest.set(f, lines.pop());
      const events = [];
      for (const l of lines) {
        const e = this.parse(f, l);
        if (e) events.push(e);
      }
      if (events.length) this.collector.ingest(events);
    }
  }

  handleLine(file, line) {
    const e = this.parse(file, line);
    if (e) this.collector.ingest(e);
    return e;
  }

  parse(file, line) {
    if (!line.trim()) return null;
    this.stats.lines++;
    const parts = line.trim().split(/\s+/);
    const ts = parts[0];
    const f = {};
    for (const p of parts.slice(2)) {
      const i = p.indexOf('=');
      if (i > 0) f[p.slice(0, i)] = p.slice(i + 1);
    }
    const rule = this.rules.find((r) => r.file === file && Object.entries(r.match).every(([k, v]) => f[k] === v));
    if (!rule) { this.stats.unmatched++; return null; }
    const val = (spec) => (spec === undefined ? undefined : spec.startsWith('=') ? spec.slice(1) : f[spec]);
    const num = (x) => (x === undefined || x === '' ? undefined : Number.isNaN(Number(x)) ? x : Number(x));
    const mapObj = (m) => {
      const out = {};
      for (const [k, spec] of Object.entries(m || {})) { const v = val(spec); if (v !== undefined && v !== '') out[k] = v; }
      return out;
    };
    const attrs = mapObj(rule.attrs);
    if (attrs.amount) attrs.amount = Number(attrs.amount);
    const code = val(rule.errorCode);
    const ms = Number(f.ms || 0);
    const event = {
      schemaVersion: '1.0',
      eventId: 'log-' + shortHash(file + '|' + line, 20),
      eventSource: 'ADAPTER_LOG',
      flowCode: rule.flowCode,
      stationCode: rule.stationCode,
      service: rule.service,
      status: val(rule.status),
      startedAt: f.start || ts,
      endedAt: ts,
      keys: mapObj(rule.keys),
      dims: mapObj(rule.dims),
      attrs,
      calls: (rule.calls || []).filter((c) => val(c.status)).map((c) => ({
        target: c.target, op: c.op, status: val(c.status), ms: num(val(c.ms)),
        ...(val(c.errorCode) ? { errorCode: val(c.errorCode) } : {}),
      })),
      userIdHash: f.uid,
      adapter: rule.id,
      _tag: f.tag,
    };
    if (code && event.status !== 'SUCCESS') event.error = { code, message: f.msg || null };
    if (!event.startedAt && ms) event.startedAt = ts;
    this.stats.events++;
    this.stats.byRule[rule.id] = (this.stats.byRule[rule.id] || 0) + 1;
    return event;
  }
}
