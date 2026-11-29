// Ariadne demo v3: v1 pacing and opening, neural male voiceover, karaoke captions in the v1 caption card.
import fs from 'fs';
import { Director } from './engine.mjs';
import { LINES } from './lines.mjs';

const MODE = process.argv[2] || 'preview';
const FPS = MODE === 'final' ? 30 : 3;
const BASE = 'https://ariadne-drab.vercel.app/';
const d = new Director({ fps: FPS, outDir: MODE === 'final' ? 'frames' : 'pframes' });
d.lines = LINES; d.timings = JSON.parse(fs.readFileSync('vo/timings.json', 'utf8'));
d.speed = { e1: 1.2, e2: 1.2 };

const SEP = '<span class="sep">·</span>';
const THREAD = `<svg class="thread" viewBox="0 0 200 200" fill="none"><path d="M20 160 C 60 160, 50 60, 100 60 S 150 150, 180 40" stroke="#F06BA0" stroke-width="5" stroke-linecap="round"/><circle cx="20" cy="160" r="10" fill="#F06BA0"/><circle cx="100" cy="60" r="8" fill="#1A1219" stroke="#F06BA0" stroke-width="4"/><circle cx="180" cy="40" r="10" fill="#F06BA0"/></svg>`;
const INTRO = `${THREAD}<div class="c-eb">MoMo TechDay 2026 ${SEP} Demo sản phẩm</div>
<div class="c-h">Ariadne<span><span class="sep">·</span>Follow the thread</span></div>
<div class="c-p">Tra một mã: thấy giao dịch đi tới đâu, gãy ở bước nào và đội nào xử lý.</div>
<div class="c-f"><span>Đội <b>꧁ᵀᵉᵃᵐAura꧂</b>${SEP}Mã đội <b>TDNB-5L245R</b></span><span>Dữ liệu giả lập</span></div>`;
const OUTRO = `${THREAD}<div class="c-eb">Dùng thử ngay, không cần đăng nhập</div>
<div class="c-h">Ariadne<span><span class="sep">·</span>Follow the thread</span></div>
<div class="c-url">ariadne-drab.vercel.app</div>
<div class="c-f"><span>Đội <b>꧁ᵀᵉᵃᵐAura꧂</b>${SEP}Mã đội <b>TDNB-5L245R</b></span><span>MoMo TechDay 2026</span></div>`;

const vis = (sel) => `${sel} >> visible=true`;
async function rowRect(labelText, containerSel, { h = null, padY = 10 } = {}) {
  const c = await d.box(containerSel);
  const l = await d.box(d.page.locator(containerSel).getByText(labelText, { exact: true }).first());
  return { x: c.x + 14, y: l.y - padY, w: c.w - 28, h: h ?? l.h + 2 * padY };
}

await d.start(BASE + '#/');

// ---------- Intro (as v1) ----------
d.card(INTRO); d.S.card.a = 1;
await d.run(0.6);
d.say3('i1', { eb: '' });
await d.waitVo(0.34);
d.tw(d.S.card, 'a', 0, 0.6); await d.run(0.6);

// ---------- Problem ----------
d.say3('h1', { eb: 'Vấn đề' }); await d.waitVo(0.28);
d.say3('h2'); await d.waitVo(0.28);
d.say3('p1'); await d.waitVo(0.28);
d.say3('p2'); await d.waitVo(0.28);
await d.focus('.sbox', { maxS: 1.35, dur: 1.0 });
d.say3('p3', { eb: 'Giải pháp' }); await d.waitVo(0.34);

// ---------- 1 · Search ----------
await d.focus('.sbox', { maxS: 1.6, dur: 0.8 });
d.say3('s1', { eb: '1 · Tra cứu' });
for (const m of ['Mã khách hàng', 'Mã giao dịch', 'Mã hành trình']) await d.moveTo(`.smodes button:has-text("${m}")`, 0.75);
await d.run(0.5);
await d.moveTo('.smodes button:has-text("Mã khách hàng")', 0.6);
await d.waitVo(0.1);
await d.click('.sinput input', { after: 0.2 });
await d.type('10293847');
await d.waitVo(0.2);
await d.click('.sbtn', { after: 0.8 });
await d.focus('.slist', { maxS: 1.5 });
d.say3('s2'); await d.waitVo(0.34);

// ---------- 2 · Stuck ----------
d.say3('k1', { eb: '2 · Giao dịch đang kẹt' });
await d.click('a.srow.s-late', { after: 0.3 });
d.unfocus(0.7); await d.run(0.6);
await d.waitVo(0.24);
await d.focus('.vnote', { maxS: 1.9 });
d.say3('k2'); await d.waitVo(0.28);
await d.focus('.acard', { maxS: 1.6 });
d.say3('k3'); await d.waitVo(0.28);
await d.focus(await rowRect('Ca tương tự', '.acard', { h: 64 }), { maxS: 1.9 });
d.say3('k4'); await d.waitVo(0.28);
await d.focus('.react-flow__node:has-text("Gạch nợ")', { s: 1.55 });
d.say3('k5'); await d.waitVo(0.28);
d.unfocus(0.6);
d.say3('k5b');
await d.hover('.map-card button:has-text("Chú thích")', 0.7);
await d.run(0.3);
{ const lp = await d.box('.lgd-pop >> visible=true'); await d.focus({ x: lp.x, y: lp.y, w: lp.w, h: Math.min(lp.h, 330) }, { maxS: 1.8, pad: 10 }); }
await d.waitVo(0.28);
d.unfocus(0.5); await d.unhover(0.4);
d.say3('k6');
await d.click('.vnote-act', { after: 0.3 });
await d.focus(await rowRect('Thời gian / SLA', '.sd-box .sd-col >> nth=0', { padY: 14 }), { maxS: 1.9 });
await d.waitVo(0.28);
await d.focus('.sd-box .sd-col >> nth=1', { maxS: 1.6 });
d.say3('k7'); await d.waitVo(0.28);
d.unfocus(0.5);
{ const jt = await d.box('.jtime'); await d.scrollTo(jt.y - 80, 0.8); }
d.say3('k7b');
await d.hover('.jtime button:has-text("Chú thích")', 0.6);
await d.run(0.3);
await d.focus('.lgd-pop >> visible=true', { maxS: 1.5, pad: 10 });
await d.waitVo(0.28);
d.unfocus(0.5); await d.unhover(0.4);
await d.scrollTo(0, 1.0);
d.say3('k8');
await d.click('.acard-btns button.primary', { after: 0.5 });
await d.focus('[role=dialog]', { maxS: 1.6 });
await d.click('[role=dialog] button:has-text("Báo Billpay")', { after: 0.4 });
await d.focus('[role=dialog]', { maxS: 1.6, dur: 0.5 });
await d.waitVo(0.45);
d.say3('k9');
if (await d.page.locator('[role=dialog] .modal-back').count()) {
  await d.click('[role=dialog] .modal-back', { after: 0.4 });
} else {
  await d.key('Escape', 0.3);
  await d.click('.acard-btns button.primary', { after: 0.4 });
}
await d.click('[role=dialog] button:has-text("Trả lời CSKH")', { after: 0.4 });
await d.focus('[role=dialog]', { maxS: 1.6, dur: 0.5 });
await d.waitVo(0.56);
d.unfocus(0.5);
await d.key('Escape', 0.3);
if (await d.page.locator('[role=dialog]').count()) await d.key('Escape', 0.3);

// ---------- 3 · Partial ----------
d.say3('q1', { eb: '3 · Xong một phần' });
await d.click(d.page.locator('main a', { hasText: 'Tra cứu' }).first(), { after: 0.5 });
await d.click('a.srow.s-partial', { after: 0.5 });
await d.focus('.acard', { maxS: 1.6 });
await d.waitVo(0.28);
await d.focus(await rowRect('Tiền', '.acard', { h: 52 }), { maxS: 1.9 });
d.say3('q2'); await d.waitVo(0.28);
d.unfocus(0.6); await d.run(0.3);
d.say3('q3');
{
  const pane = await d.box('.react-flow__pane');
  const from = { x: pane.x + pane.w * 0.78, y: pane.y + 60 };
  await d.drag(from, { x: from.x - 520, y: from.y }, 1.4);
  await d.run(0.2);
}
await d.focus('.react-flow__node:has(.pbadge)', { s: 1.55 });
await d.waitVo(0.28);
await d.focus('.acard', { maxS: 1.6 });
d.say3('q4'); await d.waitVo(0.34);
d.unfocus(0.6);

// ---------- 4 · Operator ----------
d.say3('o1', { eb: '4 · Góc người vận hành' });
await d.click(d.page.locator('main a', { hasText: 'Tra cứu' }).first(), { after: 0.4 });
await d.click('.sexamples button:has-text("Chờ nhà cung cấp rồi thành công")', { after: 0.5 });
await d.click('a.srow >> nth=0', { after: 0.5 });
await d.waitVo(0.24);
{
  const row = await d.box('.jtime >> text=Xử lý pending');
  await d.scrollTo(row.y - 520, 1.0);
  const r = await d.box(d.page.locator('.jtime').getByText('Xử lý pending', { exact: true }).first());
  const t = await d.box('.jtime');
  await d.focus({ x: t.x + 10, y: r.y - 12, w: t.w - 20, h: r.h + 24 }, { maxS: 1.5 });
}
d.say3('o2'); await d.waitVo(0.28);
d.unfocus(0.5);
d.say3('o3');
await d.click('.jtime >> text=Xử lý pending', { after: 0.4 });
{ const sd = await d.box('.sdetail'); await d.scrollTo(sd.y - 110, 1.0); }
await d.click(vis('.sdetail >> text=Chi tiết'), { after: 0.4 });
await d.click(vis('[role=tab]:has-text("Gọi bên khác")'), { after: 0.4 });
{
  const r = await d.box(vis('tr:has-text("biller-evn")'));
  await d.focus({ x: r.x, y: r.y - 46, w: r.w * 0.76, h: r.h + 46 }, { maxS: 1.9 });
}
await d.run(0.4);
await d.click(vis('tr:has-text("biller-evn")'), { after: 0.5 });
await d.focus('[role=dialog]', { maxS: 1.5 });
await d.waitVo(0.28);
d.say3('o4'); await d.waitVo(0.34);
d.unfocus(0.5);
await d.key('Escape', 0.3);
if (await d.page.locator('[role=dialog]').count()) await d.key('Escape', 0.3);

// ---------- 5 · Catalog ----------
await d.scrollTo(0, 0.8);
d.say3('c1', { eb: '5 · Catalog' });
await d.click(d.page.locator('aside a, nav a').filter({ hasText: 'Luồng' }).first(), { after: 0.5 });
await d.focus('main .card >> nth=0', { maxS: 1.35 });
await d.waitVo(0.28);
d.unfocus(0.5);
await d.click('button.flist-row:has-text("Thanh toán dịch vụ trong app")', { after: 0.5 });
await d.click('a.vrow-link[href="#/flows/PAY_INAPP/4"]', { after: 0.5 });
d.say3('c2');
await d.focus('.react-flow__node:has-text("Chấm gian lận")', { s: 1.5, dur: 0.7 });
await d.click('.react-flow__node:has-text("Chấm gian lận")', { after: 0.4 });
{
  const grid = d.page.locator('main div, main section').filter({ has: d.page.getByText(/vị trí trong luồng/i) }).filter({ has: d.page.getByText(/phụ trách/i) }).last();
  const g = await d.box(grid);
  d.unfocus(0.5);
  await d.scrollTo(g.y - 170, 0.9);
  await d.focus(grid, { maxS: 1.3 });
}
await d.waitVo(0.2);
await d.run(1.8);
d.unfocus(0.6);
await d.scrollTo(0, 0.9);
d.say3('c3');
await d.focus('.react-flow', { s: 1.12, spot: false });
await d.waitVo(0.28);
d.say3('c5');
await d.click(d.page.locator('aside a, nav a').filter({ hasText: /^Service$/ }).first(), { after: 0.4 });
await d.focus('main .card >> nth=0', { maxS: 1.3 });
await d.waitVo(0.24);
d.unfocus(0.4);
d.say3('c4');
await d.click(d.page.locator('aside a, nav a').filter({ hasText: /^Team$/ }).first(), { after: 0.5 });
await d.focus('main .card >> nth=0', { maxS: 1.3 });
await d.waitVo(0.24);
d.unfocus(0.5);

// ---------- Outro ----------
d.card(OUTRO); d.sfx.push({ type: 'whoosh', t: d.t }); d.tw(d.S.card, 'a', 1, 0.7); d.tw(d.S.cur, 'a', 0, 0.4);
await d.run(0.2);
d.say3('e1', { eb: '' }); await d.waitVo(0.28);
d.say3('e2'); await d.waitVo(0.64);

console.log(JSON.stringify(await d.finish()));
