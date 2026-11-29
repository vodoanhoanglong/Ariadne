// Synthesizes royalty-free background music (light upbeat, 100 BPM) and UI sound effects as WAV.
import fs from 'fs';

const SR = 44100;
function writeWav(file, L, R) {
  const n = L.length, buf = Buffer.alloc(44 + n * 4);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 4, 4); buf.write('WAVE', 8); buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(SR, 24);
  buf.writeUInt32LE(SR * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(n * 4, 40);
  for (let i = 0; i < n; i++) {
    buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, L[i])) * 32767), 44 + i * 4);
    buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, R[i])) * 32767), 46 + i * 4);
  }
  fs.writeFileSync(file, buf);
}
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;

const DUR = parseFloat(process.argv[2] || '180');
const N = Math.ceil(DUR * SR);
const L = new Float32Array(N), R = new Float32Array(N);
const add = (i, v, pan = 0) => { if (i >= 0 && i < N) { L[i] += v * (1 - Math.max(0, pan)); R[i] += v * (1 + Math.min(0, pan)); } };

const BPM = 100, beat = 60 / BPM, bar = beat * 4;
// Am  F  C  G   (vi IV I V in C)
const chords = [[57, 60, 64], [53, 57, 60], [48, 52, 55, 60], [55, 59, 62]];
const bars = Math.ceil(DUR / bar);

for (let b = 0; b < bars; b++) {
  const t0 = b * bar, ch = chords[b % 4];
  const sec = t0 < 8 ? 0 : 1; // first ~8s: pad only
  // pad
  for (const m of ch) {
    const f = mtof(m), f2 = f * 1.004;
    const s0 = Math.floor(t0 * SR), len = Math.floor((bar + 0.4) * SR);
    for (let k = 0; k < len; k++) {
      const t = k / SR; const env = Math.min(1, t / 0.5) * Math.min(1, Math.max(0, (bar + 0.4 - t) / 0.6));
      const v = (Math.sin(2 * Math.PI * f * t) + 0.6 * Math.sin(2 * Math.PI * f2 * t) + 0.18 * Math.sin(4 * Math.PI * f * t)) * env * 0.045;
      add(s0 + k, v, (m % 2 ? 0.25 : -0.25));
    }
  }
  // bass
  {
    const f = mtof(ch[0] - 12);
    for (let q = 0; q < 4; q++) {
      const s0 = Math.floor((t0 + q * beat) * SR), len = Math.floor(beat * 0.9 * SR);
      for (let k = 0; k < len; k++) { const t = k / SR; const env = Math.exp(-t * 3.2) * Math.min(1, t / 0.01); add(s0 + k, Math.sin(2 * Math.PI * f * t) * env * 0.16); }
    }
  }
  if (sec === 0) continue;
  // pluck arpeggio (8ths)
  const arp = [...ch.map((m) => m + 12), ch[1] + 24, ch[0] + 24];
  for (let e = 0; e < 8; e++) {
    const m = arp[(e * 3 + b) % arp.length], f = mtof(m);
    const s0 = Math.floor((t0 + e * beat / 2) * SR), len = Math.floor(0.45 * SR);
    for (let k = 0; k < len; k++) { const t = k / SR; const env = Math.exp(-t * 9) * Math.min(1, t / 0.004); add(s0 + k, (Math.sin(2 * Math.PI * f * t) + 0.3 * Math.sin(6 * Math.PI * f * t)) * env * 0.05, e % 2 ? 0.4 : -0.4); }
  }
  // drums
  for (let q = 0; q < 4; q++) {
    const tb = t0 + q * beat;
    if (q === 0 || q === 2) { // kick
      const s0 = Math.floor(tb * SR); let ph = 0;
      for (let k = 0; k < 0.3 * SR; k++) { const t = k / SR; const f = 45 + 75 * Math.exp(-t * 30); ph += 2 * Math.PI * f / SR; add(s0 + k, Math.sin(ph) * Math.exp(-t * 11) * 0.30); }
    }
    if (q === 1 || q === 3) { // soft clap
      const s0 = Math.floor(tb * SR); let prev = 0;
      for (let k = 0; k < 0.18 * SR; k++) { const t = k / SR; const n = rnd(); const hp = n - prev; prev = n; add(s0 + k, hp * Math.exp(-t * 24) * 0.07); }
    }
    // hats on 8ths
    for (const o of [0, 0.5]) {
      const s0 = Math.floor((tb + o * beat) * SR); let prev = 0;
      for (let k = 0; k < 0.05 * SR; k++) { const t = k / SR; const n = rnd(); const hp = n - prev; prev = n; add(s0 + k, hp * Math.exp(-t * 70) * (o ? 0.05 : 0.03), 0.3); }
    }
  }
}
// master fade + normalize
let peak = 0; for (let i = 0; i < N; i++) peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
for (let i = 0; i < N; i++) {
  const t = i / SR; const f = Math.min(1, t / 2.5) * Math.min(1, (DUR - t) / 4);
  L[i] = (L[i] / peak) * 0.8 * f; R[i] = (R[i] / peak) * 0.8 * f;
}
writeWav('music.wav', L, R);

// --- SFX ---
{ // click
  const n = Math.floor(0.06 * SR), a = new Float32Array(n); let prev = 0;
  for (let k = 0; k < n; k++) { const t = k / SR; const no = rnd(); a[k] = ((no - prev) * 0.6 + Math.sin(2 * Math.PI * 2400 * t) * 0.5) * Math.exp(-t * 120); prev = no; }
  writeWav('sfx_click.wav', a, a);
}
{ // whoosh
  const d = 0.55, n = Math.floor(d * SR), a = new Float32Array(n); let lp = 0;
  for (let k = 0; k < n; k++) { const t = k / SR; const p = t / d; const cut = 0.02 + 0.25 * Math.sin(Math.PI * p); lp += cut * (rnd() - lp); a[k] = lp * Math.sin(Math.PI * p) ** 2 * 1.4; }
  writeWav('sfx_whoosh.wav', a, a);
}
console.log('music', DUR, 's');
