import { createHash, randomUUID } from 'node:crypto';

const VN_OFFSET_MS = 7 * 3600 * 1000;

/** ISO-8601 với múi giờ +07:00, giống log của các service. */
export function isoVN(ms) {
  return new Date(ms + VN_OFFSET_MS).toISOString().replace('Z', '+07:00');
}

/** SĐT không bao giờ rời khỏi hàm này: sự kiện chỉ mang userIdHash. */
export function hashUser(phone) {
  return 'u_' + createHash('sha256').update('ariadne-demo:' + phone).digest('hex').slice(0, 10);
}

export function shortHash(s, n = 12) {
  return createHash('sha1').update(String(s)).digest('hex').slice(0, n);
}

export const uuid = () => randomUUID();

export function digits(n) {
  let s = String(1 + Math.floor(Math.random() * 9));
  while (s.length < n) s += Math.floor(Math.random() * 10);
  return s;
}

export function hex(n) {
  let s = '';
  while (s.length < n) s += Math.floor(Math.random() * 16).toString(16);
  return s.toUpperCase();
}

export const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
export const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
export const chance = (p) => Math.random() < p;

export function maskPhone(p) {
  return p && p.length >= 7 ? p.slice(0, 4) + '•••' + p.slice(-3) : p;
}

export const isPhone = (q) => /^0\d{9}$/.test(q);
