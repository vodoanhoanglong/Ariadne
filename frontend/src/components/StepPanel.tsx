/*
 * Chi tiết một bước của hành trình, một panel hai cột:
 *  - "Kết quả": mỗi thứ một dòng riêng: trạng thái, thời gian so với SLA của riêng bước này, lúc chạy,
 *    mã giao dịch, mã lỗi, nội dung lỗi, lỗi của ai. Bước chạy nhiều lần (mỗi TID một lần) thì thành bảng các lần chạy,
 *    nội dung lỗi từng lần nằm trong "Chi tiết".
 *  - "Phụ trách": service, team, PIC, kênh trực.
 *  - "Chi tiết" (đóng sẵn): 1 event thì hai tab Data / Gọi bên khác; nhiều event thì bảng các event, bấm dòng mở popup.
 */
import { useState } from "react";
import type { JourneyDetail, StepEvent } from "../types";
import { groupCalls, type CallGroup } from "../domain/calls";
import { copyText, fmtDur, fmtTime, STEP_LABEL } from "../lib/format";
import { useCatalog, useToast } from "../lib/hooks";
import { Icon } from "./Icon";
import { SetupCode } from "./SetupCode";
import { Modal } from "./Modal";
import { Hint } from "./Hint";
import { CallResult, ErrCode, errTone, type ErrTone } from "./ErrCode";

export function StepPanel({ jd, stepCode, onShowChildren }: { jd: JourneyDetail; stepCode: string; onShowChildren: (stepCode: string) => void }) {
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
  const base = st.parts ? `${STEP_LABEL[st.status]} ${st.parts.ok}/${st.parts.total}` : STEP_LABEL[st.status];
  // Chuỗi gọi đồng bộ: bước đang chờ response của bước nó gọi
  const waitTitle = st.waitingOn ? jd.flow.steps.find((s) => s.stepCode === st.waitingOn)?.title ?? st.waitingOn : undefined;
  // Lỗi lan ngược: bước này lỗi vì bước nó gọi lỗi (thấy trong calls), tô vàng
  const causeTitle = st.causedBy ? jd.flow.steps.find((s) => s.stepCode === st.causedBy)?.title ?? st.causedBy : undefined;
  const label = causeTitle ? `Lỗi do ${causeTitle}` : waitTitle ? `${base} · chờ ${waitTitle}` : base;
  const waiting = st.status === "late" || st.status === "run";
  const actual = waiting ? now - (st.waitingSince ?? now) : st.startedAt !== undefined && st.endedAt !== undefined ? st.endedAt - st.startedAt : undefined;
  // TID của bước (mỗi lần chạy một TID), bỏ trùng
  const tids = [...new Set(st.events.map((e) => e.tid).filter((t): t is string => !!t))];
  // Lỗi làm hành trình dừng: các event lỗi, bỏ trùng theo mã + service
  const stopErrors = st.events.filter(
    (e, i, all) => e.error && all.findIndex((x) => x.error?.code === e.error!.code && x.error?.component === e.error!.component) === i,
  );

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
                <span className={`sd-state s-${st.causedBy ? "partial" : st.status}`}>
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
              // Cùng dòng "Lúc chạy" với bước đã xong: tính từ lúc nhận việc, hoặc từ lúc bước trước xong nếu chưa có event
              <div>
                <dt>Lúc chạy</dt>
                <dd className="num">
                  <span>
                    {fmtTime(st.waitingSince!)} → <span className="muted">chưa xong</span>
                  </span>
                </dd>
              </div>
            ) : null}
            {!waiting && st.startedAt !== undefined ? (
              <div>
                <dt>Lúc chạy</dt>
                <dd className="num">
                  {/* Không có giờ kết thúc (ended_at rỗng) thì hiện "—", và không có dòng Thời gian / SLA */}
                  {fmtTime(st.startedAt)} → {st.endedAt !== undefined ? fmtTime(st.endedAt) : <span className="muted">—</span>}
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
              // Chỉ hiện mã lỗi khi bước lỗi làm cả hành trình dừng. Xong một phần thì xem ở Chi tiết
              <div>
                <dt>Mã lỗi</dt>
                <dd className="sd-tids">
                  {stopErrors.map((e, i) => (
                    <ErrButton key={i} e={e} tone={st.causedBy ? "warn" : "risk"} />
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
                  {/* Danh sách đầy đủ ở bảng Hành trình con cuối trang: ở đây chỉ là link nhảy xuống, không lặp lại */}
                  <button type="button" className="sd-jump" onClick={() => onShowChildren(stepCode)}>
                    {kids.length} hành trình con
                    <Icon name="next" size={14} />
                  </button>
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
 * Mã lỗi bấm được. Lỗi luôn đến từ một lời gọi sang service khác (error.component), nên bấm vào thì mở đúng popup của lời gọi đó,
 * giống hệt khi bấm dòng đó trong tab "Gọi bên khác". Lời gọi lấy từ cột calls của chính event lỗi.
 */
function ErrButton({ e, tone }: { e: StepEvent; tone: ErrTone }) {
  const [open, setOpen] = useState(false);
  const comp = e.error?.component;
  const list = groupCalls(e.calls);
  const call = comp ? (list.find((g) => !g.last.ok && g.last.target === comp) ?? list.find((g) => g.last.target === comp)) : undefined;
  return (
    <>
      <ErrCode code={e.error!.code} tone={tone} onClick={() => setOpen(true)} />
      {open ? <CallModal call={call} ev={e} tone={tone} onClose={() => setOpen(false)} /> : null}
    </>
  );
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
 * Khối "Chi tiết" (đóng sẵn). Mỗi dòng event là một lần chạy của bước (khóa step_code + tid, kể cả tid rỗng).
 *  - Bước có 1 event: hai tab "Data" (event gửi gì lên) và "Gọi bên khác" (cột calls). Bấm một lời gọi mở popup chi tiết.
 *  - Bước có nhiều event: bảng các event xếp theo giờ. Bấm một dòng mở popup cùng hai tab trên;
 *    bấm một lời gọi trong popup thì popup chuyển sang chi tiết lời gọi, có nút quay lại.
 * Mọi dữ liệu có sẵn trong event (StarRocks), không gọi thêm API nào.
 */
function TechDetails({ events, tone }: { events: StepEvent[]; tone: ErrTone }) {
  const runs = [...events].sort((a, b) => Date.parse(a.startedAt) - Date.parse(b.startedAt));
  const multi = runs.length > 1;
  const [call, setCall] = useState<CallGroup | null>(null);
  return (
    <details className="tech">
      <summary>
        <Icon name="next" size={13} className="tech-chev" />
        <span className="tech-title">Chi tiết</span>
        {multi ? (
          <Hint label="Giải thích bảng" tip="Mỗi dòng là một event service gửi lên, xếp theo giờ.">
            <Icon name="help" size={14} />
          </Hint>
        ) : null}
      </summary>
      <div className="tech-body">
        {multi ? (
          <RunTable runs={runs} tone={tone} />
        ) : (
          <div className="tech-panel">
            <EventTabs ev={runs[0]} tone={tone} onCall={setCall} />
          </div>
        )}
      </div>
      {call ? <CallModal call={call} ev={runs[0]} tone={tone} onClose={() => setCall(null)} /> : null}
    </details>
  );
}

/** Tên ngắn của một event: giá trị chuỗi ngắn đầu tiên trong extra (vd hóa đơn "Điện T11") */
const runHint = (e: StepEvent) => Object.values(e.extra ?? {}).find((v): v is string => typeof v === "string" && v.length <= 24);

/** Bảng các event của bước chạy nhiều lần, xếp theo giờ bắt đầu. Bấm một dòng mở popup của event đó */
function RunTable({ runs, tone }: { runs: StepEvent[]; tone: ErrTone }) {
  const [pick, setPick] = useState<StepEvent | null>(null);
  return (
    <>
      <div className="tscroll">
        <table className="ttable calls-t runs-t">
          <thead>
            <tr>
              <th>Giờ</th>
              <th>TID</th>
              <th>Nội dung</th>
              <th>Kết quả</th>
              <th>Gọi</th>
              <th aria-label="Mở" />
            </tr>
          </thead>
          <tbody>
            {runs.map((e, i) => {
              const calls = groupCalls(e.calls);
              const bad = calls.some((g) => !g.last.ok);
              const retried = calls.some((g) => g.tries.length > 1);
              return (
                <tr
                  key={i}
                  className="call-row"
                  tabIndex={0}
                  onClick={() => setPick(e)}
                  onKeyDown={(k) => (k.key === "Enter" || k.key === " ") && (k.preventDefault(), setPick(e))}
                  title="Xem chi tiết event"
                >
                  <td className="num nowrap">{fmtTime(e.startedAt)}</td>
                  <td className="nowrap">{e.tid ? <code>{e.tid}</code> : <span className="muted">—</span>}</td>
                  <td>{runHint(e) ?? <span className="muted">—</span>}</td>
                  <td>
                    <CallResult ok={e.status === "SUCCESS"} running={e.status === "RUNNING"} />
                  </td>
                  <td className="nowrap">
                    {calls.length ? (
                      <span className={`run-calls${bad ? " is-bad" : ""}`}>
                        <span className="num">{calls.length}</span>
                        {retried ? (
                          <Hint label="Có gọi lại" className="retry-badge" tip="Có lời gọi được gọi lại. Mở dòng để xem từng lần.">
                            <Icon name="retry" size={12} />
                          </Hint>
                        ) : null}
                      </span>
                    ) : (
                      <span className="muted">—</span>
                    )}
                  </td>
                  <td className="r">
                    <Icon name="next" size={14} className="muted" />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {pick ? <RunModal ev={pick} tone={tone} onClose={() => setPick(null)} /> : null}
    </>
  );
}

/** Popup một event trong bảng: hai tab như bước 1 event; chọn một lời gọi thì popup chuyển sang lời gọi đó, có nút quay lại */
function RunModal({ ev, tone, onClose }: { ev: StepEvent; tone: ErrTone; onClose: () => void }) {
  const [call, setCall] = useState<CallGroup | null>(null);
  const [tab, setTab] = useState<EvTab>("data");
  // Một popup duy nhất, chỉ đổi nội dung: không đóng mở lại khi chuyển qua lại giữa event và lời gọi
  const head = call
    ? callHead(call, ev)
    : { title: runHint(ev) ?? ev.tid ?? "Event", badge: <CallResult ok={ev.status === "SUCCESS"} running={ev.status === "RUNNING"} /> };
  return (
    <Modal title={head.title} badge={head.badge} onClose={onClose} onBack={call ? () => setCall(null) : undefined}>
      {call ? (
        <CallBody call={call} ev={ev} tone={tone} />
      ) : (
        <div className="tech-panel">
          <EventTabs ev={ev} tone={tone} onCall={setCall} tab={tab} setTab={setTab} />
        </div>
      )}
    </Modal>
  );
}

/** Hai tab của một event: "Data" và "Gọi bên khác". Số lời gọi trên tab đỏ khi có lời gọi lỗi (theo lần gọi cuối) */
type EvTab = "data" | "calls";
function EventTabs({ ev, tone, onCall, tab: tabIn, setTab: setTabIn }: { ev: StepEvent; tone: ErrTone; onCall: (g: CallGroup) => void; tab?: EvTab; setTab?: (t: EvTab) => void }) {
  const [own, setOwn] = useState<EvTab>("data");
  // Popup một event giữ tab ở ngoài để quay lại từ lời gọi vẫn đúng tab đang xem
  const tab = tabIn ?? own;
  const setTab = setTabIn ?? setOwn;
  const calls = groupCalls(ev.calls);
  const bad = calls.some((g) => !g.last.ok);
  return (
    <>
      <div className="tech-bar">
        <div className="tech-tabs" role="tablist">
          <button type="button" role="tab" aria-selected={tab === "data"} onClick={() => setTab("data")}>
            Data
          </button>
          <button type="button" role="tab" aria-selected={tab === "calls"} onClick={() => setTab("calls")}>
            Gọi bên khác
            <TabCount n={calls.length} bad={bad} />
          </button>
        </div>
      </div>
      <div className="tech-pane">
        {tab === "data" ? (
          <EventData e={ev} tone={tone} />
        ) : calls.length ? (
          <CallList calls={calls} onPick={onCall} />
        ) : (
          <Empty icon="plug" text="Không gọi bên khác" />
        )}
      </div>
    </>
  );
}

/** Tab trống: một icon và một dòng ngắn */
function Empty({ icon, text }: { icon: "plug" | "database"; text: string }) {
  return (
    <div className="tech-none">
      <Icon name={icon} size={20} />
      <span>{text}</span>
    </div>
  );
}

/**
 * Tab "Data" của một event: TID đầy đủ ở đầu (bấm để copy; event không có TID thì không có khối này), bên dưới là từng trường.
 * extra chỉ trải một cấp: mỗi key một dòng.
 */
function EventData({ e, tone }: { e: StepEvent; tone: ErrTone }) {
  const { comp } = useCatalog();
  const ec = e.error?.component;
  const c = ec ? comp(ec) : undefined;
  return (
    <div className="ev-data">
      {e.tid ? <Copyable label="TID" value={e.tid} block /> : null}
      <dl className="sd-rows">
        <div>
          <dt>Kết quả</dt>
          <dd>
            <CallResult ok={e.status === "SUCCESS"} running={e.status === "RUNNING"} />
          </dd>
        </div>
        <div>
          <dt>Thời gian</dt>
          <dd className="num">
            <TimeRange e={e} />
          </dd>
        </div>
        {e.error ? (
          <>
            <div>
              <dt>Mã lỗi</dt>
              <dd>
                <ErrCode code={e.error.code} tone={e.status === "FAILED" ? tone : "warn"} />
              </dd>
            </div>
            <div>
              <dt>Nội dung lỗi</dt>
              <dd>{e.error.message}</dd>
            </div>
            {ec ? (
              <div>
                <dt>Lỗi do</dt>
                <dd>{c ? <NameCode name={c.name} href={`#/catalog?tab=components&comp=${ec}`} code={ec} /> : <Unmapped code={ec} />}</dd>
              </div>
            ) : null}
          </>
        ) : null}
        {e.traceId ? (
          <div>
            <dt>Trace ID</dt>
            <dd>
              <Copyable label="Trace ID" value={e.traceId} hideLabel />
            </dd>
          </div>
        ) : null}
        {Object.entries(e.extra ?? {}).map(([k, v]) => (
          <div key={k}>
            <dt className="mono">{k}</dt>
            <dd>
              <ExtraValue v={v} />
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/** started_at → ended_at. ended_at có thể rỗng (NULL trong journey_step_event) thì hiện "—" */
function TimeRange({ e }: { e: StepEvent }) {
  return (
    <>
      {fmtTime(e.startedAt)} → {e.endedAt ? fmtTime(e.endedAt) : <span className="muted">{e.status === "RUNNING" ? "chưa xong" : "—"}</span>}
    </>
  );
}

/**
 * Giá trị một key của extra (cột JSON). Chỉ trải một cấp: mỗi key một dòng.
 * Giá trị là object / mảng thì hiện nguyên JSON thu gọn, không trải tiếp.
 */
function ExtraValue({ v }: { v: unknown }) {
  if (v !== null && typeof v === "object") return <code className="extra-json">{JSON.stringify(v)}</code>;
  return <>{String(v)}</>;
}

/** Số đếm sau tên tab. 0 thì nhạt; có lời gọi lỗi thì đỏ */
function TabCount({ n, bad }: { n: number; bad?: boolean }) {
  return <span className={`tab-count num${n === 0 ? " is-zero" : ""}${bad ? " is-bad" : ""}`}>{n}</span>;
}

/** Huy hiệu gọi lại: số lần gọi, rê chuột / bấm để xem giải thích */
function RetryBadge({ n }: { n: number }) {
  return (
    <Hint label={`Gọi ${n} lần`} className="retry-badge" tip={`Gọi ${n} lần. Kết quả, thời gian và lỗi hiện theo lần gọi cuối.`}>
      <Icon name="retry" size={12} />
      <b className="num">{n}</b>
    </Hint>
  );
}

/** Danh sách lời gọi của một event, theo thứ tự gọi. Lời gọi được gọi lại gộp một dòng. Bấm một dòng mở chi tiết */
function CallList({ calls, onPick }: { calls: CallGroup[]; onPick: (g: CallGroup) => void }) {
  return (
    <div className="tscroll">
      <table className="ttable calls-t">
        <thead>
          <tr>
            <th>Gọi tới</th>
            <th>Để làm gì</th>
            <th>Kết quả</th>
            <th className="r">Thời gian</th>
          </tr>
        </thead>
        <tbody>
          {calls.map((g, i) => (
            <tr
              key={i}
              className="call-row"
              tabIndex={0}
              onClick={() => onPick(g)}
              onKeyDown={(k) => (k.key === "Enter" || k.key === " ") && (k.preventDefault(), onPick(g))}
              title="Xem chi tiết lời gọi"
            >
              <td>
                <code>{g.last.target}</code>
              </td>
              <td>{g.last.purpose}</td>
              <td>
                <span className="call-res">
                  <CallResult ok={g.last.ok} />
                  {g.tries.length > 1 ? <RetryBadge n={g.tries.length} /> : null}
                </span>
              </td>
              <td className="r num">{fmtDur(g.last.ms)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Giá trị không khớp được với catalog: hiện nguyên giá trị gốc, icon cảnh báo bên cạnh giải thích khi rê chuột / bấm */
function Unmapped({ code }: { code: string }) {
  return (
    <span className="name-code">
      <code className="code-tag">{code}</code>
      <Hint label="Chưa khai báo trong catalog" className="unmapped" tip="Chưa khai báo trong catalog nên không có tên, team và kênh trực.">
        <Icon name="alert" size={14} />
      </Hint>
    </span>
  );
}

/**
 * Popup chi tiết một lời gọi, dùng chung cho: bấm dòng trong tab "Gọi bên khác" và bấm mã lỗi ở khối Kết quả.
 * Gọi tới, Team, Kênh trực (tên bấm sang catalog), Mã giao dịch, Thời gian, lỗi theo lần gọi cuối.
 * Gọi lại nhiều lần: huy hiệu cạnh tiêu đề và bảng "Số lần thử lại" từng lần.
 * Không tìm được lời gọi trong calls thì vẫn hiện theo error.component của event.
 */
function CallModal({ call, ev, tone, onClose }: { call?: CallGroup; ev: StepEvent; tone: ErrTone; onClose: () => void }) {
  const head = callHead(call, ev);
  return (
    <Modal title={head.title} badge={head.badge} onClose={onClose}>
      <CallBody call={call} ev={ev} tone={tone} />
    </Modal>
  );
}

/** Tiêu đề popup lời gọi: mục đích, kết quả (theo lần cuối) và huy hiệu gọi lại nếu có */
function callHead(call: CallGroup | undefined, ev: StepEvent) {
  const ok = call ? call.last.ok : !ev.error;
  return {
    title: call?.last.purpose ?? "Chi tiết lỗi",
    badge: (
      <span className="modal-badges">
        <CallResult ok={ok} />
        {call && call.tries.length > 1 ? <RetryBadge n={call.tries.length} /> : null}
      </span>
    ),
  };
}

function CallBody({ call, ev, tone }: { call?: CallGroup; ev: StepEvent; tone: ErrTone }) {
  const { team, comp, teamOfComp } = useCatalog();
  const last = call?.last;
  const target = last?.target ?? ev.error?.component ?? "";
  const ok = last ? last.ok : !ev.error;
  const c = comp(target);
  const t = last?.teamCode ? team(last.teamCode) : teamOfComp(target);
  // Lời gọi lỗi nào cũng có error riêng; không tìm được lời gọi thì lấy error của event
  const err = !ok ? (last?.error ?? (ev.error && ev.error.component === target ? ev.error : undefined)) : undefined;
  const tries = call && call.tries.length > 1 ? call.tries : undefined;
  return (
    <>
      <dl className="sd-rows modal-rows">
        <div>
          <dt>Gọi tới</dt>
          <dd>{c ? <NameCode name={c.name} href={`#/catalog?tab=components&comp=${target}`} code={target} /> : <Unmapped code={target} />}</dd>
        </div>
        {t ? (
          <>
            <div>
              <dt>Team</dt>
              <dd>
                <NameCode name={t.name} href={`#/catalog?tab=teams&team=${t.teamCode}`} code={t.teamCode} />
              </dd>
            </div>
            <div>
              <dt>Kênh trực</dt>
              <dd>
                <ChannelChip channel={t.contactChannel} url={t.contactUrl} />
              </dd>
            </div>
          </>
        ) : c ? (
          // Có trong catalog nhưng không có team MoMo: đối tác bên ngoài
          <div>
            <dt>Team</dt>
            <dd className="muted">{c.external ?? "Bên ngoài MoMo"}</dd>
          </div>
        ) : null}
        {ev.tid ? (
          <div>
            <dt>Mã giao dịch</dt>
            <dd>
              <SetupCode code={ev.tid} what="giao dịch" />
            </dd>
          </div>
        ) : null}
        {last ? (
          <div>
            <dt>Thời gian</dt>
            <dd className="num">{fmtDur(last.ms)}</dd>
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
      {tries ? (
        <div className="retry-list">
          <h4>Số lần thử lại</h4>
          <div className="tscroll">
            <table className="ttable calls-t">
              <thead>
                <tr>
                  <th>Lần</th>
                  <th>Kết quả</th>
                  <th>Mã lỗi</th>
                  <th>Nội dung lỗi</th>
                  <th className="r">Thời gian</th>
                </tr>
              </thead>
              <tbody>
                {tries.map((x, i) => (
                  <tr key={i}>
                    <td className="num">{i + 1}</td>
                    <td>
                      <CallResult ok={x.ok} />
                    </td>
                    <td>{x.error ? <ErrCode code={x.error.code} tone={tone} /> : <span className="muted">—</span>}</td>
                    <td>{x.error?.message ?? <span className="muted">—</span>}</td>
                    <td className="r num nowrap">{fmtDur(x.ms)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}
    </>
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

export function Copyable({ label, value, block, hideLabel }: { label: string; value: string; block?: boolean; hideLabel?: boolean }) {
  const toast = useToast();
  return (
    <button
      type="button"
      className={`copyable${block ? " is-block" : ""}`}
      onClick={async () => toast((await copyText(value)) ? `Đã copy ${label} ${value}` : value)}
      title={`Copy ${label}`}
    >
      {hideLabel ? null : <span className="copyable-k">{label}</span>}
      <span className="mono">{value}</span>
      <Icon name="copy" size={12} />
    </button>
  );
}
