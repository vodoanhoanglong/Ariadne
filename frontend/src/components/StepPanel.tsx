/*
 * Chi tiết một bước của hành trình, một panel hai cột:
 *  - "Kết quả": mỗi thứ một dòng riêng: trạng thái, thời gian so với SLA của riêng bước này, lúc chạy,
 *    mã giao dịch, mã lỗi, nội dung lỗi, lỗi của ai. Bước chạy nhiều lần (mỗi TID một lần) thì thành bảng các lần chạy,
 *    nội dung lỗi từng lần nằm trong "Chi tiết kỹ thuật".
 *  - "Phụ trách": service, team, PIC, kênh trực.
 *  - "Chi tiết kỹ thuật" (đóng sẵn, cho kỹ sư): dữ liệu event, next_step, lời gọi phụ từ trace.
 */
import { useState } from "react";
import { api } from "../api/client";
import type { JourneyDetail, StepEvent, TraceCall } from "../types";
import { copyText, fmtDur, fmtTime, OVERALL_LABEL, STEP_LABEL } from "../lib/format";
import { useAsync, useCatalog, useToast } from "../lib/hooks";
import { Icon } from "./Icon";
import { SetupCode } from "./SetupCode";
import { Modal } from "./Modal";
import { CallResult, ErrCode, errTone, type ErrTone } from "./ErrCode";

export function StepPanel({ jd, stepCode, onOpenJourney }: { jd: JourneyDetail; stepCode: string; onOpenJourney: (id: string) => void }) {
  const { comp, teamOfComp, team } = useCatalog();
  const step = jd.flow.steps.find((s) => s.stepCode === stepCode);
  if (!step) return null;
  const st = jd.eval.steps[stepCode];
  const owner = step.teamOverride ? team(step.teamOverride) : teamOfComp(step.componentCode);
  const c = comp(step.componentCode);
  const kids = jd.children.filter((k) => k.journey.parentStepCode === stepCode);
  const now = jd.evaluatedAt;
  const warn = jd.eval.warnings.filter((w) => w.stepCode === stepCode);
  // Xong một phần (hoặc nhiều lần chạy): kèm "phần thành công / tổng phần"
  const label = st.parts ? `${STEP_LABEL[st.status]} ${st.parts.ok}/${st.parts.total}` : STEP_LABEL[st.status];
  const waiting = st.status === "late" || st.status === "run";
  const actual = waiting ? now - (st.waitingSince ?? now) : st.startedAt !== undefined && st.endedAt !== undefined ? st.endedAt - st.startedAt : undefined;
  // TID của bước (mỗi lần chạy một TID), bỏ trùng
  const tids = [...new Set(st.events.map((e) => e.tid).filter((t): t is string => !!t))];
  // Lỗi làm hành trình dừng: các event lỗi, bỏ trùng theo mã + service; nth để mở đúng lời gọi khi một service lỗi nhiều lần
  const stopErrors = st.events
    .map((e, i) => ({ e, nth: st.events.slice(0, i).filter((x) => x.error && x.error.component === e.error?.component).length }))
    .filter(({ e }, i, all) => e.error && all.findIndex((x) => x.e.error?.code === e.error!.code && x.e.error?.component === e.error!.component) === i);

  return (
    <div className="sdetail">
      <div className="sd-head">
        <h3>{step.title}</h3>
        <SetupCode code={step.stepCode} what="bước" />
      </div>

      <section className="sd-box sd-one">
        <div className="sd-col">
          <h4>Kết quả</h4>
          {st.status === "skip" ? (
            // Không đi qua: chỉ một dòng có icon ở giữa khối
            <SkipState notYet={Object.values(jd.eval.steps).some((x) => x.status === "late" || x.status === "run")} />
          ) : (
          <dl className="sd-rows">
            <div>
              <dt>Trạng thái</dt>
              <dd>
                <span className={`sd-state s-${st.status}`}>
                  <i />
                  {label}
                </span>
              </dd>
            </div>
            {actual !== undefined ? (
              <div>
                <dt>Thời gian / SLA</dt>
                <dd>
                  <SlaMeter actual={actual} sla={step.slaMs} live={waiting} />
                </dd>
              </div>
            ) : null}
            {waiting ? (
              // Cùng dòng "Lúc chạy" với bước đã xong: bắt đầu tính từ lúc bước trước xong, chưa có giờ kết thúc
              <div>
                <dt>Lúc chạy</dt>
                <dd className="num">
                  <span>
                    {fmtTime(st.waitingSince!)} → <span className="muted">chưa xong</span>
                  </span>
                </dd>
              </div>
            ) : null}
            {!waiting && st.startedAt !== undefined && st.endedAt !== undefined ? (
              <div>
                <dt>Lúc chạy</dt>
                <dd className="num">
                  {fmtTime(st.startedAt)} → {fmtTime(st.endedAt)}
                </dd>
              </div>
            ) : null}
            {tids.length ? (
              <div>
                <dt>Mã giao dịch</dt>
                <dd className="sd-tids">
                  {tids.map((t) => (
                    <SetupCode key={t} code={t} what="giao dịch" />
                  ))}
                </dd>
              </div>
            ) : null}
            {st.status === "fail" ? (
              // Chỉ hiện mã lỗi khi bước lỗi làm cả hành trình dừng. Xong một phần thì xem ở Chi tiết kỹ thuật › Lời gọi phụ
              <div>
                <dt>Mã lỗi</dt>
                <dd className="sd-tids">
                  {stopErrors.map(({ e, nth }, i) => (
                    <ErrButton key={i} e={e} tone="risk" nth={nth} />
                  ))}
                </dd>
              </div>
            ) : null}
            {warn.map((w, i) => (
              <div key={i}>
                <dt>Lưu ý</dt>
                <dd className="sd-warn">Event lệch catalog: {w.message}. Bước này bị bỏ qua khi tính đường đi.</dd>
              </div>
            ))}
            {kids.length ? (
              <div>
                <dt>Hành trình con</dt>
                <dd>
                  {kids.map((k) => (
                    <button type="button" key={k.journey.journeyId} className="sd-kid" onClick={() => onOpenJourney(k.journey.journeyId)}>
                      <Icon name="layers" size={14} />
                      <span>{k.flow.name}</span>
                      <span className={`sd-state s-${k.eval.overall}`}>
                        <i />
                        {OVERALL_LABEL[k.eval.overall as keyof typeof OVERALL_LABEL]}
                      </span>
                      <Icon name="next" size={14} />
                    </button>
                  ))}
                </dd>
              </div>
            ) : null}
          </dl>
          )}
        </div>

        <div className="sd-col">
          <h4>Phụ trách</h4>
          <dl className="sd-rows">
            <div>
              <dt>Service</dt>
              <dd>
                <a href={`#/catalog?tab=components&comp=${step.componentCode}`}>{c?.name ?? step.componentCode}</a>
                {c?.description ? <span className="sd-sub">{c.description}</span> : null}
              </dd>
            </div>
            <div>
              <dt>Team</dt>
              <dd>
                {owner ? <a href={`#/catalog?tab=teams&team=${owner.teamCode}`}>{owner.name}</a> : <span className="muted">{c?.external ?? "Bên ngoài MoMo"}</span>}
              </dd>
            </div>
            {owner ? (
              <>
                <div>
                  <dt>PIC</dt>
                  <dd>
                    <Person name={owner.picDefault} />
                  </dd>
                </div>
                <div>
                  <dt>Kênh trực</dt>
                  <dd>
                    <ChannelChip channel={owner.contactChannel} url={owner.contactUrl} />
                  </dd>
                </div>
              </>
            ) : null}
          </dl>
        </div>
      </section>

      {st.events.length ? <TechDetails key={`${jd.journey.journeyId}:${stepCode}`} events={st.events} tone={errTone(st.status)} /> : null}
    </div>
  );
}

/** Bước không đi qua: một dòng có icon ở giữa khối Kết quả. Chưa tới lượt (đang dừng phía trước) hoặc đi nhánh khác */
function SkipState({ notYet }: { notYet: boolean }) {
  return (
    <div className="sd-skip">
      <Icon name={notYet ? "clock" : "branch"} size={18} />
      <span>{notYet ? "Chưa tới lượt" : "Không đi qua bước này"}</span>
    </div>
  );
}

/** Thời gian thực tế so với SLA của bước: "1m 50s / 30s". Màu chỉ có hai: xanh trong SLA, đỏ quá SLA. Chưa xong thì có chấm nhấp nháy */
function SlaMeter({ actual, sla, live }: { actual: number; sla: number; live: boolean }) {
  const tone = actual > sla ? "over" : "ok";
  return (
    <span className={`slam t-${tone}`}>
      <span className="slam-val num">
        {live ? <Icon name="loader" size={14} className="spin live-spin" /> : null}
        <b>{fmtDur(actual)}</b>
        <span className="slam-of">/ {fmtDur(sla)}</span>
      </span>
    </span>
  );
}

/**
 * Mã lỗi bấm được. Lỗi luôn đến từ một lời gọi phụ (error.component), nên bấm vào thì mở đúng popup của lời gọi đó,
 * giống hệt khi bấm dòng đó trong tab "Lời gọi phụ". nth: lỗi thứ mấy cùng service trong bước (bước chạy nhiều lần).
 */
function ErrButton({ e, tone, run, nth = 0 }: { e: StepEvent; tone: ErrTone; run?: number; nth?: number }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <ErrCode code={e.error!.code} tone={tone} onClick={() => setOpen(true)} />
      {open ? <ErrDetail e={e} tone={tone} run={run} nth={nth} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

function ErrDetail({ e, tone, run, nth, onClose }: { e: StepEvent; tone: ErrTone; run?: number; nth: number; onClose: () => void }) {
  const { data, loading } = useAsync(() => (e.traceId ? api.getTrace(e.traceId) : Promise.resolve([] as TraceCall[])), [e.traceId]);
  if (loading && !data) return null;
  const comp = e.error?.component;
  const list = data ?? [];
  // Ưu tiên lời gọi cùng TID với event, rồi tới lời gọi lỗi thứ nth của cùng service
  const call = comp
    ? (list.find((c) => !c.ok && c.target === comp && !!c.tid && c.tid === e.tid) ??
      list.filter((c) => !c.ok && c.target === comp)[nth] ??
      list.find((c) => c.target === comp))
    : undefined;
  return <CallDetail call={call} ev={e} tone={tone} run={run} onClose={onClose} />;
}


const initials = (name: string) => {
  const w = name.trim().split(/\s+/);
  return ((w.length > 1 ? w[w.length - 2][0] : "") + (w[w.length - 1]?.[0] ?? "")).toUpperCase();
};

/** Người phụ trách: ô chữ viết tắt + họ tên */
export function Person({ name }: { name: string }) {
  return (
    <span className="tpic">
      <span className="tavatar" aria-hidden="true">
        {initials(name)}
      </span>
      <b>{name}</b>
    </span>
  );
}

/**
 * Phần cho kỹ sư, đóng sẵn: hai tab riêng "Dữ liệu event" (bước này gửi gì lên) và "Lời gọi phụ" (trace của bước).
 * Bước chạy nhiều lần thì chọn lần chạy trước; mặc định là lần lỗi đầu tiên để thấy ngay nội dung lỗi.
 */
function TechDetails({ events, tone }: { events: StepEvent[]; tone: ErrTone }) {
  const [tab, setTab] = useState<"event" | "trace">("event");
  // Lời gọi phụ của cả bước: gộp trace của mọi lần chạy (bỏ trace trùng). Mỗi lời gọi gắn với event của nó (theo TID, không thì theo trace).
  // Lấy ngay để tab "Lời gọi phụ" có số lượng, không cần mở tab mới biết.
  const traceIds = [...new Set(events.map((x) => x.traceId).filter((t): t is string => !!t))];
  const trace = useAsync(
    () =>
      Promise.all(traceIds.map((id) => api.getTrace(id).then((cs) => cs.map((c) => ({ c, ev: events.find((x) => c.tid && x.tid === c.tid) ?? events.find((x) => x.traceId === id)! }))))).then(
        (all) => all.flat(),
      ),
    [traceIds.join(",")],
  );
  const calls = trace.loading ? undefined : (trace.data ?? []);
  return (
    <details className="tech">
      <summary>
        <Icon name="next" size={13} className="tech-chev" />
        <span className="tech-title">Chi tiết kỹ thuật</span>
      </summary>
      <div className="tech-body">
        <div className="tech-panel">
          <div className="tech-bar">
            <div className="tech-tabs" role="tablist">
              <button type="button" role="tab" aria-selected={tab === "event"} onClick={() => setTab("event")}>
                Dữ liệu event
              </button>
              <button type="button" role="tab" aria-selected={tab === "trace"} onClick={() => setTab("trace")}>
                Lời gọi phụ
                <TabCount n={calls?.length} />
              </button>
            </div>
          </div>
          <div className="tech-pane">
            {tab === "event" ? (
              // Dữ liệu event của trạm chính. Chạy nhiều lần thì hiện event mới nhất; event từng lần xem ở popup của dòng tương ứng trong "Lời gọi phụ"
              <EventTable e={latest(events)} />
            ) : traceIds.length ? (
              <TraceCalls traceIds={traceIds} rows={calls} tone={tone} />
            ) : (
              <NoCalls />
            )}
          </div>
        </div>
      </div>
    </details>
  );
}

/** Dữ liệu gốc của một event (trạm chính, hoặc event riêng của một lần chạy trong popup lời gọi phụ) */
function EventTable({ e }: { e: StepEvent }) {
  return (
    <table className="ttable">
      <tbody>
        <tr>
          <th>status</th>
          <td>{e.status}</td>
        </tr>
        {e.tid ? (
          <tr>
            <th>tid</th>
            <td>{e.tid}</td>
          </tr>
        ) : null}
        <tr>
          <th>started_at → ended_at</th>
          <td>
            {fmtTime(e.startedAt)} → {fmtTime(e.endedAt)}
          </td>
        </tr>
        {e.nextStep ? (
          <tr>
            <th>next_step</th>
            <td>{e.nextStep.join(", ")}</td>
          </tr>
        ) : null}
        {e.error ? (
          <>
            <tr>
              <th>error.code</th>
              <td>{e.error.code}</td>
            </tr>
            <tr>
              <th>error.message</th>
              <td>{e.error.message}</td>
            </tr>
            {e.error.component ? (
              <tr>
                <th>error.component</th>
                <td>{e.error.component}</td>
              </tr>
            ) : null}
          </>
        ) : null}
        {Object.entries(e.extra ?? {}).map(([k, v]) => (
          <tr key={k}>
            <th>extra.{k}</th>
            <td>{String(v)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Event mới nhất của trạm (theo giờ kết thúc) */
const latest = (events: StepEvent[]) => events.reduce((a, b) => (Date.parse(b.endedAt) >= Date.parse(a.endedAt) ? b : a));

function NoCalls() {
  return (
    <div className="tech-none">
      <Icon name="route" size={20} />
      <b>Không có lời gọi phụ</b>
      <span>Bước này không gọi sang service nào khác.</span>
    </div>
  );
}

/** Số đếm sau tên tab: đang tải thì là ô mờ cùng cỡ, 0 thì nhạt. Màu trung tính, không báo lỗi */
function TabCount({ n }: { n?: number }) {
  if (n === undefined) return <span className="tab-count is-loading" aria-hidden="true" />;
  return <span className={`tab-count num${n === 0 ? " is-zero" : ""}`}>{n}</span>;
}

type CallRow = { c: TraceCall; ev: StepEvent };

/**
 * Lời gọi phụ của cả bước, gộp mọi lần chạy: bước chạy nhiều lần thì mỗi lần (mỗi TID) là một lời gọi, có cột TID.
 * Bấm một dòng mở popup chi tiết (dùng chung với mã lỗi ở khối Kết quả).
 */
function TraceCalls({ traceIds, rows, tone }: { traceIds: string[]; rows?: CallRow[]; tone: ErrTone }) {
  const loading = rows === undefined;
  const [pick, setPick] = useState<CallRow | null>(null);
  const hasTid = !!rows?.some((r) => r.c.tid);
  return (
    <div className="tech-trace">
      {rows?.length ? (
        <div className="tech-trace-head">
          {traceIds.map((id) => (
            <Copyable key={id} label="Trace ID" value={id} />
          ))}
        </div>
      ) : null}
      {loading ? <div className="skeleton-line" /> : null}
      {rows && rows.length === 0 ? <NoCalls /> : null}
      {rows?.length ? (
        <table className="ttable calls-t">
          <thead>
            <tr>
              <th>Gọi tới</th>
              <th>Team</th>
              <th>Để làm gì</th>
              {hasTid ? <th>TID</th> : null}
              <th>Kết quả</th>
              <th className="r">Thời gian</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr
                key={i}
                className="call-row"
                tabIndex={0}
                onClick={() => setPick(r)}
                onKeyDown={(k) => (k.key === "Enter" || k.key === " ") && (k.preventDefault(), setPick(r))}
                title="Xem chi tiết lời gọi"
              >
                <td>
                  <code>{r.c.target}</code>
                </td>
                <td>{r.c.teamCode ? <code className="code-tag">{r.c.teamCode}</code> : <span className="muted">—</span>}</td>
                <td>{r.c.purpose}</td>
                {hasTid ? <td className="mono">{r.c.tid ?? <span className="muted">—</span>}</td> : null}
                <td>
                  <CallResult ok={r.c.ok} />
                </td>
                <td className="r num">{fmtDur(r.c.ms)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}
      {pick ? (
        <CallDetail call={pick.c} ev={pick.ev} tone={tone} ownEvent={!!pick.c.tid && pick.ev.tid === pick.c.tid} onClose={() => setPick(null)} />
      ) : null}
    </div>
  );
}

/**
 * Popup chi tiết một lời gọi phụ, dùng chung cho: bấm dòng trong tab "Lời gọi phụ" và bấm mã lỗi ở khối Kết quả / bảng các lần chạy.
 * Gọi tới, Team (tên + code, cùng một kiểu), Kênh trực, Thời gian; lời gọi lỗi thì thêm Mã lỗi (error.code) và Nội dung (error.message).
 * Không tìm được lời gọi trong trace thì vẫn hiện theo error.component của event.
 */
function CallDetail({
  call,
  ev,
  tone,
  run,
  ownEvent,
  onClose,
}: {
  call?: TraceCall;
  ev: StepEvent;
  tone: ErrTone;
  run?: number;
  /** Lời gọi này có event riêng (một lần chạy của trạm) thì hiện thêm dữ liệu event */
  ownEvent?: boolean;
  onClose: () => void;
}) {
  const { team, comp, teamOfComp } = useCatalog();
  const target = call?.target ?? ev.error?.component ?? "";
  const ok = call ? call.ok : !ev.error;
  const c = comp(target);
  const t = call?.teamCode ? team(call.teamCode) : teamOfComp(target);
  // Mã lỗi, nội dung: lời gọi lỗi nào cũng có error riêng; không tìm được lời gọi thì lấy error của event
  const err = !ok ? (call?.error ?? (ev.error && ev.error.component === target ? ev.error : undefined)) : undefined;
  return (
    <Modal
      title={call?.purpose ?? "Chi tiết lỗi"}
      badge={
        <span className="modal-badges">
          <CallResult ok={ok} />
          {run ? <span className="sd-ref">Lần {run}</span> : null}
        </span>
      }
      onClose={onClose}
    >
      <dl className="sd-rows modal-rows">
        <div>
          <dt>Gọi tới</dt>
          <dd>
            <NameCode name={c?.name} href={c ? `#/catalog?tab=components&comp=${target}` : undefined} code={target} />
          </dd>
        </div>
        <div>
          <dt>Team</dt>
          <dd>
            {t ? (
              <NameCode name={t.name} href={`#/catalog?tab=teams&team=${t.teamCode}`} code={t.teamCode} />
            ) : (
              <span className="muted">{c?.external ?? "Bên ngoài MoMo"}</span>
            )}
          </dd>
        </div>
        {t ? (
          <div>
            <dt>Kênh trực</dt>
            <dd>
              <ChannelChip channel={t.contactChannel} url={t.contactUrl} />
            </dd>
          </div>
        ) : null}
        {call?.tid ?? ev.tid ? (
          <div>
            <dt>Mã giao dịch</dt>
            <dd>
              <SetupCode code={(call?.tid ?? ev.tid)!} what="giao dịch" />
            </dd>
          </div>
        ) : null}
        {call ? (
          <div>
            <dt>Thời gian</dt>
            <dd className="num">{fmtDur(call.ms)}</dd>
          </div>
        ) : null}
        {err ? (
          <div>
            <dt>Mã lỗi</dt>
            <dd>
              <ErrCode code={err.code} tone={tone} />
            </dd>
          </div>
        ) : null}
        {!ok ? (
          <div>
            <dt>Nội dung</dt>
            <dd>{err?.message ?? "Lỗi"}</dd>
          </div>
        ) : null}
      </dl>
      {ownEvent ? (
        <div className="modal-section">
          <div className="modal-section-title">Dữ liệu event</div>
          <dl className="sd-rows modal-rows">
            <div>
              <dt>status</dt>
              <dd className="mono">{ev.status}</dd>
            </div>
            <div>
              <dt>Lúc chạy</dt>
              <dd className="num">
                {fmtTime(ev.startedAt)} → {fmtTime(ev.endedAt)}
              </dd>
            </div>
            {ev.nextStep?.length ? (
              <div>
                <dt>next_step</dt>
                <dd className="mono">{ev.nextStep.join(", ")}</dd>
              </div>
            ) : null}
            {Object.entries(ev.extra ?? {}).map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{String(v)}</dd>
              </div>
            ))}
          </dl>
        </div>
      ) : null}
    </Modal>
  );
}

/** Tên + code cạnh nhau, cùng một kiểu cho service và team */
function NameCode({ name, href, code }: { name?: string; href?: string; code: string }) {
  return (
    <span className="name-code">
      {name ? href ? <a href={href}>{name}</a> : <b>{name}</b> : null}
      <code className="code-tag">{code}</code>
    </span>
  );
}

/** Kênh trực: có link thì bấm mở thẳng kênh, không thì bấm để copy tên */
export function ChannelChip({ channel, url }: { channel: string; url?: string }) {
  const toast = useToast();
  if (url)
    return (
      <a className="chan" href={url} target="_blank" rel="noopener noreferrer" title={`Mở kênh ${channel}`}>
        {channel}
        <Icon name="external" size={11} />
      </a>
    );
  return (
    <button
      type="button"
      className="chan"
      onClick={async () => toast((await copyText(channel)) ? `Đã copy ${channel}` : channel)}
      title="Copy tên kênh"
    >
      {channel}
    </button>
  );
}

export function Copyable({ label, value }: { label: string; value: string }) {
  const toast = useToast();
  return (
    <button
      type="button"
      className="copyable"
      onClick={async () => toast((await copyText(value)) ? `Đã copy ${label} ${value}` : value)}
      title={`Copy ${label}`}
    >
      <span className="copyable-k">{label}</span>
      <span className="mono">{value}</span>
      <Icon name="copy" size={12} />
    </button>
  );
}
