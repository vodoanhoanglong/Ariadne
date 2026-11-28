import { relatedAlert } from './insights.js';

/**
 * Agent tóm tắt ca. Mặc định chạy bằng luật trên dữ liệu đã chuẩn hóa (không cần mạng).
 * Khi bật ARIADNE_LLM=on, Claude viết lại tóm tắt và tin nhắn dựa trên đúng các dữ kiện đó.
 * Agent chỉ đề xuất: người tra duyệt rồi mới gửi.
 */

export const SIDE_LABEL = {
  CUSTOMER: 'Lỗi phía khách',
  PARTNER: 'Phía đối tác',
  SYSTEM: 'Lỗi hệ thống',
  DEPENDENCY: 'Phụ thuộc không chặn',
  NONE: 'Không có lỗi',
};

const vnd = (n) => (typeof n === 'number' ? n.toLocaleString('vi-VN') + 'đ' : null);
const hhmmss = (iso) => (iso ? iso.slice(11, 19) : '');
const sec = (ms) => (ms === null || ms === undefined ? '' : ms < 1000 ? `${ms}ms` : `${(Math.round(ms / 100) / 10).toLocaleString('vi-VN')} giây`);
const PROPER = /^(Gift|Core|SOF|NAPAS|Payment|Kindle|Risk|Fee|Túi|Ví|MoMo|BE|CDP|Compass)\b/;
const lower1 = (s) => (!s || PROPER.test(s) ? s : s.charAt(0).toLowerCase() + s.slice(1));
const stripDot = (s) => (s ? s.replace(/[.\s]+$/, '') : s);

const KEY_ORDER = ['tid', 'purchaseId', 'cartId', 'requestId', 'napasRef', 'parent', 'cbTid', 'partnerRef', 'itemId', 'cmdId'];

export function keyLine(j, max = 4) {
  const out = [];
  for (const k of KEY_ORDER) if (j.keys[k]) out.push(`${k === 'tid' ? 'TID' : k} ${j.keys[k].join(', ')}`);
  return out.slice(0, max).join(' · ');
}

export function analyze(j, { alerts = [], baseUrl = '' } = {}) {
  const s = j.breakIndex >= 0 ? j.stations[j.breakIndex] : null;
  const amount = vnd(j.attrs.amount);
  const what = `${j.flowName}${amount ? ` ${amount}` : ''}`;
  const rel = relatedAlert(j, alerts);
  const posted = j.stations.find((x) => x.moneyMoved && x.st === 'ok');
  const link = `${baseUrl}/?j=${j.id}`;
  let side = 'NONE';
  let owner = null;
  let headline;
  let summary;
  let cskh;
  const actions = [];
  const notes = [];

  if (j.status === 'ok' && !s) {
    headline = 'Giao dịch thành công';
    summary = `${what} thành công lúc ${hhmmss(j.endedAt)}, đi qua ${j.stations.length} trạm trong ${sec(j.durationMs)}. Không có lỗi hay cảnh báo.`;
    cskh = 'Giao dịch của bạn đã thành công. Bạn có thể xem chi tiết trong Lịch sử giao dịch.';
    actions.push({ kind: 'cskh', label: 'Soạn trả lời CSKH' }, { kind: 'close', label: 'Đóng ticket' });
  } else if (j.status === 'ok' && s?.resolved) {
    side = 'SYSTEM';
    owner = s.owner;
    headline = `${j.money.label}, trễ ${sec(s.resolved.lagMs)}`;
    const code = s.error ? `${s.error.code} (${lower1(s.error.meaning)})` : 'kết quả chưa rõ';
    summary = `${s.title} · ${s.sub} nhận ${code} lúc ${hhmmss(s.endedAt)}. `
      + `Ariadne đối chiếu trạm kế tiếp: ${s.resolved.byTitle} đã ghi nhận thành công lúc ${hhmmss(s.resolved.at)}, nên ${lower1(j.money.label)}, trễ ${sec(s.resolved.lagMs)} so với lúc gửi lệnh. `
      + 'Không trả bù, không retry: retry lúc này sẽ trả hai lần.';
    cskh = `${j.flowName} của bạn đã được ghi nhận${amount ? ` (${amount})` : ''}. Hệ thống xử lý chậm hơn bình thường nên thông báo đến trễ. Bạn vui lòng kiểm tra lại số dư.`;
    actions.push({ kind: 'cskh', label: 'Soạn trả lời CSKH' }, { kind: 'team', label: `Báo ${owner.name} về độ trễ` });
  } else if (j.status === 'ok' && s) {
    const c = s.softIssues[0];
    side = 'DEPENDENCY';
    owner = c.team;
    headline = 'Thành công, nhưng có phụ thuộc lỗi';
    summary = `${what} thành công, ${lower1(j.money.label)}. Ở trạm ${s.title} · ${s.sub}, lời gọi "${c.purpose}" tới ${c.target} lỗi${c.error ? ` ${c.error.code}: ${lower1(stripDot(c.error.meaning))}` : ''}. `
      + `Đây là phụ thuộc không chặn nên luồng vẫn chạy, kết quả: ${c.note ? lower1(stripDot(c.note)) : lower1(stripDot(c.effect || 'bỏ qua bước này'))}. `
      + `Thuộc team ${c.team.name}.`;
    cskh = 'Giao dịch của bạn đã thành công. Ưu đãi chưa được áp do lỗi hệ thống khuyến mãi tại thời điểm thanh toán. MoMo đã ghi nhận và sẽ phản hồi về việc bù ưu đãi theo thể lệ chương trình.';
    actions.push({ kind: 'team', label: `Báo ${c.team.name} (${c.team.contact})` }, { kind: 'cskh', label: 'Soạn trả lời CSKH' });
  } else if (s) {
    const e = s.error;
    side = e?.side || (s.st === 'unk' ? 'SYSTEM' : 'SYSTEM');
    owner = side === 'CUSTOMER' ? null : s.owner;
    const where = `${s.title} · ${s.sub}`;
    const errText = e ? `${lower1(stripDot(e.meaning))} (${e.code}${e.via ? `, ${s.calls.find((x) => x.error?.code === e.via.code)?.target || 'lời gọi phụ'} trả ${e.via.code}` : ''})` : lower1(stripDot(s.note || 'không rõ kết quả'));
    if (j.status === 'pend') {
      headline = `${j.money.label} · đang chờ đối tác`;
      const tries = s.attempt ? `Job pending đã truy vấn lại ${s.attempt}/${s.maxAttempts || '?'} lần, vẫn chưa có kết quả cuối. ` : '';
      const pendSt = j.stations.find((x) => x.code === 'PAYX_PENDING');
      const tries2 = !tries && pendSt?.attempt ? `Job pending đã truy vấn lại ${pendSt.attempt}/${pendSt.maxAttempts || '?'} lần. ` : '';
      summary = `${j.money.label}${posted ? ` lúc ${hhmmss(posted.endedAt)}` : ''}${j.keys.tid ? ` (TID ${j.keys.tid[0]})` : ''}. ${where}: ${errText}. ${tries}${tries2}${e?.action || ''}`;
      if (rel) summary += ` Có thêm ${rel.count - 1} giao dịch cùng ${rel.partner || 'trạm này'} đang pending trong 15 phút qua, nhiều khả năng sự cố ở phía đối tác.`;
      cskh = e?.cskh || 'Giao dịch đang được xử lý. Kết quả cuối có trong 24 giờ.';
      actions.push({ kind: 'team', label: `Gửi ${owner.name} (${owner.contact})` }, { kind: 'cskh', label: 'Soạn trả lời CSKH' });
      notes.push('Không hoàn tay khi job pending vẫn chạy.');
    } else if (side === 'CUSTOMER') {
      headline = 'Lỗi phía khách · không cần chuyển dev';
      summary = `${what} không thành công vì ${errText}. ${j.money.label}. Đây là lỗi phía tài khoản của khách, không phải sự cố hệ thống. ${e?.action || ''}`;
      cskh = e?.cskh || 'Giao dịch chưa thực hiện được do điều kiện tài khoản của bạn. Tiền chưa bị trừ.';
      actions.push({ kind: 'cskh', label: 'Soạn trả lời CSKH' }, { kind: 'close', label: 'Đóng ticket' });
    } else if (j.status === 'fail') {
      headline = `Gãy ở ${s.title} · ${j.money.label}`;
      summary = `${what} không thành công ở trạm ${where}: ${errText}. ${j.money.label}. Team xử lý: ${owner.name} (${owner.contact}). ${e?.action || ''}`;
      cskh = e?.cskh || 'Giao dịch chưa thực hiện được do lỗi hệ thống. Tiền chưa bị trừ, bạn vui lòng thử lại sau.';
      actions.push({ kind: 'team', label: `Gửi ${owner.name} (${owner.contact})` }, { kind: 'cskh', label: 'Soạn trả lời CSKH' });
    } else {
      headline = 'Chưa rõ kết quả';
      summary = `${what}: trạm ${where} ${errText}. ${j.money.label}. Cần ${owner.name} kiểm tra trước khi trả lời khách. ${e?.action || ''}`;
      cskh = 'Giao dịch của bạn đang được kiểm tra. MoMo sẽ phản hồi trong 24 giờ.';
      actions.push({ kind: 'team', label: `Gửi ${owner.name} (${owner.contact})` });
    }
    // Lỗi phụ không chặn trên cùng hành trình là chuyện riêng, nói rõ để không báo nhầm team.
    const extra = j.stations.flatMap((x) => x.softIssues.map((c) => ({ ...c, at: x })));
    if (extra.length) notes.push(`Riêng: ${extra[0].purpose} ở ${extra[0].at.title} lỗi${extra[0].error ? ` ${extra[0].error.code}` : ''}, thuộc team ${extra[0].team.name}.`);
  } else {
    headline = 'Đang chạy';
    summary = `${what} đang chạy, chưa có trạm lỗi.`;
    cskh = 'Giao dịch đang được xử lý.';
  }

  for (const l of j.links) notes.push(`Luồng nối: ${l.label} · ${l.statusLabel} (${l.via}).`);

  const teamMessage = owner && side !== 'CUSTOMER'
    ? [
      `[Ariadne] ${j.flowName} · ${j.statusLabel}`,
      `Team xử lý: ${owner.name} (${owner.contact})`,
      s ? `Trạm: ${s.title} · ${s.sub} (trạm của ${s.team.name})` : null,
      s?.error ? `Lỗi: ${s.error.code} ${s.error.name} · ${s.error.meaning}` : s?.softIssues?.[0] ? `Lời gọi lỗi: ${s.softIssues[0].target} · ${s.softIssues[0].error?.code || ''} ${s.softIssues[0].error?.meaning || ''}` : null,
      `Định danh: ${keyLine(j, 6)}`,
      `Thời điểm: ${j.startedAt.slice(0, 19).replace('T', ' ')}`,
      `Tiền: ${j.money.label}`,
      rel ? `Liên quan: ${rel.title}` : null,
      `Đề nghị: ${s?.resolved ? `Đã đối chiếu: ${s.resolved.byTitle} ghi nhận thành công. Không trả bù, không retry. ${owner.name} kiểm độ trễ ${sec(s.resolved.lagMs)}.` : s?.error?.action || (side === 'DEPENDENCY' ? 'Kiểm lỗi phụ thuộc, xem xét bù cho khách theo chính sách.' : 'Kiểm tra trạm.')}`,
      `Chi tiết: ${link}`,
    ].filter(Boolean).join('\n')
    : null;

  return {
    engine: 'rules',
    headline, summary: summary.replace(/\s+/g, ' ').trim(),
    side, sideLabel: SIDE_LABEL[side],
    owner, money: j.money,
    needsDev: side !== 'CUSTOMER' && side !== 'NONE',
    actions, notes, teamMessage, cskhReply: cskh,
    relatedAlert: rel ? { title: rel.title, count: rel.count } : null,
  };
}

/* ---------------- Claude (tùy chọn) ---------------- */

export const llmEnabled = () => process.env.ARIADNE_LLM === 'on';
export const llmModel = () => process.env.ARIADNE_MODEL || 'claude-opus-5-5';

const SYSTEM = `Bạn là trợ lý tra soát giao dịch nội bộ của một ví điện tử.
Đầu vào là dữ kiện đã chuẩn hóa của một hành trình giao dịch (các trạm, lời gọi phụ, mã lỗi, team sở hữu) và bản nháp do luật sinh ra.
Viết lại ba phần bằng tiếng Việt, ngắn, đúng sự thật:
- summary: 2 đến 4 câu cho dev trực. Nói tiền đang ở đâu, gãy ở trạm nào vì lời gọi nào, team nào xử lý, việc cần làm hoặc không được làm.
- teamMessage: tin nhắn gửi kênh của team sở hữu, kèm định danh và đề nghị. Để chuỗi rỗng nếu không cần báo team nào.
- cskhReply: câu trả lời cho khách, lịch sự, không lộ tên hệ thống nội bộ, không hứa điều dữ kiện không cho phép.
Chỉ dùng dữ kiện được cung cấp. Không bịa mã lỗi, số tiền, thời gian hay tên team.`;

const SCHEMA = {
  type: 'object',
  properties: {
    summary: { type: 'string' },
    teamMessage: { type: 'string' },
    cskhReply: { type: 'string' },
  },
  required: ['summary', 'teamMessage', 'cskhReply'],
  additionalProperties: false,
};

let clientPromise = null;
async function client() {
  if (!clientPromise) {
    clientPromise = import('@anthropic-ai/sdk').then((m) => ({ Anthropic: m.default, c: new m.default() }));
  }
  return clientPromise;
}

/** Dữ kiện gửi cho model: chỉ dữ liệu đã chuẩn hóa, không có SĐT. */
export function factsFor(j, rules) {
  return {
    flow: { code: j.flowCode, name: j.flowName, dims: j.dims, attrs: j.attrs },
    status: j.statusLabel, money: j.money.label, startedAt: j.startedAt, durationMs: j.durationMs, keys: j.keys,
    stations: j.stations.map((s) => ({
      station: `${s.title} · ${s.sub}`, team: s.team.name, status: s.st, ms: s.ms, note: s.note || s.eventNote,
      error: s.error ? { code: s.error.code, name: s.error.name, meaning: s.error.meaning, side: s.error.side, action: s.error.action } : null,
      resolvedBy: s.resolved?.byTitle || null,
      calls: s.calls.filter((c) => c.status !== 'ok').map((c) => ({ target: c.target, purpose: c.purpose, mode: c.mode, status: c.status, error: c.error?.code || null, effect: c.effect, team: c.team.name })),
    })),
    links: j.links.map((l) => ({ label: l.label, status: l.statusLabel })),
    rulesDraft: { headline: rules.headline, side: rules.sideLabel, owner: rules.owner ? `${rules.owner.name} ${rules.owner.contact}` : null, summary: rules.summary, notes: rules.notes, relatedAlert: rules.relatedAlert },
  };
}

export async function analyzeWithLLM(j, rules) {
  if (!llmEnabled()) return { ...rules, llm: { ok: false, reason: 'ARIADNE_LLM chưa bật' } };
  let Anthropic;
  try {
    const m = await client();
    Anthropic = m.Anthropic;
    const res = await m.c.beta.messages.create({
      model: llmModel(),
      max_tokens: 8000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'medium', format: { type: 'json_schema', schema: SCHEMA } },
      system: SYSTEM,
      messages: [{ role: 'user', content: JSON.stringify(factsFor(j, rules)) }],
    });
    if (res.stop_reason === 'refusal') return { ...rules, llm: { ok: false, reason: 'model từ chối, dùng bản luật' } };
    const text = res.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
    const out = JSON.parse(text);
    return {
      ...rules,
      engine: 'claude',
      summary: out.summary || rules.summary,
      teamMessage: out.teamMessage ? out.teamMessage : rules.teamMessage,
      cskhReply: out.cskhReply || rules.cskhReply,
      llm: { ok: true, model: res.model },
    };
  } catch (err) {
    let reason = err?.message || 'lỗi không rõ';
    if (Anthropic && err instanceof Anthropic.AuthenticationError) reason = 'chưa có thông tin xác thực Claude API';
    else if (Anthropic && err instanceof Anthropic.RateLimitError) reason = 'Claude API đang giới hạn tốc độ';
    else if (Anthropic && err instanceof Anthropic.APIError) reason = `Claude API lỗi ${err.status ?? ''}`.trim();
    else if (Anthropic && err instanceof Anthropic.AnthropicError) reason = 'chưa cấu hình Claude API (ANTHROPIC_API_KEY hoặc ant auth login)';
    else if (err?.code === 'ERR_MODULE_NOT_FOUND') reason = 'chưa cài @anthropic-ai/sdk (npm install)';
    return { ...rules, llm: { ok: false, reason } };
  }
}
