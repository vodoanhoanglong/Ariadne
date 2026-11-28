import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
export const CATALOG_DIR = path.join(here, '..', 'catalog');

export function loadCatalog(dir = CATALOG_DIR) {
  const read = (f) => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
  const flows = {};
  for (const f of fs.readdirSync(path.join(dir, 'flows')).filter((x) => x.endsWith('.json')).sort()) {
    const def = read(path.join('flows', f));
    def.stations = (def.stations || []).slice().sort((a, b) => a.order - b.order);
    flows[def.flowCode] = def;
  }
  const catalog = {
    flows,
    teams: read('teams.json'),
    services: read('services.json'),
    errors: read('errors.json'),
    adapters: read('adapters.json'),
  };
  catalog.team = (id) => (id && catalog.teams[id] ? { id, ...catalog.teams[id] } : { id: id || 'unknown', name: id || 'Chưa rõ', contact: '—', pic: '—' });
  catalog.serviceTeam = (svc) => catalog.services[svc]?.team;
  catalog.error = (code) => (code === undefined || code === null ? null : catalog.errors[String(code)] ? { code: String(code), ...catalog.errors[String(code)] } : { code: String(code), name: String(code), meaning: 'Mã lỗi chưa có trong từ điển', side: 'SYSTEM', moneyMoved: 'NO', action: 'Bổ sung mã này vào danh mục lỗi.' });
  return catalog;
}

/** Điều kiện `when` của trạm hoặc phụ thuộc. Chiều chưa biết thì coi như khớp. */
export function matchWhen(when, dims) {
  if (!when) return true;
  return Object.entries(when).every(([k, vals]) => dims?.[k] === undefined || vals.includes(dims[k]));
}
