import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { timingSafeEqual } from 'node:crypto';
import { loadCatalog } from './catalog.js';
import { Collector } from './collector.js';
import { LogAdapter } from './adapter.js';
import { Simulator, SCENARIOS } from './simulator.js';
import { overview } from './insights.js';
import { analyze, analyzeWithLLM, llmEnabled, llmModel, keyLine } from './agent.js';
import { hashUser, isPhone } from './util.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(here, '..');
const WEB = path.join(ROOT, 'web');
const PORT = Number(process.env.PORT || 8080);
const HOST = process.env.HOST || '127.0.0.1';
const LIVE = process.env.ARIADNE_LIVE !== 'off';
const USER = process.env.ARIADNE_DEMO_USER;
const PASS = process.env.ARIADNE_DEMO_PASS;
const BASE_URL = process.env.ARIADNE_BASE_URL || '';
const VERSION = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version;

const catalog = loadCatalog();
const collector = new Collector(catalog);
const adapter = new LogAdapter({ dir: path.join(ROOT, 'data', 'logs'), rules: catalog.adapters, collector });
const sim = new Simulator({ collector, adapter });

sim.seedNoise(Number(process.env.ARIADNE_NOISE || 160));
sim.runAll();
adapter.start();
if (LIVE) sim.startLive();

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.json': 'application/json; charset=utf-8', '.ico': 'image/x-icon' };

function send(res, code, body, type = 'application/json; charset=utf-8') {
  res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}

function readBody(req, limit = 2 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => { size += c.length; if (size > limit) { reject(new Error('body quá lớn')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function authorized(req) {
  if (!USER || !PASS) return true;
  const h = req.headers.authorization || '';
  if (!h.startsWith('Basic ')) return false;
  const given = Buffer.from(Buffer.from(h.slice(6), 'base64').toString('utf8'));
  const want = Buffer.from(`${USER}:${PASS}`);
  return given.length === want.length && timingSafeEqual(given, want);
}

const brief = (j) => {
  const s = j.breakIndex >= 0 ? j.stations[j.breakIndex] : null;
  return {
    id: j.id, flowCode: j.flowCode, flowName: j.flowName, status: j.status, statusLabel: j.statusLabel,
    startedAt: j.startedAt, durationMs: j.durationMs, money: j.money, amount: j.attrs.amount ?? null,
    breakAt: s ? `${s.title} · ${s.sub}` : null, breakCode: s?.error?.code || s?.softIssues?.[0]?.error?.code || null,
    keys: keyLine(j, 3), links: j.links.length, tag: j.tag,
  };
};

function serveStatic(req, res, pathname) {
  const rel = pathname === '/' ? 'index.html' : pathname.slice(1);
  const file = path.normalize(path.join(WEB, rel));
  if (!file.startsWith(WEB + path.sep)) return send(res, 403, { error: 'forbidden' });
  fs.readFile(file, (err, data) => {
    if (err) return send(res, 404, { error: 'not found' });
    send(res, 200, data, MIME[path.extname(file)] || 'application/octet-stream');
  });
}

async function route(req, res) {
  const url = new URL(req.url, 'http://localhost');
  const p = url.pathname;
  const m = req.method;

  if (p === '/healthz') return send(res, 200, { ok: true });
  if (!authorized(req)) {
    res.writeHead(401, { 'WWW-Authenticate': 'Basic realm="Ariadne demo"' });
    return res.end('Cần đăng nhập');
  }
  if (!p.startsWith('/api/')) return serveStatic(req, res, p);

  if (p === '/api/config' && m === 'GET') {
    return send(res, 200, { version: VERSION, llm: llmEnabled(), model: llmEnabled() ? llmModel() : null, live: LIVE, now: Date.now() });
  }
  if (p === '/api/scenarios' && m === 'GET') {
    return send(res, 200, SCENARIOS.map(({ build, ...s }) => s));
  }
  let mm = p.match(/^\/api\/scenarios\/(\d+)\/replay$/);
  if (mm && m === 'POST') {
    const sc = sim.runScenario(Number(mm[1]));
    if (!sc) return send(res, 404, { error: 'không có kịch bản' });
    setTimeout(() => adapter.poll(), 50);
    const { build, ...meta } = sc;
    return send(res, 200, { ok: true, scenario: meta });
  }
  if (p === '/api/search' && m === 'GET') {
    const q = (url.searchParams.get('q') || '').trim();
    const minutes = Number(url.searchParams.get('range') || 1440);
    if (!q) return send(res, 400, { error: 'Nhập SĐT, TID hoặc mã bất kỳ' });
    const fromMs = Date.now() - minutes * 60 * 1000;
    const byPhone = isPhone(q);
    const list = byPhone ? collector.search(null, { userIdHash: hashUser(q), fromMs }) : collector.search(q, { fromMs: q.startsWith('j_') ? null : fromMs });
    return send(res, 200, { q, by: byPhone ? 'phone' : 'key', range: minutes, results: list.slice(0, 50).map(brief) });
  }
  mm = p.match(/^\/api\/journeys\/(j_[0-9a-f]+)$/);
  if (mm && m === 'GET') {
    const j = collector.get(mm[1]);
    if (!j) return send(res, 404, { error: 'không tìm thấy hành trình' });
    const ov = overview(collector, Date.now());
    return send(res, 200, { journey: j, agent: analyze(j, { alerts: ov.alerts, baseUrl: BASE_URL }) });
  }
  mm = p.match(/^\/api\/journeys\/(j_[0-9a-f]+)\/agent$/);
  if (mm && m === 'POST') {
    const j = collector.get(mm[1]);
    if (!j) return send(res, 404, { error: 'không tìm thấy hành trình' });
    const ov = overview(collector, Date.now());
    const rules = analyze(j, { alerts: ov.alerts, baseUrl: BASE_URL });
    return send(res, 200, await analyzeWithLLM(j, rules));
  }
  if (p === '/api/flows' && m === 'GET') {
    return send(res, 200, Object.values(catalog.flows).map((f) => ({ flowCode: f.flowCode, name: f.name, level: f.level, summary: f.summary, owner: catalog.team(f.owner), stations: f.stations.length, version: f.version })));
  }
  mm = p.match(/^\/api\/flows\/([A-Z_]+)$/);
  if (mm && m === 'GET') {
    const f = catalog.flows[mm[1]];
    if (!f) return send(res, 404, { error: 'không có luồng' });
    const ov = overview(collector, Date.now());
    const breaks = ov.breaks.filter((b) => b.flowCode === f.flowCode);
    const errs = {};
    for (const s of f.stations) for (const c of s.knownErrors || []) errs[c] = catalog.error(c);
    return send(res, 200, { flow: f, owner: catalog.team(f.owner), teams: catalog.teams, services: catalog.services, errors: errs, breaks, stats: ov.flows.find((x) => x.flowCode === f.flowCode) });
  }
  if (p === '/api/overview' && m === 'GET') {
    const ov = overview(collector, Date.now(), Number(url.searchParams.get('window') || 60) * 60 * 1000);
    ov.adapters = { ...adapter.stats, rules: catalog.adapters.map((a) => ({ id: a.id, file: a.file, note: a.note, station: `${a.flowCode}.${a.stationCode}` })) };
    return send(res, 200, ov);
  }
  if (p === '/api/events' && m === 'POST') {
    let body;
    try { body = JSON.parse(await readBody(req)); } catch { return send(res, 400, { error: 'JSON không hợp lệ' }); }
    return send(res, 202, collector.ingest(body));
  }
  if (p === '/api/dlq' && m === 'GET') return send(res, 200, collector.dlq.slice().reverse());
  return send(res, 404, { error: 'không có API này' });
}

const server = http.createServer((req, res) => {
  route(req, res).catch((err) => {
    console.error(err);
    if (!res.headersSent) send(res, 500, { error: 'lỗi máy chủ' });
  });
});

server.listen(PORT, HOST, () => {
  console.log(`Ariadne demo v${VERSION} chạy tại http://${HOST}:${PORT}`);
  console.log(`  sự kiện: ${collector.events.size} · hành trình giả lập: ${sim.generated} · live: ${LIVE ? 'bật' : 'tắt'} · Claude: ${llmEnabled() ? llmModel() : 'tắt (ARIADNE_LLM=on để bật)'}`);
  if (USER) console.log('  basic auth: bật');
});

for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => { sim.stop(); adapter.stop(); server.close(() => process.exit(0)); });
