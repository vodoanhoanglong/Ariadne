/* Ariadne demo UI. Vanilla JS, không build step. Mọi chuỗi từ sự kiện đều đi qua esc() trước khi vào DOM. */
(function () {
  'use strict';

  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const api = async (path, opts) => {
    const r = await fetch(path, opts);
    const body = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(body.error || `HTTP ${r.status}`);
    return body;
  };
  const tz = { timeZone: 'Asia/Ho_Chi_Minh' };
  const hms = (iso) => (iso ? new Date(iso).toLocaleTimeString('vi-VN', { ...tz, hour12: false }) : '—');
  const dt = (iso) => (iso ? new Date(iso).toLocaleString('vi-VN', { ...tz, hour12: false, day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '—');
  const dur = (ms) => (ms === null || ms === undefined ? '—' : ms < 1000 ? `${ms}ms` : ms < 60000 ? `${(Math.round(ms / 100) / 10).toLocaleString('vi-VN')}s` : ms % 60000 === 0 ? `${ms / 60000} phút` : `${Math.floor(ms / 60000)}p${String(Math.round((ms % 60000) / 1000)).padStart(2, '0')}s`);
  const vnd = (n) => (typeof n === 'number' ? n.toLocaleString('vi-VN') + 'đ' : '');
  const ST = { ok: 'Xong', fail: 'Lỗi', pend: 'Đang xử lý', unk: 'Chưa rõ', skip: 'Chưa chạy', wait: 'Chưa tới' };
  const MODE = { BLOCK: 'Chặn', FALLBACK: 'Có dự phòng', SOFT: 'Không chặn', ASYNC: 'Sau GD', UNKNOWN: 'Chưa khai báo' };
  const SIDE = { CUSTOMER: 'Lỗi phía khách', PARTNER: 'Phía đối tác', SYSTEM: 'Lỗi hệ thống', DEPENDENCY: 'Phụ thuộc không chặn', NONE: 'Không có lỗi' };
  const MONEY_CLS = { MOVED: 'neutral', NOT_MOVED: 'neutral', MAYBE: 'unk' };
  const pillCls = (st) => (st === 'running' ? 'running' : st);

  let config = { llm: false };
  let current = null; // { journey, agent, sel }

  function toast(msg) {
    const t = document.createElement('div');
    t.className = 'toast';
    t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(() => t.remove(), 1800);
  }

  async function copy(text, btn) {
    try {
      await navigator.clipboard.writeText(text);
      toast('Đã chép');
    } catch {
      const pre = btn.closest('.draft')?.querySelector('pre');
      if (pre) { const r = document.createRange(); r.selectNodeContents(pre); const s = getSelection(); s.removeAllRanges(); s.addRange(r); }
      toast('Đã chọn sẵn, nhấn Ctrl+C');
    }
  }

  /* ---------------- điều hướng ---------------- */
  const VIEWS = ['tra-cuu', 'tong-quan', 'danh-muc', 'ban-do'];
  let ovTimer = null;
  function show(view) {
    if (!VIEWS.includes(view)) view = 'tra-cuu';
    for (const v of VIEWS) $('#' + v).hidden = v !== view;
    for (const a of $$('nav.views a')) a.setAttribute('aria-current', a.dataset.view === view ? 'page' : 'false');
    clearInterval(ovTimer);
    if (view === 'tong-quan') { loadOverview(); ovTimer = setInterval(loadOverview, 10000); }
    if (view === 'danh-muc') loadFlows();
    if (view === 'ban-do') loadMap();
  }
  window.addEventListener('hashchange', () => show(location.hash.slice(1)));

  /* ---------------- tra cứu ---------------- */
  async function loadScenarios() {
    const list = await api('/api/scenarios');
    $('#scenList').innerHTML = list.map((s) => `
      <div class="sc">
        <div class="h"><span class="n">${s.id}</span><span class="t">${esc(s.title)}</span></div>
        <div class="q">${esc(s.ticket)}</div>
        <div class="row">
          ${s.query ? `<button class="btn sm" type="button" data-sq="${esc(s.query)}">Tra ${esc(s.query)}</button>` : `<button class="btn sm" type="button" data-view-go="${esc(s.view)}">Mở Tổng quan</button>`}
          <button class="btn sm ghost" type="button" data-replay="${s.id}" title="Sinh lại sự kiện của ca này với thời gian hiện tại">↻ Phát lại</button>
        </div>
      </div>`).join('');
  }

  $('#scenList').addEventListener('click', async (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.sq) { $('#q').value = b.dataset.sq; search(); }
    if (b.dataset.viewGo) location.hash = b.dataset.viewGo;
    if (b.dataset.replay) {
      b.disabled = true;
      try {
        const r = await api(`/api/scenarios/${b.dataset.replay}/replay`, { method: 'POST' });
        toast(`Đã phát lại ca ${r.scenario.id}`);
        await new Promise((res) => setTimeout(res, 600));
        if (r.scenario.query) { $('#q').value = r.scenario.query; search(); } else location.hash = r.scenario.view;
      } catch (err) { toast(err.message); }
      b.disabled = false;
    }
  });

  $('#searchForm').addEventListener('submit', (e) => { e.preventDefault(); search(); });

  async function search(openId) {
    const q = $('#q').value.trim();
    if (!q) return;
    const range = $('#range').value;
    setUrl({ q, j: null });
    $('#results').innerHTML = '<div class="muted small">Đang tra…</div>';
    try {
      const r = await api(`/api/search?q=${encodeURIComponent(q)}&range=${range}`);
      renderResults(r);
      const bad = r.results.find((x) => x.status !== 'ok' || x.breakAt);
      const pick = openId && r.results.find((x) => x.id === openId) ? openId : r.results.length === 1 ? r.results[0].id : r.results.length > 1 && r.by === 'phone' ? (bad || r.results[0]).id : null;
      if (pick) openJourney(pick, { scroll: !!openId });
      else $('#journey').innerHTML = '';
    } catch (err) {
      $('#results').innerHTML = `<div class="empty">${esc(err.message)}</div>`;
      $('#journey').innerHTML = '';
    }
  }

  function renderResults(r) {
    if (!r.results.length) {
      $('#results').innerHTML = `<div class="empty">Không thấy hành trình nào cho <b>${esc(r.q)}</b> trong khoảng đã chọn. Thử mở rộng thời gian hoặc dùng mã khác.</div>`;
      $('#journey').innerHTML = '';
      return;
    }
    const head = `<div class="small muted">${r.results.length} hành trình · tra theo ${r.by === 'phone' ? 'SĐT (đã băm)' : 'định danh'}</div>`;
    $('#results').innerHTML = head + r.results.map((x) => `
      <button class="res" type="button" data-open="${esc(x.id)}">
        <span class="l1">${esc(x.flowName)}${x.amount ? ` · ${vnd(x.amount)}` : ''}</span>
        <span class="pills"><span class="pill solid ${pillCls(x.status)}">${esc(x.statusLabel)}</span></span>
        <span class="l2">${dt(x.startedAt)} · ${dur(x.durationMs)}${x.breakAt ? ` · dừng ở ${esc(x.breakAt)}${x.breakCode ? ` (${esc(x.breakCode)})` : ''}` : ''}${x.links ? ' · có luồng nối' : ''}<br><span class="mono">${esc(x.keys)}</span></span>
      </button>`).join('');
  }

  $('#results').addEventListener('click', (e) => {
    const b = e.target.closest('[data-open]');
    if (b) openJourney(b.dataset.open);
  });

  async function openJourney(id, opts = {}) {
    try {
      const r = await api(`/api/journeys/${encodeURIComponent(id)}`);
      current = { journey: r.journey, agent: r.agent, sel: r.journey.focusIndex };
      for (const b of $$('.res')) b.setAttribute('aria-current', b.dataset.open === id ? 'true' : 'false');
      setUrl({ j: id });
      renderJourney();
      if (opts.scroll !== false) $('#journey').scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (err) {
      $('#journey').innerHTML = `<div class="empty">${esc(err.message)}</div>`;
    }
  }

  function setUrl(p) {
    const u = new URL(location.href);
    for (const [k, v] of Object.entries(p)) { if (v) u.searchParams.set(k, v); else u.searchParams.delete(k); }
    history.replaceState(null, '', u);
  }

  function dimsText(j) {
    const d = j.dims || {};
    const parts = [];
    for (const [k, v] of Object.entries(d)) parts.push(`${k} ${v}`);
    return parts.join(' · ');
  }

  function renderJourney() {
    const { journey: j } = current;
    const keys = Object.entries(j.keys).filter(([k]) => k !== 'cmdId').map(([k, v]) => `${k === 'tid' ? 'TID' : k} ${v.join(', ')}`).join(' · ');
    const src = Object.entries(j.sources).map(([k, v]) => `${k === 'SDK' ? 'SDK' : 'adapter log'} ${v}`).join(', ');
    $('#journey').innerHTML = `
      <div class="journey">
        <div class="jh">
          <div style="min-width:0">
            <div class="ttl">${esc(j.flowName)}${j.attrs.amount ? ` · ${vnd(j.attrs.amount)}` : ''}${j.attrs.merchant ? ` · ${esc(j.attrs.merchant)}` : ''}</div>
            <div class="meta">${esc(j.flowCode)} v${esc(j.flowVersion)} · ${esc(dimsText(j))} · ${dt(j.startedAt)} · ${dur(j.durationMs)} · ${j.eventCount} sự kiện (${esc(src)})</div>
            <div class="keys">${esc(keys)}</div>
          </div>
          <div class="pills">
            <span class="pill solid ${pillCls(j.status)}">${esc(j.statusLabel)}</span>
            <span class="pill ${MONEY_CLS[j.money.state] || 'neutral'}">${esc(j.money.label)}</span>
          </div>
        </div>
        ${j.links.length ? `<div class="links"><span class="muted">Luồng nối:</span>${j.links.map((l) => `<button type="button" data-link="${esc(l.id)}">${esc(l.label)} · ${esc(l.statusLabel)} →</button> <span class="small muted">${esc(l.via)}</span>`).join('')}</div>` : ''}
        <div class="rail-wrap"><div class="rail" role="group" aria-label="Các trạm">${j.stations.map(railItem).join('')}</div></div>
        <div class="jbody">
          <div class="sd" id="sd"></div>
          <div class="ai" id="ai"></div>
        </div>
      </div>`;
    renderDetail();
    renderAgent();
    $('#journey .rail').addEventListener('click', (e) => {
      const b = e.target.closest('.stn');
      if (!b) return;
      current.sel = Number(b.dataset.i);
      for (const x of $$('#journey .stn')) x.setAttribute('aria-pressed', x === b ? 'true' : 'false');
      renderDetail();
    });
    const lk = $('#journey .links');
    if (lk) lk.addEventListener('click', (e) => { const b = e.target.closest('[data-link]'); if (b) openJourney(b.dataset.link); });
  }

  function railItem(s, i) {
    const bad = s.calls.filter((c) => c.status === 'fail' && c.mode === 'BLOCK').length;
    const soft = s.calls.filter((c) => c.status === 'fail' && c.mode !== 'BLOCK').length;
    const cc = s.calls.length
      ? `<span class="cc ${bad ? 'bad' : soft ? 'soft' : ''}">${s.calls.length} lời gọi${bad ? ` · ${bad} lỗi` : soft ? ` · ${soft} lỗi phụ` : ''}</span>`
      : '';
    const tm = s.st === 'skip' || s.st === 'wait' ? ST[s.st] : s.attempts > 1 ? `${dur(s.ms)} · ${s.attempts} lần` : dur(s.ms);
    return `<button type="button" class="stn" data-i="${i}" data-st="${esc(s.st)}" data-resolved="${s.resolved ? 1 : 0}" aria-pressed="${i === current.sel}">
      <span class="dot"></span><b>${esc(s.title)}</b><span class="sb">${esc(s.sub)}</span><span class="tm">${esc(tm)}</span>${cc}${s.source === 'ADAPTER_LOG' ? '<span class="src">adapter log</span>' : ''}</button>`;
  }

  function renderDetail() {
    const s = current.journey.stations[current.sel];
    const err = s.error;
    let box = '';
    if (s.resolved) {
      box = `<div class="box unk"><b class="k">${esc(err?.code || '')} · ${esc(err?.name || 'Chưa rõ')}</b>${esc(err?.meaning || '')}. Ariadne đối chiếu: <b>${esc(s.resolved.byTitle)}</b> đã ghi nhận thành công lúc ${hms(s.resolved.at)}, trễ ${dur(s.resolved.lagMs)}. Tiền đã đi, không retry.</div>`;
    } else if (err) {
      box = `<div class="box ${esc(s.st)}"><b class="k">${esc(err.code)} · ${esc(err.name)}</b>${esc(err.meaning)}${err.message ? `: ${esc(err.message)}` : ''}.
        <div class="meta">${esc(SIDE[err.side] || err.side)} · Tiền đã đi: ${err.moneyMoved === 'YES' ? 'có' : err.moneyMoved === 'MAYBE' ? 'có thể' : 'chưa'} · Xử lý: ${esc(s.owner.name)}</div>
        ${err.action ? `<div style="margin-top:4px">${esc(err.action)}</div>` : ''}</div>`;
    } else if (s.st === 'unk' || s.st === 'skip' || s.st === 'wait') {
      box = s.note ? `<div class="box ${s.st === 'unk' ? 'unk' : ''}">${esc(s.note)}</div>` : '';
    }
    const soft = s.softIssues.map((c) => `<div class="box soft"><b class="k">Lỗi phụ thuộc không chặn · ${esc(c.team.name)}</b>${esc(c.purpose)} (${esc(c.target)}) ${c.error ? `trả ${esc(c.error.code)}: ${esc(c.error.meaning)}` : 'lỗi'}. Luồng vẫn chạy: ${esc(c.note || c.effect || 'bỏ qua bước này')}.</div>`).join('');
    const calls = s.calls.length ? `
      <div class="table-wrap"><table>
        <tr><th>Gọi tới</th><th>Để làm gì</th><th>Kiểu</th><th>Kết quả</th><th class="num">Thời gian</th><th>Team</th></tr>
        ${s.calls.map((c) => `<tr>
          <td><b>${esc(c.label)}</b><span class="cn mono">${esc(c.target)}${c.op ? '.' + esc(c.op) : ''}${c.inCatalog ? '' : ' · chưa có trong danh mục'}</span></td>
          <td>${esc(c.purpose)}${c.effect ? `<span class="cn">Khi lỗi: ${esc(c.effect)}</span>` : ''}</td>
          <td><span class="mode ${esc(c.mode)}">${esc(MODE[c.mode] || c.mode)}</span></td>
          <td><span class="st-txt ${esc(c.status)}">${esc(ST[c.status] || c.status)}</span>${c.error ? `<span class="ce">${esc(c.error.code)} · ${esc(c.error.meaning)}</span>` : ''}${c.note ? `<span class="cn">${esc(c.note)}</span>` : ''}</td>
          <td class="num">${c.ms !== null && c.ms !== undefined ? dur(c.ms) : '—'}</td>
          <td class="small">${esc(c.team.name)}</td></tr>`).join('')}
      </table></div>` : '<div class="small muted">Trạm này không gọi BE phụ thuộc nào.</div>';
    const kio = (list) => (list.length ? list.map((x) => `${x.k} ${x.v}`).join(' · ') : '—');
    $('#sd').innerHTML = `
      <div class="sh"><h3>${esc(s.title)} · ${esc(s.sub)}</h3><span class="pill ${esc(s.st)}">${esc(ST[s.st] || s.st)}</span></div>
      <div class="team">Service <b>${esc(s.serviceLabel)}</b> · Team <b>${esc(s.team.name)}</b> · ${esc(s.team.contact)} · PIC ${esc(s.team.pic)}</div>
      ${s.purpose ? `<p>${esc(s.purpose)}${s.eventNote ? ` <span class="muted">${esc(s.eventNote)}</span>` : ''}</p>` : s.eventNote ? `<p>${esc(s.eventNote)}</p>` : ''}
      ${box}${soft}
      ${calls}
      <div class="facts">
        <div><span>Định danh vào</span><b>${esc(kio(s.keysIn))}</b></div>
        <div><span>Định danh ra</span><b>${esc(kio(s.keysOut))}</b></div>
        <div><span>Nguồn sự kiện</span><b>${s.source ? esc(s.source === 'SDK' ? 'SDK' : 'Adapter đọc log') : '—'}</b></div>
        <div><span>Bắt đầu</span><b>${hms(s.startedAt)}</b></div>
        <div><span>Kết thúc</span><b>${hms(s.endedAt)}</b></div>
        <div><span>SLA</span><b>${s.slaMs ? dur(s.slaMs) + (s.overSla ? ' · vượt' : '') : '—'}${s.attempts > 1 ? ` · ${s.attempts} lần` : ''}</b></div>
      </div>`;
  }

  function renderAgent() {
    const a = current.agent;
    const owner = a.owner ? `${a.owner.name} · ${a.owner.contact}` : null;
    const draft = (title, text, id) => (text ? `<div class="draft"><div class="dh"><span>${esc(title)}</span><button class="btn sm ghost" type="button" data-copy="${id}">Chép</button></div><pre id="${id}">${esc(text)}</pre></div>` : '');
    $('#ai').innerHTML = `
      <div class="lbl"><span>Agent · ${a.engine === 'claude' ? 'Claude' : 'luật'}${a.llm && !a.llm.ok ? ` · ${esc(a.llm.reason)}` : ''}</span>
        ${config.llm ? `<button class="btn sm ghost" type="button" id="llmBtn">${a.engine === 'claude' ? 'Viết lại' : 'Viết lại bằng Claude'}</button>` : ''}</div>
      <div class="head">${esc(a.headline)}</div>
      <div class="chips">
        <span class="chip">${esc(a.sideLabel)}</span>
        ${owner ? `<span class="chip">Xử lý: ${esc(owner)}</span>` : ''}
        <span class="chip">${esc(a.money.label)}</span>
        <span class="chip ${a.needsDev ? '' : 'good'}">${a.needsDev ? 'Cần team kỹ thuật' : 'CSKH tự đóng được'}</span>
      </div>
      <p>${esc(a.summary)}</p>
      ${a.notes.length ? `<ul>${a.notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}
      ${draft(owner ? `Tin nhắn cho ${a.owner.name}` : 'Tin nhắn cho team', a.teamMessage, 'dTeam')}
      ${draft('Trả lời CSKH', a.cskhReply, 'dCskh')}
      <div class="small muted">Agent chỉ đề xuất. Người tra đọc lại rồi tự gửi.</div>`;
    $('#ai').addEventListener('click', onAgentClick, { once: true });
  }

  async function onAgentClick(e) {
    const b = e.target.closest('button');
    if (b?.dataset.copy) copy($('#' + b.dataset.copy).textContent, b);
    if (b?.id === 'llmBtn') {
      b.disabled = true;
      b.textContent = 'Claude đang viết…';
      try {
        current.agent = await api(`/api/journeys/${current.journey.id}/agent`, { method: 'POST' });
      } catch (err) { toast(err.message); }
      renderAgent();
      return;
    }
    $('#ai').addEventListener('click', onAgentClick, { once: true });
  }

  /* ---------------- tổng quan ---------------- */
  async function loadOverview() {
    let o;
    try { o = await api('/api/overview'); } catch (err) { $('#kpis').innerHTML = `<div class="empty">${esc(err.message)}</div>`; return; }
    $('#ovTime').textContent = `Cập nhật ${hms(new Date(o.now).toISOString())} · tự làm mới 10 giây`;
    const t = o.totals;
    const failCus = o.flows.reduce((a, f) => a + f.failCustomer, 0);
    const pct = (n) => (t.total ? Math.round((n / t.total) * 1000) / 10 : 0);
    $('#kpis').innerHTML = `
      <div class="kpi"><span>Hành trình</span><b>${t.total}</b><small>${Object.keys(o.ingest.bySource).length} nguồn sự kiện</small></div>
      <div class="kpi ok"><span>Thành công</span><b>${pct(t.ok || 0)}%</b><small>${t.ok || 0} hành trình</small></div>
      <div class="kpi pend"><span>Đang xử lý</span><b>${t.pend || 0}</b><small>tiền đã đi, chờ đối tác</small></div>
      <div class="kpi fail"><span>Không thành công</span><b>${t.fail || 0}</b><small>${failCus} do phía khách</small></div>
      <div class="kpi unk"><span>Chưa rõ</span><b>${(t.unk || 0) + (t.running || 0)}</b><small>thiếu sự kiện hoặc đang chạy</small></div>`;
    $('#alerts').innerHTML = o.alerts.length ? o.alerts.map((a) => `
      <div class="alert ${esc(a.severity)}">
        <div class="at">${esc(a.title)}</div>
        <div class="row"><span class="pill ${a.kind === 'pend' ? 'pend' : 'fail'}">${a.kind === 'pend' ? 'Pending' : 'Lỗi'}${a.errorCode ? ` · ${esc(a.errorCode)} ${esc(a.errorName || '')}` : ''}</span>
          <span>${esc(a.flowName)}</span><span class="muted">từ ${hms(new Date(a.first).toISOString())} đến ${hms(new Date(a.last).toISOString())}</span></div>
        <div>${esc(a.hint)}</div>
        <div class="row"><b>Báo: ${esc(a.team.name)} · ${esc(a.team.contact)}</b>
          <button class="btn sm ghost" type="button" data-open-j="${esc(a.sample[0])}">Mở một ca</button></div>
      </div>`).join('') : '<div class="empty">Không có cảnh báo trong 15 phút qua.</div>';
    $('#flowTable').innerHTML = `<tr><th>Luồng</th><th class="num">Hành trình</th><th class="num">Thành công</th><th class="num">Có cảnh báo</th><th class="num">Đang xử lý</th><th class="num">Không thành công</th><th style="width:22%">Tỷ lệ</th></tr>` + o.flows.slice().sort((a, b) => (a.level === b.level ? b.total - a.total : a.level === 'detailed' ? -1 : 1)).map((f) => {
      const w = (n) => (f.total ? (n / f.total) * 100 : 0);
      return `<tr><td><b>${esc(f.name)}</b> <span class="small muted mono">${esc(f.flowCode)}</span>${f.level === 'catalog' ? ' <span class="small muted">· mới ở mức danh mục</span>' : ''}</td>
        <td class="num">${f.total}</td><td class="num">${f.ok}</td><td class="num">${f.okWarn}</td><td class="num">${f.pend}</td><td class="num">${f.fail}${f.failCustomer ? ` <span class="small muted">(${f.failCustomer} phía khách)</span>` : ''}</td>
        <td>${f.total ? `<div class="bar"><i class="ok" style="width:${w(f.ok)}%"></i><i class="pend" style="width:${w(f.pend)}%"></i><i class="fail" style="width:${w(f.fail)}%"></i><i class="unk" style="width:${w(f.unk + f.running)}%"></i></div>` : '<span class="small muted">—</span>'}</td></tr>`;
    }).join('');
    $('#breakTable').innerHTML = `<tr><th class="num">Số ca</th><th>Trạm</th><th>Lỗi</th><th>Xử lý</th></tr>` + (o.breaks.map((b) => `
      <tr class="click" data-open-j="${esc(b.sample)}"><td class="num">${b.count}</td><td>${esc(b.stationTitle)}<span class="cn mono">${esc(b.flowCode)}</span></td>
      <td><span class="st-txt ${esc(b.st)}">${esc(b.errorCode || ST[b.st])}</span><span class="cn">${esc(b.errorName || '')}${b.side ? ` · ${esc(SIDE[b.side])}` : ''}</span></td><td class="small">${b.side === 'CUSTOMER' ? 'CSKH tự trả lời' : esc(b.team.name)}</td></tr>`).join('') || '<tr><td colspan="4" class="muted">Không có</td></tr>');
    $('#softTable').innerHTML = `<tr><th class="num">Số ca</th><th>Lời gọi</th><th>Ảnh hưởng</th><th>Team</th></tr>` + (o.softDeps.map((x) => `
      <tr class="click" data-open-j="${esc(x.sample)}"><td class="num">${x.count}</td><td>${esc(x.from)} → <b>${esc(x.target)}</b><span class="cn">${esc(x.purpose)} · ${esc(x.errorCode || '')}</span></td><td class="small">${esc(x.effect || '')}</td><td class="small">${esc(x.team.name)}</td></tr>`).join('') || '<tr><td colspan="4" class="muted">Không có</td></tr>');
    $('#driftTable').innerHTML = `<tr><th>Loại</th><th>Phát hiện</th><th class="num">Số lần</th></tr>` + (o.drift.map((d) => `
      <tr><td>${d.kind === 'call' ? 'Lời gọi mới' : d.kind === 'station' ? 'Trạm mới' : 'Luồng mới'}</td><td class="mono small">${esc(d.flowCode)}: ${esc(d.from)} → ${esc(d.to)}</td><td class="num">${d.count}</td></tr>`).join('') || '<tr><td colspan="3" class="muted">Danh mục khớp với sự kiện</td></tr>');
    const ing = o.ingest;
    $('#ingest').innerHTML = `
      <div class="table-wrap"><table>
        <tr><th>Nguồn</th><th class="num">Sự kiện</th></tr>
        ${Object.entries(ing.bySource).map(([k, v]) => `<tr><td>${k === 'SDK' ? 'SDK (service đã tích hợp)' : 'Adapter đọc log (chưa tích hợp)'}</td><td class="num">${v}</td></tr>`).join('')}
        <tr><td>Bỏ vì trùng eventId</td><td class="num">${ing.duplicates}</td></tr>
        <tr><td>Sai chuẩn, vào DLQ</td><td class="num">${ing.dlqTotal}</td></tr>
      </table></div>
      <div class="small muted" style="margin-top:8px">Adapter: ${o.adapters.rules.map((r) => `<span class="mono">${esc(r.file)}</span> → ${esc(r.station)}`).join(' · ')}</div>
      ${ing.dlq.length ? `<div class="small" style="margin-top:8px"><b>DLQ gần nhất:</b> ${ing.dlq.slice(0, 3).map((d) => `${esc(d.event?.service || '?')}.${esc(d.event?.stationCode || '?')}: ${esc(d.errors.join(', '))}`).join(' · ')}</div>` : ''}`;
  }

  $('#tong-quan').addEventListener('click', (e) => {
    const el = e.target.closest('[data-open-j]');
    if (!el) return;
    const id = el.dataset.openJ;
    location.hash = 'tra-cuu';
    $('#q').value = id;
    search(id);
  });

  /* ---------------- danh mục ---------------- */
  let flows = null;
  let flowSel = 'PAY_INAPP';
  async function loadFlows() {
    if (!flows) flows = (await api('/api/flows')).sort((a, b) => (a.level === b.level ? 0 : a.level === 'detailed' ? -1 : 1));
    $('#flowList').innerHTML = flows.map((f) => `<button type="button" data-flow="${esc(f.flowCode)}" aria-current="${f.flowCode === flowSel}">
      <span class="lv ${esc(f.level)}">${f.level === 'detailed' ? 'Chi tiết · có demo' : 'Mức danh mục'}</span>
      <span class="fn">${esc(f.name)}</span><span class="fc">${esc(f.flowCode)} · ${f.stations} trạm · ${esc(f.owner.name)}</span></button>`).join('');
    loadFlow(flowSel);
  }
  $('#flowList').addEventListener('click', (e) => {
    const b = e.target.closest('[data-flow]');
    if (!b) return;
    flowSel = b.dataset.flow;
    for (const x of $$('#flowList button')) x.setAttribute('aria-current', x === b ? 'true' : 'false');
    loadFlow(flowSel);
  });

  async function loadFlow(code) {
    const r = await api(`/api/flows/${code}`);
    const f = r.flow;
    const team = (id) => r.teams[id] || { name: id || '—', contact: '' };
    const brk = {};
    for (const b of r.breaks) brk[b.station] = (brk[b.station] || 0) + b.count;
    const when = (w) => (w ? Object.entries(w).map(([k, v]) => `${k} ∈ ${v.join(', ')}`).join('; ') : '');
    const card = (s) => `
      <div class="sc2 ${s.moneyMoved ? 'money' : ''}">
        <div class="sl">
          <div class="o">${esc(s.order)} · ${esc(s.code)}</div>
          <div class="tt">${esc(s.title)} · ${esc(s.sub)}</div>
          <div class="svc">${esc(r.services[s.service]?.label || s.service)} · <b>${esc(team(s.team).name)}</b> ${esc(team(s.team).contact)}</div>
          <div class="tags">
            ${s.when ? `<span class="tag">khi ${esc(when(s.when))}</span>` : ''}
            ${s.optional ? '<span class="tag">chỉ khi xảy ra</span>' : ''}
            ${s.async ? '<span class="tag">bất đồng bộ</span>' : ''}
            ${s.source === 'ADAPTER_LOG' ? '<span class="tag adapter">đọc qua adapter log</span>' : ''}
            ${s.moneyMoved ? '<span class="tag money">tiền đi từ đây</span>' : ''}
            ${s.slaMs ? `<span class="tag">SLA ${dur(s.slaMs)}</span>` : ''}
            ${brk[s.code] ? `<span class="tag brk">${brk[s.code]} ca gãy / 60 phút</span>` : ''}
          </div>
          ${s.purpose ? `<div class="small">${esc(s.purpose)}</div>` : ''}
          ${(s.inputKeys?.length || s.outputKeys?.length) ? `<div class="kio">${s.inputKeys?.length ? `vào: ${esc(s.inputKeys.join(', '))}` : ''}${s.inputKeys?.length && s.outputKeys?.length ? ' · ' : ''}${s.outputKeys?.length ? `ra: ${esc(s.outputKeys.join(', '))}` : ''}</div>` : ''}
        </div>
        <div class="deps">${(s.dependencies || []).length ? s.dependencies.map((d) => `<div class="dep"><span class="mode ${esc(d.mode)}">${esc(MODE[d.mode])}</span><div><span class="dt">${esc(r.services[d.target]?.label || d.target)}</span> <span class="muted">· ${esc(d.purpose)}</span>${d.effect ? `<div class="small muted">Lỗi thì: ${esc(d.effect)}</div>` : ''}${d.when ? `<div class="small muted">Chỉ khi ${esc(when(d.when))}</div>` : ''}</div></div>`).join('') : '<div class="small muted">Không gọi BE phụ thuộc.</div>'}</div>
      </div>`;
    const groups = [];
    for (const s of f.stations) {
      const g = groups.at(-1);
      if (g && g[0].order === s.order) g.push(s); else groups.push([s]);
    }
    const cards = groups.map((g, i) => `${i ? '<div class="spine">↓</div>' : ''}<div class="alt">${g.map(card).join('<div class="or">hoặc</div>')}</div>`).join('');
    const errs = Object.values(r.errors);
    $('#flowDetail').innerHTML = `
      <div style="display:grid;gap:14px">
        <div>
          <div class="lv ${esc(f.level)}">${f.level === 'detailed' ? 'Định nghĩa chi tiết' : 'Mức danh mục, chưa có dữ liệu demo'}</div>
          <h2>${esc(f.name)} <span class="mono muted" style="font-size:13px">${esc(f.flowCode)} v${esc(f.version)}</span></h2>
          <p class="sub">${esc(f.summary)} Sở hữu: <b>${esc(r.owner.name)}</b> ${esc(r.owner.contact)}.</p>
          <div class="dims">${Object.entries(f.dimensions || {}).map(([k, v]) => `<span><b>${esc(k)}</b>: ${esc(v.join(' · '))}</span>`).join('')}</div>
          ${f.breakpoints ? `<p class="small" style="margin-top:8px"><b style="color:var(--risk)">Hay gãy:</b> ${esc(f.breakpoints)}</p>` : ''}
          ${(f.links || []).length ? `<p class="small" style="margin-top:6px">Nối với: ${f.links.map((l) => `<b>${esc(l.label)}</b> (${esc(l.flowCode)}, ${esc(l.from)} → ${esc(l.to)})`).join(' · ')}</p>` : ''}
          ${r.stats && r.stats.total ? `<p class="small muted">60 phút qua: ${r.stats.total} hành trình, ${r.stats.ok} thành công, ${r.stats.pend} đang xử lý, ${r.stats.fail} không thành công.</p>` : ''}
        </div>
        <div class="chain">${cards}</div>
        ${errs.length ? `<div><h3>Mã lỗi đã khai báo</h3><div class="table-wrap"><table><tr><th>Mã</th><th>Nghĩa</th><th>Phía</th><th>Tiền đã đi</th><th>Xử lý</th></tr>${errs.map((e) => `<tr><td class="mono">${esc(e.code)}<span class="cn">${esc(e.name)}</span></td><td>${esc(e.meaning)}</td><td class="small">${esc(SIDE[e.side])}</td><td class="small">${e.moneyMoved === 'YES' ? 'Có' : e.moneyMoved === 'MAYBE' ? 'Có thể' : 'Chưa'}</td><td class="small">${esc(e.action)}</td></tr>`).join('')}</table></div></div>` : ''}
        <details><summary class="small" style="cursor:pointer">Xem định nghĩa JSON (catalog/flows/${esc(f.flowCode)}.json)</summary><pre class="json">${esc(JSON.stringify(f, null, 2))}</pre></details>
      </div>`;
  }

  /* ---------------- bản đồ ---------------- */
  let mapLoaded = false;
  async function loadMap() {
    if (mapLoaded) return;
    const r = await fetch('/context-map.svg');
    $('#ctxMap').innerHTML = await r.text();
    mapLoaded = true;
  }

  /* ---------------- giao diện sáng tối ---------------- */
  $('#themeBtn').addEventListener('click', () => {
    const root = document.documentElement;
    const dark = root.dataset.theme ? root.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
    root.dataset.theme = dark ? 'light' : 'dark';
    try { localStorage.setItem('ariadne-theme', root.dataset.theme); } catch { /* bỏ qua */ }
  });
  try { const t = localStorage.getItem('ariadne-theme'); if (t) document.documentElement.dataset.theme = t; } catch { /* bỏ qua */ }

  /* ---------------- khởi động ---------------- */
  (async function init() {
    try { config = await api('/api/config'); } catch { /* chạy tiếp với mặc định */ }
    $('#verTag').textContent = `v${config.version || ''}${config.llm ? ' · Claude bật' : ''}`;
    if (config.live) $('#liveTag').innerHTML = '<span class="live-dot"></span>dữ liệu giả lập đang chạy';
    await loadScenarios().catch(() => {});
    const u = new URL(location.href);
    const q = u.searchParams.get('q');
    const j = u.searchParams.get('j');
    show(location.hash.slice(1));
    if (q) { $('#q').value = q; search(j); } else if (j) { $('#q').value = j; search(j); }
  })();
})();
