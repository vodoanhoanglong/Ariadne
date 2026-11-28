/*
 * Chi tiết một bước của hành trình, một panel hai cột:
 *  - "Kết quả": trạng thái, thời gian so với SLA của riêng bước này (thanh đo nhỏ), lúc chạy, mã giao dịch, lỗi.
 *    Bước chạy nhiều lần (mỗi TID một lần) thì liệt kê gọn từng lần.
 *  - "Phụ trách": service, team, PIC, kênh trực.
 *  - "Chi tiết kỹ thuật" (đóng sẵn, cho kỹ sư): dữ liệu event, next_step, lời gọi phụ từ trace.
 */
import { useState } from "react";
import { api } from "../api/client";
import type { JourneyDetail, StepEvent } from "../types";
import { copyText, fmtDur, fmtTime, OVERALL_LABEL, STEP_LABEL } from "../lib/format";
import { useAsync, useCatalog, useToast } from "../lib/hooks";
import { Icon } from "./Icon";
import { SetupCode } from "./SetupCode";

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
  const many = st.events.length > 1;
  const label = many ? `${STEP_LABEL[st.status]} ${st.events.length - st.failedCount}/${st.events.length}` : STEP_LABEL[st.status];
  const waiting = st.status === "late" || st.status === "run";
  const actual = waiting ? now - (st.waitingSince ?? now) : st.startedAt !== undefined && st.endedAt !== undefined ? st.endedAt - st.startedAt : undefined;
  const one = !many ? st.events[0] : undefined;

  return (
    <div className="sdetail">
      <div className="sd-head">
        <h3>{step.title}</h3>
        <SetupCode code={step.stepCode} what="bước" />
        <span className={`sd-state s-${st.status}`}>
          <i />
          {label}
        </span>
      </div>

      <section className="sd-box sd-one">
        <div className="sd-col">
          <h4>Kết quả</h4>
          <dl className="sd-rows">
            {st.status === "skip" ? (
              <div>
                <dt>Trạng thái</dt>
                <dd>
                  <span>Không đi qua bước này</span>
                  <span className="sd-sub">
                    {Object.values(jd.eval.steps).some((x) => x.status === "late" || x.status === "run")
                      ? "Chưa tới lượt: hành trình đang dừng ở bước phía trước."
                      : "Bước rẽ nhánh phía trước đã chọn đường khác."}
                  </span>
                </dd>
              </div>
            ) : null}
            {actual !== undefined ? (
              <div>
                <dt>Thời gian / SLA</dt>
                <dd>
                  <SlaMeter actual={actual} sla={step.slaMs} live={waiting} failed={st.status === "fail"} />
                  <span className="sd-sub">SLA {fmtDur(step.slaMs)} là thời gian tối đa cho riêng bước này.</span>
                </dd>
              </div>
            ) : null}
            {waiting ? (
              <>
                <div>
                  <dt>Bắt đầu chờ</dt>
                  <dd>
                    <span className="num">{fmtTime(st.waitingSince!)}</span>
                    <span className="sd-sub">Lúc bước trước xong. Chưa có event của bước này.</span>
                  </dd>
                </div>
                <div>
                  <dt>Hạn SLA</dt>
                  <dd className="num">{fmtTime(st.dueAt!)}</dd>
                </div>
              </>
            ) : null}
            {one ? (
              <>
                <div>
                  <dt>Lúc chạy</dt>
                  <dd className="num">
                    {fmtTime(one.startedAt)} → {fmtTime(one.endedAt)}
                  </dd>
                </div>
                {one.tid ? (
                  <div>
                    <dt>Mã giao dịch</dt>
                    <dd>
                      <SetupCode code={one.tid} what="giao dịch" />
                    </dd>
                  </div>
                ) : null}
                {one.error ? (
                  <div>
                    <dt>Lỗi</dt>
                    <dd>
                      <ErrorBox e={one} />
                    </dd>
                  </div>
                ) : null}
              </>
            ) : null}
            {many ? (
              <div>
                <dt>Các lần chạy</dt>
                <dd>
                  <ul className="sd-runs">
                    {st.events.map((e, i) => (
                      <RunRow key={i} e={e} />
                    ))}
                  </ul>
                </dd>
              </div>
            ) : null}
            {warn.map((w, i) => (
              <div key={i}>
                <dt>Lưu ý</dt>
                <dd className="sd-warn">Event lệch catalog: {w.message}. Bước này bị bỏ qua khi tính đường đi.</dd>
              </div>
            ))}
          </dl>
          {kids.map((k) => (
            <button type="button" key={k.journey.journeyId} className="kid-link" onClick={() => onOpenJourney(k.journey.journeyId)}>
              <Icon name="layers" size={15} />
              <span>
                <span className="sd-sub">Hành trình con</span>
                <b>{k.flow.name}</b>
              </span>
              <span className={`sd-state s-${k.eval.overall}`}>
                <i />
                {OVERALL_LABEL[k.eval.overall as keyof typeof OVERALL_LABEL]}
              </span>
              <Icon name="next" size={15} />
            </button>
          ))}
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

      {st.events.length ? <TechDetails events={st.events} /> : null}
    </div>
  );
}

/** Thời gian thực tế so với SLA của bước: "1m 50s / 30s", thanh 0 → 2× SLA, vạch giữa là hạn */
function SlaMeter({ actual, sla, live, failed }: { actual: number; sla: number; live: boolean; failed?: boolean }) {
  const over = actual > sla;
  // Bước thất bại: thời gian chỉ để tham khảo, tô trung tính; màu đỏ dành cho hộp lỗi.
  // Cùng quy tắc với khối Thời gian từng bước: đang chạy mà quá SLA là đỏ.
  const tone = failed ? "neutral" : live ? (over ? "late" : "wait") : over ? "over" : "ok";
  return (
    <span className={`slam t-${tone}`}>
      <span className="slam-val num">
        {live ? <span className="live-dot" title="Đang chạy, chưa có event" /> : null}
        <b>{fmtDur(actual)}</b>
        <span className="slam-of">/ {fmtDur(sla)}</span>
      </span>
      <span className="slam-track" aria-hidden="true">
        <i style={{ width: `${Math.max(Math.min(actual / sla / 2, 1) * 100, 2)}%` }} />
        <em />
      </span>
      <span className="slam-tag">{over ? `Quá ${fmtDur(actual - sla)}` : live ? `Còn ${fmtDur(sla - actual)}` : "Trong SLA"}</span>
    </span>
  );
}

/** Lỗi: nội dung, mã lỗi, lỗi của ai */
function ErrorBox({ e }: { e: StepEvent }) {
  const { comp, teamOfComp } = useCatalog();
  const err = e.error!;
  const errComp = err.component ? comp(err.component) : undefined;
  const errTeam = err.component ? teamOfComp(err.component) : undefined;
  return (
    <div className={`sd-err${e.status === "SUCCESS" ? " soft" : ""}`}>
      <p>
        {e.status === "SUCCESS" ? <span className="sd-err-k">Lỗi phụ, bước vẫn xong</span> : null}
        {err.message}
      </p>
      <div className="sd-err-meta">
        <span>
          <span className="sd-k">Mã lỗi</span>
          <code className="code-tag">{err.code}</code>
        </span>
        {errTeam || errComp ? (
          <span>
            <span className="sd-k">Lỗi của</span>
            {errTeam ? <a href={`#/catalog?tab=teams&team=${errTeam.teamCode}`}>Team {errTeam.name}</a> : <b>{errComp?.external ?? errComp?.name}</b>}
          </span>
        ) : null}
      </div>
    </div>
  );
}

/** Một lần chạy trong bước nhiều lần: một dòng gọn, lỗi (nếu có) ngay bên dưới */
function RunRow({ e }: { e: StepEvent }) {
  const ok = e.status === "SUCCESS";
  const dur = Date.parse(e.endedAt) - Date.parse(e.startedAt);
  return (
    <li className={`sd-run s-${ok ? (e.error ? "partial" : "ok") : "fail"}`}>
      <span className="sd-run-line">
        <span className="sd-state">
          <i />
          {ok ? "Thành công" : "Thất bại"}
        </span>
        {e.tid ? <SetupCode code={e.tid} what="giao dịch" /> : null}
        <span className="sd-run-dur num">{fmtDur(dur)}</span>
      </span>
      {e.error ? <ErrorBox e={e} /> : null}
    </li>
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
 * Phần cho kỹ sư, đóng sẵn: hai tab riêng "Dữ liệu event" (bước này gửi gì lên) và "Lời gọi phụ" (trace của bước).
 * Bước chạy nhiều lần thì chọn lần chạy trước.
 */
function TechDetails({ events }: { events: StepEvent[] }) {
  const [run, setRun] = useState(0);
  const [tab, setTab] = useState<"event" | "trace">("event");
  const e = events[Math.min(run, events.length - 1)];
  return (
    <details className="tech">
      <summary>
        <Icon name="next" size={13} className="tech-chev" />
        <span className="tech-title">Chi tiết kỹ thuật</span>
      </summary>
      <div className="tech-body">
        <div className="tech-bar">
          <div className="tech-tabs" role="tablist">
            <button type="button" role="tab" aria-selected={tab === "event"} onClick={() => setTab("event")}>
              Dữ liệu event
            </button>
            <button type="button" role="tab" aria-selected={tab === "trace"} onClick={() => setTab("trace")}>
              Lời gọi phụ
            </button>
          </div>
          {events.length > 1 ? (
            <div className="tech-runs" role="radiogroup" aria-label="Lần chạy">
              {events.map((x, i) => (
                <button key={i} type="button" role="radio" aria-checked={run === i} onClick={() => setRun(i)} title={x.tid ? `TID ${x.tid}` : undefined}>
                  Lần {i + 1}
                </button>
              ))}
            </div>
          ) : null}
        </div>
        {tab === "event" ? (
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
        ) : e.traceId ? (
          <TraceCalls traceId={e.traceId} />
        ) : (
          <NoCalls />
        )}
      </div>
    </details>
  );
}

function NoCalls() {
  return (
    <div className="tech-none">
      <Icon name="route" size={20} />
      <b>Không có lời gọi phụ</b>
      <span>Bước này không gọi sang service nào khác.</span>
    </div>
  );
}

function TraceCalls({ traceId }: { traceId: string }) {
  const { data, loading } = useAsync(() => api.getTrace(traceId), [traceId]);
  return (
    <div className="tech-trace">
      <div className="tech-trace-head">
        <span>Các lời gọi phụ trong trace của bước này</span>
        <Copyable label="trace" value={traceId} />
      </div>
      {loading && !data ? <div className="skeleton-line" /> : null}
      {data && data.length === 0 ? <NoCalls /> : null}
      {data?.length ? (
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
            {data.map((c, i) => (
              <tr key={i}>
                <td>
                  <code>{c.target}</code>
                </td>
                <td>{c.purpose}</td>
                <td>
                  <span className={`call-res ${c.ok ? "ok" : "bad"}`}>{c.ok ? "OK" : c.error ?? "Lỗi"}</span>
                </td>
                <td className="r num">{fmtDur(c.ms)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}
    </div>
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
