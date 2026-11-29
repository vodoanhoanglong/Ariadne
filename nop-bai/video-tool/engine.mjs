// Ariadne demo video engine: drives the real product in headless Chrome,
// renders camera zoom, spotlight, cursor and captions, writes JPEG frames.
import { chromium } from 'playwright-core';
import fs from 'fs';
import path from 'path';

export const VW = 1600, VH = 900, OUTSCALE = 1.2;

const OVERLAY_INIT = `
(() => {
  // App smooth scrolls are captured and replayed by the engine in video time.
  const origSIV = Element.prototype.scrollIntoView;
  Element.prototype.scrollIntoView = function (o) {
    const y0 = window.scrollY;
    origSIV.call(this, (o && typeof o === 'object') ? { ...o, behavior: 'instant' } : o);
    const y1 = window.scrollY;
    window.__nativeScrollTo(0, y0);
    window.__sreq = y1;
  };
  window.__nativeScrollTo = window.scrollTo.bind(window);
  window.scrollTo = function (a, b) {
    if (a && typeof a === 'object' && a.behavior === 'smooth') { window.__sreq = a.top ?? window.scrollY; return; }
    return window.__nativeScrollTo(a, b);
  };
  const init = () => {
    if (document.getElementById('__ov')) return;
    const l = document.createElement('link'); l.rel = 'stylesheet';
    l.href = 'https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600;700;800&display=swap';
    document.head.appendChild(l);
    const st = document.createElement('style');
    st.textContent = \`
      html { scroll-behavior: auto !important; }
      #__ov { position: fixed; left: 0; top: 0; width: ${VW}px; height: ${VH}px; transform-origin: 0 0; pointer-events: none; z-index: 2147483647; font-family: 'Be Vietnam Pro', system-ui, sans-serif; overflow: hidden; }
      #__ov * { box-sizing: border-box; }
      #__ov .dim { position: absolute; border-radius: 14px; }
      #__ov .ring { position: absolute; border-radius: 14px; border: 3px solid #E0337A; box-shadow: 0 0 0 7px rgba(224,51,122,.20), 0 10px 40px rgba(224,51,122,.25); }
      #__ov .cur { position: absolute; width: 30px; height: 30px; margin: -3px 0 0 -5px; transform-origin: 5px 3px; filter: drop-shadow(0 2px 3px rgba(0,0,0,.35)); }
      #__ov .rip { position: absolute; border-radius: 50%; border: 3px solid #E0337A; background: rgba(224,51,122,.18); }
      #__ov .cap { position: absolute; left: 50%; bottom: 40px; max-width: 1340px; width: max-content; padding: 18px 30px 20px; border-radius: 18px; background: rgba(26,18,25,.93); color: #fff; box-shadow: 0 18px 50px rgba(20,8,16,.35); }
      #__ov .cap.top { bottom: auto; top: 36px; }
      #__ov .cap .eb { font-size: 14px; font-weight: 700; letter-spacing: .14em; text-transform: uppercase; color: #F472A8; margin-bottom: 6px; text-align: center; }
      #__ov .cap .eb:empty { display: none; }
      #__ov .cap .tx { font-size: 29px; font-weight: 600; line-height: 1.4; letter-spacing: -.005em; text-wrap: wrap; text-align: center; }
      #__ov .cap .w { color: rgba(255,255,255,.5); }
      #__ov .cap .w.done { color: #fff; }
      #__ov .cap .w.now { color: #FF6FB0; }
      #__ov .card { position: absolute; inset: 0; background: #1A1219; color: #F2E9EF; display: flex; flex-direction: column; justify-content: center; padding: 0 140px; }
      #__ov .card .c-eb { font-size: 18px; font-weight: 700; letter-spacing: .16em; text-transform: uppercase; color: #F06BA0; margin-bottom: 26px; }
      #__ov .card .c-h { font-size: 92px; font-weight: 800; letter-spacing: -.025em; line-height: 1.02; }
      #__ov .card .c-h span { color: #F06BA0; font-weight: 700; }
      #__ov .card .c-h .sep { margin: 0 .28em; opacity: .6; }
      #__ov .card .c-p { font-size: 32px; font-weight: 500; color: #CDBBC6; margin-top: 30px; max-width: 1320px; line-height: 1.4; }
      #__ov .card .c-url { font-size: 40px; font-weight: 700; color: #fff; margin-top: 36px; }
      #__ov .card .c-sub { font-size: 24px; color: #CDBBC6; margin-top: 12px; }
      #__ov .card .c-f { position: static; margin-top: 56px; display: flex; justify-content: space-between; font-size: 20px; color: #A8949F; border-top: 1px solid rgba(255,255,255,.12); padding-top: 24px; }
      #__ov .card .c-f b { color: #F2E9EF; font-weight: 600; }
      #__ov .card .c-f .sep { margin: 0 .7em; opacity: .5; }
      #__ov .card .thread { position: absolute; right: 110px; top: 70px; width: 260px; height: 260px; opacity: .9; }
      #__ov .fade { position: absolute; inset: 0; background: #1A1219; }
      #__ov .tk { position: absolute; left: 50%; bottom: 58px; width: 1380px; margin-left: -690px; text-align: center; font-size: 50px; font-weight: 800; line-height: 1.2; color: #fff; letter-spacing: -.01em; text-shadow: 4.50px 0.00px 0 #1A1219, 4.16px 1.72px 0 #1A1219, 3.18px 3.18px 0 #1A1219, 1.72px 4.16px 0 #1A1219, 0.00px 4.50px 0 #1A1219, -1.72px 4.16px 0 #1A1219, -3.18px 3.18px 0 #1A1219, -4.16px 1.72px 0 #1A1219, -4.50px 0.00px 0 #1A1219, -4.16px -1.72px 0 #1A1219, -3.18px -3.18px 0 #1A1219, -1.72px -4.16px 0 #1A1219, -0.00px -4.50px 0 #1A1219, 1.72px -4.16px 0 #1A1219, 3.18px -3.18px 0 #1A1219, 4.16px -1.72px 0 #1A1219, 0 10px 26px rgba(26,18,25,.55); text-wrap: balance; transform-origin: 50% 100%; }
      #__ov .tk em { font-style: normal; color: #FF5FA8; }
      #__ov .chip { position: absolute; left: 34px; top: 30px; display: flex; align-items: center; gap: 12px; padding: 11px 20px 11px 16px; border-radius: 999px; background: rgba(26,18,25,.92); color: #fff; font-size: 19px; font-weight: 700; letter-spacing: .02em; box-shadow: 0 10px 30px rgba(26,18,25,.3); }
      #__ov .chip i { width: 11px; height: 11px; border-radius: 50%; background: #FF5FA8; box-shadow: 0 0 0 5px rgba(255,95,168,.25); }
    \`;
    document.head.appendChild(st);
    const ov = document.createElement('div'); ov.id = '__ov';
    ov.innerHTML = \`<div class="dim"></div><div class="ring"></div><div class="rip"></div>
      <svg class="cur" viewBox="0 0 24 24"><path d="M3 2 L3 19 L7.6 14.8 L10.6 21.4 L13.4 20.2 L10.4 13.7 L16.6 13.4 Z" fill="#1A1219" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg>
      <div class="card"></div><div class="cap"><div class="eb"></div><div class="tx"></div></div><div class="tk"></div><div class="chip"><i></i><span></span></div><div class="fade"></div>\`;
    document.documentElement.appendChild(ov);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
  window.__ovInit = init;
  window.__animTick = (ms) => {
    for (const a of document.getAnimations()) {
      if (a.__t0 === undefined) { a.__t0 = ms; try { a.pause(); } catch (e) {} }
      try { a.currentTime = Math.max(0, ms - a.__t0); } catch (e) {}
    }
  };
  window.__ovSet = (o) => {
    const ov = document.getElementById('__ov'); if (!ov) return;
    ov.style.left = o.ox + 'px'; ov.style.top = o.oy + 'px'; ov.style.transform = 'scale(' + (1 / o.s) + ')';
    const q = (c) => ov.querySelector(c);
    const dim = q('.dim'), ring = q('.ring');
    if (o.spot.a > 0.001) {
      for (const e of [dim, ring]) { e.style.display = 'block'; e.style.left = o.spot.x + 'px'; e.style.top = o.spot.y + 'px'; e.style.width = o.spot.w + 'px'; e.style.height = o.spot.h + 'px'; }
      dim.style.boxShadow = '0 0 0 4000px rgba(26,18,25,' + (0.52 * o.spot.a).toFixed(3) + ')';
      ring.style.opacity = o.spot.a;
    } else { dim.style.display = 'none'; ring.style.display = 'none'; }
    const cur = q('.cur');
    cur.style.display = o.cur.a > 0.01 ? 'block' : 'none';
    cur.style.left = o.cur.x + 'px'; cur.style.top = o.cur.y + 'px'; cur.style.opacity = o.cur.a;
    cur.style.transform = 'scale(' + (1 - 0.18 * o.cur.press) + ')';
    const rip = q('.rip');
    if (o.rip.p >= 0 && o.rip.p <= 1) {
      const r = 10 + 40 * o.rip.p; rip.style.display = 'block';
      rip.style.left = (o.rip.x - r) + 'px'; rip.style.top = (o.rip.y - r) + 'px'; rip.style.width = rip.style.height = (2 * r) + 'px';
      rip.style.opacity = 1 - o.rip.p;
    } else rip.style.display = 'none';
    const cap = q('.cap');
    if (cap.dataset.t !== (o.cap.html || o.cap.text) + '|' + o.cap.eb) { cap.dataset.t = (o.cap.html || o.cap.text) + '|' + o.cap.eb; if (o.cap.html) q('.cap .tx').innerHTML = o.cap.html; else q('.cap .tx').textContent = o.cap.text; q('.cap .eb').textContent = o.cap.eb; }
    cap.classList.toggle('top', !!o.cap.top);
    cap.style.display = o.cap.a > 0.01 ? 'block' : 'none';
    cap.style.opacity = o.cap.a;
    cap.style.transform = 'translate(-50%, ' + ((1 - o.cap.a) * (o.cap.top ? -14 : 14)) + 'px)';
    const tk = q('.tk');
    if (tk.dataset.h !== o.tk.html) { tk.dataset.h = o.tk.html; tk.innerHTML = o.tk.html; }
    tk.style.display = o.tk.html && o.tk.a > 0.01 ? 'block' : 'none';
    tk.style.opacity = o.tk.a;
    tk.style.transform = 'scale(' + (0.86 + 0.14 * o.tk.p + 0.05 * Math.sin(Math.PI * o.tk.p)) + ')';
    const chip = q('.chip');
    if (chip.dataset.t !== o.chip.text) { chip.dataset.t = o.chip.text; q('.chip span').textContent = o.chip.text; }
    chip.style.display = o.chip.a > 0.01 ? 'flex' : 'none'; chip.style.opacity = o.chip.a;
    chip.style.transform = 'translateX(' + ((1 - o.chip.a) * -24) + 'px)';
    const card = q('.card');
    if (card.dataset.h !== o.card.html) { card.dataset.h = o.card.html; card.innerHTML = o.card.html; }
    card.style.display = o.card.a > 0.01 ? 'flex' : 'none'; card.style.opacity = o.card.a;
    const fade = q('.fade'); fade.style.display = o.fade > 0.01 ? 'block' : 'none'; fade.style.opacity = o.fade;
  };
})();
`;

export function chunkCaption(cap) {
  return cap.split('|').map((s) => s.trim()).filter(Boolean).map((s) => {
    const html = s.replace(/\*([^*]+)\*/g, '<em>$1</em>');
    const text = s.replace(/\*/g, '');
    return { html, w: text.length + (/[.?!:]$/.test(text) ? 6 : /,$/.test(text) ? 3 : 0) };
  });
}

const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export class Director {
  constructor({ fps, outDir }) {
    this.fps = fps; this.outDir = outDir; this.frame = 0; this.t = 0;
    this.S = {
      cam: { cx: VW / 2, cy: VH / 2, s: 1 },
      spot: { x: 0, y: 0, w: 0, h: 0, a: 0 },
      cur: { x: 1300, y: 760, a: 0, press: 0 },
      rip: { x: 0, y: 0, p: -1 },
      cap: { text: '', eb: '', a: 0, top: false },
      card: { html: '', a: 0 },
      fade: 0,
      scroll: 0,
      tk: { html: '', a: 1, p: 1 },
      chip: { text: '', a: 0 },
    };
    this.tweens = []; this.dirty = 0; this.liveUntil = 0; this.vo = []; this.sfx = []; this.tkSched = []; this.karaSched = []; this.voEnd = 0; this.eb = ''; this.lastSig = ''; this.lastFile = null; this.markers = [];
  }
  async start(url) {
    fs.rmSync(this.outDir, { recursive: true, force: true }); fs.mkdirSync(this.outDir, { recursive: true });
    this.browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true });
    this.page = await this.browser.newPage({ viewport: { width: VW, height: VH }, deviceScaleFactor: OUTSCALE });
    await this.page.addInitScript(OVERLAY_INIT);
    this.cdp = await this.page.context().newCDPSession(this.page);
    await this.goto(url);
  }
  async goto(url) {
    await this.page.goto(url, { waitUntil: 'networkidle' });
    await this.page.evaluate(() => { window.__ovInit && window.__ovInit(); return document.fonts.ready; });
    await sleep(500);
    this.S.scroll = await this.page.evaluate(() => scrollY);
    this.dirty = 6; this.liveUntil = Date.now() + 2600;
  }
  // ---- tweens ----
  tw(obj, key, to, dur = 0.6, fn = ease) {
    this.tweens = this.tweens.filter((w) => !(w.obj === obj && w.key === key));
    if (dur <= 0) { obj[key] = to; return; }
    this.tweens.push({ obj, key, from: obj[key], to, t0: this.t, dur, fn });
  }
  step() {
    this.t += 1 / this.fps;
    for (const w of this.tweens) {
      const p = clamp((this.t - w.t0) / w.dur, 0, 1);
      w.obj[w.key] = w.from + (w.to - w.from) * w.fn(p);
    }
    this.tweens = this.tweens.filter((w) => this.t - w.t0 < w.dur);
    const k = this.karaSched.find((x) => this.t >= x.t0 - 0.15 && this.t < x.t1);
    if (k) {
      let cur = -1; for (let i = 0; i < k.times.length; i++) if (this.t >= k.times[i]) cur = i;
      if (this.t > k.end) cur = k.words.length;
      this.S.cap.html = k.words.map((w, i) => '<span class="w' + (i < cur ? ' done' : i === cur ? ' now' : '') + '">' + w + '</span>').join(' ');
      this.S.cap.text = k.id; this.S.cap.eb = k.eb;
      const fin = Math.min(1, (this.t - (k.t0 - 0.15)) / 0.2), fout = Math.min(1, (k.t1 - this.t) / 0.22);
      this.S.cap.a = k.joinPrev ? Math.min(1, fout) : Math.min(fin, fout);
    } else if (this.karaSched.length) { this.S.cap.a = 0; this.S.cap.html = ''; }
    const c = this.tkSched.find((x) => this.t >= x.t0 && this.t < x.t1);
    this.S.tk.html = c ? c.html : '';
    this.S.tk.p = c ? Math.min(1, (this.t - c.t0) / 0.14) : 1;
  }
  // ---- rendering ----
  view() {
    const { cam } = this.S; const s = cam.s; const hw = VW / 2 / s, hh = VH / 2 / s;
    const cx = clamp(cam.cx, hw, VW - hw); const cy = clamp(cam.cy, this.S.scroll + hh, this.S.scroll + VH - hh);
    return { s, x0: cx - hw, y0: cy - hh };
  }
  async render() {
    const S = this.S; const { s, x0, y0 } = this.view();
    const sx = (x) => (x - x0) * s, sy = (y) => (y - y0) * s;
    const o = {
      ox: x0, oy: y0 - S.scroll, s,
      spot: { x: sx(S.spot.x), y: sy(S.spot.y), w: S.spot.w * s, h: S.spot.h * s, a: S.spot.a },
      cur: { x: sx(S.cur.x), y: sy(S.cur.y), a: S.cur.a, press: S.cur.press },
      rip: { x: sx(S.rip.x), y: sy(S.rip.y), p: S.rip.p },
      cap: { ...S.cap }, card: S.card, fade: S.fade, tk: S.tk, chip: S.chip,
    };
    const r2 = (v) => (typeof v === 'number' ? Math.round(v * 100) / 100 : v);
    const sig = JSON.stringify(o, (k, v) => r2(v)) + '|' + Math.round(S.scroll);
    const file = path.join(this.outDir, String(this.frame).padStart(6, '0') + '.jpg');
    if (sig === this.lastSig && this.dirty <= 0 && Date.now() > this.liveUntil && !this.loops && this.lastFile) {
      fs.symlinkSync(path.basename(this.lastFile), file);
    } else {
      const curY = await this.page.evaluate(() => scrollY);
      if (Math.abs(curY - S.scroll) > 0.5) await this.page.evaluate((y) => window.__nativeScrollTo(0, y), S.scroll);
      this.loops = await this.page.evaluate(([o, ms]) => { window.__animTick && window.__animTick(ms); window.__ovSet(o);
        return document.getAnimations().some((a) => { try { const tg = a.effect && a.effect.target; return a.effect.getTiming().iterations === Infinity && tg && tg.isConnected && tg.getClientRects().length > 0 && !tg.closest('#__ov'); } catch (e) { return false; } }); }, [o, Math.round(this.t * 1000)]);
      const res = await this.cdp.send('Page.captureScreenshot', {
        format: 'jpeg', quality: 92,
        clip: { x: x0, y: y0, width: VW / s, height: VH / s, scale: s * OUTSCALE },
      });
      fs.writeFileSync(file, Buffer.from(res.data, 'base64'));
      this.lastFile = file;
    }
    this.lastSig = sig; this.frame++; if (this.dirty > 0) this.dirty--;
  }
  async run(sec) {
    const n = Math.max(1, Math.round(sec * this.fps));
    for (let i = 0; i < n; i++) { this.step(); await this.render(); }
  }
  // ---- geometry ----
  async box(sel, { nth = 0 } = {}) {
    const loc = typeof sel === 'string' ? this.page.locator(sel).nth(nth) : sel;
    const b = await loc.boundingBox({ timeout: 8000 });
    if (!b) throw new Error('No box for ' + sel);
    return { x: b.x, y: b.y + this.S.scroll, w: b.width, h: b.height }; // doc coords
  }
  // ---- camera + spotlight ----
  async focus(target, { s = null, pad = 12, dur = 0.8, spot = true, dy = null, maxS = 2.1 } = {}) {
    const r = typeof target === 'object' && 'w' in target ? target : await this.box(target);
    const capH = 175;
    const fit = Math.min(maxS, (0.84 * VW) / (r.w + 2 * pad), (VH - capH - 70) / (r.h + 2 * pad));
    const sc = s ?? Math.max(1, fit);
    const shift = dy ?? (capH / 2) / sc;
    this.tw(this.S.cam, 'cx', r.x + r.w / 2, dur); this.tw(this.S.cam, 'cy', r.y + r.h / 2 + shift, dur); this.tw(this.S.cam, 's', sc, dur);
    if (spot) {
      const sp = this.S.spot;
      if (sp.a < 0.05) { sp.x = r.x - pad; sp.y = r.y - pad; sp.w = r.w + 2 * pad; sp.h = r.h + 2 * pad; }
      this.tw(sp, 'x', r.x - pad, dur); this.tw(sp, 'y', r.y - pad, dur); this.tw(sp, 'w', r.w + 2 * pad, dur); this.tw(sp, 'h', r.h + 2 * pad, dur);
      this.tw(sp, 'a', 1, dur * 0.7);
    } else this.tw(this.S.spot, 'a', 0, dur * 0.6);
    return r;
  }
  unfocus(dur = 0.8) {
    this.tw(this.S.cam, 's', 1, dur); this.tw(this.S.cam, 'cx', VW / 2, dur); this.tw(this.S.cam, 'cy', this.S.scroll + VH / 2, dur);
    this.tw(this.S.spot, 'a', 0, dur * 0.6);
  }
  // ---- captions ----
  async say(text, { eb = null, hold = 3.5, top = false } = {}) {
    const c = this.S.cap;
    if (c.a > 0.05 && (c.text !== text || c.top !== top)) { this.tw(c, 'a', 0, 0.22); await this.run(0.24); }
    c.text = text; if (eb !== null) c.eb = eb; c.top = top;
    this.markers.push({ frame: this.frame, t: +this.t.toFixed(2), text });
    this.tw(c, 'a', 1, 0.32);
    await this.run(hold);
  }
  async hideCap(d = 0.25) { this.tw(this.S.cap, 'a', 0, d); await this.run(d); }
  // ---- cursor + input ----
  async moveTo(target, dur = 0.7, { dx = 0, dy = 0 } = {}) {
    const isPt = typeof target === 'object' && 'x' in target && !('w' in target);
    const r = isPt ? { ...target, w: 0, h: 0 } : (typeof target === 'object' && 'w' in target ? target : await this.box(target));
    const x = r.x + Math.min(r.w / 2, 60) + dx, y = r.y + r.h / 2 + dy;
    if (this.S.cur.a < 0.05) { this.S.cur.x = x + 120; this.S.cur.y = y + 90; this.tw(this.S.cur, 'a', 1, 0.25); }
    this.tw(this.S.cur, 'x', x, dur); this.tw(this.S.cur, 'y', y, dur);
    await this.run(dur);
    return { x, y };
  }
  async hover(target, dur = 0.7) {
    const p = await this.moveTo(target, dur);
    await this.page.mouse.move(p.x, p.y - this.S.scroll, { steps: 4 });
    this.dirty = Math.round(this.fps * 0.6) + 2; this.liveUntil = Date.now() + 1500;
    await sleep(150);
    return p;
  }
  async unhover(dur = 0.4) {
    const x = this.S.cur.x - 260, y = this.S.cur.y + 140;
    this.tw(this.S.cur, 'x', x, dur); this.tw(this.S.cur, 'y', y, dur);
    await this.page.mouse.move(x, y - this.S.scroll, { steps: 4 });
    this.dirty = Math.round(this.fps * 0.5) + 2; this.liveUntil = Date.now() + 1200;
    await this.run(dur);
  }
  async click(target, { dur = 0.7, after = 0.6, dx = 0, dy = 0, force = true } = {}) {
    const p = await this.moveTo(target, dur, { dx, dy });
    this.tw(this.S.cur, 'press', 1, 0.08, (t) => t); await this.run(0.1);
    this.sfx.push({ type: 'click', t: this.t });
    this.S.rip.x = p.x; this.S.rip.y = p.y; this.S.rip.p = 0; this.tw(this.S.rip, 'p', 1.01, 0.5, (t) => t);
    await this.page.mouse.click(p.x, p.y - this.S.scroll);
    this.tw(this.S.cur, 'press', 0, 0.15);
    this.dirty = Math.round(this.fps * 0.8) + 2; this.liveUntil = Date.now() + 2600;
    await sleep(120);
    await this.afterAction();
    await this.run(after);
  }
  async afterAction() {
    const req = await this.page.evaluate(() => { const r = window.__sreq; window.__sreq = undefined; return r; });
    const real = await this.page.evaluate(() => scrollY);
    if (typeof req === 'number') { this.S.scroll = real; await this.scrollTo(req, 1.0); }
    else this.S.scroll = real;
  }
  async scrollTo(y, dur = 0.9) {
    const max = await this.page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
    y = clamp(y, 0, max);
    const dyc = y - this.S.scroll;
    this.tw(this.S, 'scroll', y, dur);
    this.tw(this.S.cam, 'cy', this.S.cam.cy + dyc, dur);
    if (this.S.cur.a > 0) this.tw(this.S.cur, 'y', this.S.cur.y + dyc, dur);
    this.dirty = Math.round(this.fps * dur) + 2;
    await this.run(dur);
  }
  async type(text, perChar = 0.085) {
    for (const ch of text) { await this.page.keyboard.type(ch); this.dirty = 2; await this.run(perChar); }
  }
  async key(k, after = 0.4) { await this.page.keyboard.press(k); this.dirty = Math.round(this.fps * 0.6) + 2; await sleep(100); await this.afterAction(); await this.run(after); }
  async drag(from, to, dur = 1.2) {
    await this.moveTo(from, 0.5);
    await this.page.mouse.move(from.x, from.y - this.S.scroll); await this.page.mouse.down();
    this.tw(this.S.cur, 'press', 1, 0.1);
    const n = Math.max(2, Math.round(dur * this.fps));
    for (let i = 1; i <= n; i++) {
      const p = ease(i / n); const x = from.x + (to.x - from.x) * p, y = from.y + (to.y - from.y) * p;
      await this.page.mouse.move(x, y - this.S.scroll, { steps: 2 });
      this.S.cur.x = x; this.S.cur.y = y; this.dirty = 2; this.step(); await this.render();
    }
    await this.page.mouse.up(); this.tw(this.S.cur, 'press', 0, 0.15); this.dirty = 4;
  }
  async cut(fn, { out = 0.35, inn = 0.45 } = {}) {
    this.sfx.push({ type: 'whoosh', t: this.t });
    this.tw(this.S, 'fade', 1, out); await this.run(out);
    this.S.spot.a = 0; this.S.cam.s = 1; this.S.cam.cx = VW / 2; this.tweens = this.tweens.filter((w) => w.obj !== this.S.cam && w.obj !== this.S.spot);
    await fn();
    await sleep(400); await this.afterAction();
    this.S.cam.cy = this.S.scroll + VH / 2; this.dirty = 4;
    this.tw(this.S, 'fade', 0, inn); await this.run(inn);
  }
  card(html) { this.S.card.html = html; }
  chip(text, dur = 0.35) {
    if (!text) { this.tw(this.S.chip, 'a', 0, dur); return; }
    this.sfx.push({ type: 'whoosh', t: this.t, vol: 0.5 });
    this.S.chip.text = text; this.S.chip.a = 0; this.tw(this.S.chip, 'a', 1, dur);
  }
  // Start a voiceover line now; captions follow it chunk by chunk. Does not block.
  say2(id) {
    const line = this.lines.find((l) => l.id === id); const dur = this.durs[id];
    const t0 = this.t + 0.05;
    this.vo.push({ id, t: t0 });
    const chunks = chunkCaption(line.cap);
    const W = chunks.reduce((a, c) => a + c.w, 0);
    let t = t0;
    for (const c of chunks) { const d = (dur * c.w) / W; this.tkSched.push({ t0: t, t1: t + d + (c === chunks[chunks.length - 1] ? 0.35 : 0), html: c.html }); t += d; }
    this.voEnd = t0 + dur;
  }
  say3(id, { eb = null, lead = 0.05 } = {}) {
    if (eb !== null) this.eb = eb;
    const line = this.lines.find((l) => l.id === id); const raw = this.timings[id]; const sp = (this.speed && this.speed[id]) || 1;
    const tm = { dur: raw.dur / sp, words: raw.words.map((x) => x / sp) };
    const t0 = this.t + lead;
    this.vo.push({ id, t: t0, speed: sp });
    const words = line.cap.split(/\s+/).filter(Boolean);
    const prev = this.karaSched[this.karaSched.length - 1];
    const joinPrev = !!(prev && prev.t1 > t0 - 0.7);
    if (prev && joinPrev) prev.t1 = t0 - 0.15;
    this.karaSched.push({ id, eb: this.eb, words, times: tm.words.map((x) => t0 + x), t0, end: t0 + tm.dur, t1: t0 + tm.dur + 0.6, joinPrev });
    this.voEnd = t0 + tm.dur;
  }
  async waitVo(gap = 0.45) { const left = this.voEnd + gap - this.t; if (left > 0) await this.run(left); }
  async line(id, gap = 0.45) { this.say2(id); await this.waitVo(gap); }
  async finish() {
    fs.writeFileSync(path.join(this.outDir, 'markers.json'), JSON.stringify(this.markers, null, 1));
    fs.writeFileSync(path.join(this.outDir, 'audio.json'), JSON.stringify({ vo: this.vo, sfx: this.sfx, duration: this.frame / this.fps }, null, 1));
    await this.browser.close();
    return { frames: this.frame, seconds: +(this.frame / this.fps).toFixed(2) };
  }
}
