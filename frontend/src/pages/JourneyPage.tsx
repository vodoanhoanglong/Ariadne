/*
 * Chi tiết hành trình, cùng khuôn với bản đồ luồng:
 *  1. Đầu trang: luồng nào, trạng thái chung, các mã cần tra (bấm để copy), lúc bắt đầu, chạy bao lâu.
 *     Một dải nói ngay chuyện chính: kẹt / lỗi ở bước nào, team nào lo; hoặc đã xong.
 *     Đặt cạnh kết luận của agent trên cùng một hàng: hai thứ người xem nhìn đầu tiên.
 *  2. Đường đi trên sơ đồ; bấm một bước để xem chi tiết ngay bên dưới.
 *  3. Hành trình con (nếu có) ở khối riêng, không vẽ chung sơ đồ: mỗi dòng một hành trình, bấm để mở.
 *  4. Thời gian từng bước ở cuối trang.
 */
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { api } from "../api/client";
import type { JourneyDetail } from "../types";
import { fmtDay, fmtDur, fmtTime, OVERALL_LABEL } from "../lib/format";
import { flowHref, go, journeyHref, useAsync } from "../lib/hooks";
import { Icon } from "../components/Icon";
import { Pipeline, PipelineLegend } from "../components/Pipeline";
import { StepPanel } from "../components/StepPanel";
import { ErrCode } from "../components/ErrCode";
import { Waterfall, WaterfallLegend } from "../components/Waterfall";
import { AgentCard } from "../components/AgentCard";
import { runTime } from "../domain/evaluate";
import { SetupCode } from "../components/SetupCode";

export function JourneyPage({ id, step }: { id: string; step?: string }) {
  const { data: jd, error, loading } = useAsync(() => api.getJourney(id), [id]);
  const [sel, setSel] = useState<string | null>(null);

  useEffect(() => {
    if (!jd) return;
    const running = Object.values(jd.eval.steps).find((x) => x.status === "run")?.stepCode;
    setSel(step ?? jd.eval.breakPoint?.stepCode ?? running ?? jd.eval.initStep);
  }, [jd, step]);

  const onSelect = useCallback((_jid: string, s: string) => setSel(s), []);
  const onOpen = useCallback((jid: string) => go(journeyHref(jid)), []);
  const showStep = (s: string) => {
    setSel(s);
    setTimeout(() => document.querySelector(".sdetail")?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  };

  if (error)
    return (
      <div className="page">
        <Crumbs />
        <div className="empty risk">{error}</div>
      </div>
    );
  if (!jd || loading)
    return (
      <div className="page wide map-page">
        <Crumbs />
        <div className="skeleton-block" style={{ height: 160 }} />
        <div className="skeleton-block" style={{ height: 320 }} />
      </div>
    );

  const selStep = sel ?? jd.eval.initStep;

  return (
    <div className="page wide map-page">
      <Crumbs title={jd.flow.name} />
      <div className="jtop">
        <Header jd={jd} onShowStep={showStep} />
        <AgentCard jd={jd} />
      </div>

      <section className="card map-card">
        <div className="card-head">
          <h2>Đường đi</h2>
          <PipelineLegend mode="journey" />
        </div>
        <Pipeline
          mode="journey"
          flow={jd.flow}
          journey={jd}
          selected={`${jd.journey.journeyId}:${selStep}`}
          onSelect={onSelect}
        />
        <StepPanel jd={jd} stepCode={selStep} onOpenJourney={onOpen} />
      </section>

      {jd.parent ? <ParentJourney jd={jd} /> : null}
      {jd.children.length ? <ChildJourneys jd={jd} /> : null}

      <section className="card jtime">
        <div className="card-head">
          <h2>Thời gian từng bước</h2>
          <WaterfallLegend />
        </div>
        <Waterfall jd={jd} selected={selStep} onSelect={showStep} />
      </section>
    </div>
  );
}

function Crumbs({ title }: { title?: string }) {
  return (
    <nav className="crumbs" aria-label="Đường dẫn">
      <a href="#/search">Tra cứu</a>
      {title ? (
        <>
          <Icon name="next" size={13} />
          <span aria-current="page">{title}</span>
        </>
      ) : null}
    </nav>
  );
}

function Header({ jd, onShowStep }: { jd: JourneyDetail; onShowStep: (s: string) => void }) {
  const j = jd.journey;
  const ev = jd.eval;
  const start = Date.parse(j.startedAt);
  const { ran: dur, live: waiting } = runTime(jd);
  // Mỗi hành trình thuộc đúng một version: bản có hiệu lực lúc nó bắt đầu
  const ver = `v${jd.flow.version}`;

  return (
    <section className="card map-card">
      <header className="map-head">
        <div className="map-head-main">
          <h1 className="map-title">{jd.flow.name}</h1>
          <div className="jflow-tags">
            <SetupCode code={jd.flow.flowCode} what="luồng" />
            <a className="ver-btn" href={flowHref(jd.flow.flowCode, jd.flow.version)} title={`Xem bản đồ luồng ${ver}`}>
              <Icon name="map" size={13} />
              {ver}
            </a>
          </div>
        </div>
        <span className={`jstate s-${ev.overall}`}>
          <i />
          {OVERALL_LABEL[ev.overall as keyof typeof OVERALL_LABEL]}
        </span>
      </header>
          <dl className="map-meta">
            <div>
              <dt>Mã hành trình</dt>
              <dd>
                <SetupCode code={j.journeyId} what="hành trình" />
              </dd>
            </div>
            <div>
              <dt>Mã khách hàng</dt>
              <dd>
                <SetupCode code={j.agentId} what="khách hàng" />
              </dd>
            </div>
            <div>
              <dt>Bắt đầu</dt>
              <dd className="num">
                {fmtTime(start)} <span className="meta-sub">{fmtDay(start)}</span>
              </dd>
            </div>
            <div>
              <dt>{waiting ? "Đã chạy" : "Tổng thời gian"}</dt>
              <dd className="num">{fmtDur(dur)}</dd>
            </div>
          </dl>
      {/* Ba khối tên / thông tin / ghi chú giãn đều theo chiều cao khối Kết luận bên cạnh */}
      <div className="jhead-notes">
        <MainNote jd={jd} onShowStep={onShowStep} />
      </div>
    </section>
  );
}

/** Hành trình cha: khối riêng dưới sơ đồ, cùng chỗ với khối Hành trình con. Bấm để mở hành trình cha tại bước đã gọi */
function ParentJourney({ jd }: { jd: JourneyDetail }) {
  const p = jd.parent!;
  return (
    <section className="card jkids">
      <div className="card-head">
        <h2>Hành trình cha</h2>
      </div>
      <a className="jparent" href={journeyHref(p.journeyId, jd.journey.parentStepCode)}>
        <span className="jkid-flow">
          <Icon name="layers" size={15} />
          <b>{p.flowName}</b>
          <code className="code-tag">{p.flowCode}</code>
        </span>
        <span className="jkid-from">Gọi từ bước {p.stepTitle}</span>
        <span className="srow-chev">
          <Icon name="next" size={16} />
        </span>
      </a>
    </section>
  );
}

/** Hành trình con: khối riêng dưới sơ đồ. Mỗi dòng: luồng nào, gọi từ bước nào, tình trạng, lúc nào, bao lâu */
function ChildJourneys({ jd }: { jd: JourneyDetail }) {
  return (
    <section className="card jkids">
      <div className="card-head">
        <h2>Hành trình con</h2>
        <span className="scount">{jd.children.length}</span>
      </div>
      <div className="jkid jkid-head" aria-hidden="true">
        <span>Luồng</span>
        <span>Gọi từ bước</span>
        <span>Tình trạng</span>
        <span>Bắt đầu</span>
        <span className="r">Thời gian</span>
        <span />
      </div>
      {jd.children.map((c) => {
        const from = jd.flow.steps.find((s) => s.stepCode === c.journey.parentStepCode);
        const start = Date.parse(c.journey.startedAt);
        const { ran, live } = runTime(c);
        return (
          <a key={c.journey.journeyId} className={`jkid s-${c.eval.overall}`} href={journeyHref(c.journey.journeyId)}>
            <span className="jkid-flow">
              <Icon name="layers" size={15} />
              <b>{c.flow.name}</b>
              <code className="code-tag">{c.flow.flowCode}</code>
            </span>
            <span className="jkid-from">{from?.title ?? c.journey.parentStepCode}</span>
            <span className="sstat">
              <i />
              {OVERALL_LABEL[c.eval.overall as keyof typeof OVERALL_LABEL]}
            </span>
            <span className="num">{fmtTime(start)}</span>
            <span className="r num">
              {live ? <span className="live-dot" /> : null}
              {fmtDur(ran)}
            </span>
            <span className="srow-chev">
              <Icon name="next" size={16} />
            </span>
          </a>
        );
      })}
    </section>
  );
}

/** Dải nói chuyện chính của hành trình, một dòng: gãy ở đâu / đang chạy ở đâu / đã xong. Chi tiết xem ở "Xem bước" */
function MainNote({ jd, onShowStep }: { jd: JourneyDetail; onShowStep: (s: string) => void }) {
  const b = jd.eval.breakPoint;
  const run = Object.values(jd.eval.steps).find((x) => x.status === "run");
  const titleOf = (code: string) => jd.flow.steps.find((s) => s.stepCode === code)?.title ?? code;
  let tone = "t-ok";
  let icon = "check";
  let text: ReactNode = (
    <>
      <b>Hoàn tất</b>, không có bước lỗi
    </>
  );
  let tag: ReactNode = null;
  let stepToShow: string | undefined;
  if (b) {
    const st = jd.eval.steps[b.stepCode];
    tone = b.status === "partial" ? "t-draft" : "t-risk";
    icon = b.status === "late" ? "clock" : "alert";
    const verb = b.status === "late" ? "Kẹt tại" : b.status === "partial" ? "Lỗi một phần tại" : "Lỗi tại";
    text = (
      <b>
        {verb} {b.title}
      </b>
    );
    // Một tag cùng kiểu: kẹt thì "Quá SLA", lỗi làm dừng hành trình thì mã lỗi (luôn chỉ một).
    // Xong một phần có thể nhiều mã lỗi nên không hiện ở đây, bấm "Xem bước" để xem chi tiết.
    tag =
      b.status === "late" && st ? (
        <ErrCode code="Quá SLA" tone="risk" mono={false} />
      ) : b.status === "fail" && b.errorCode ? (
        <ErrCode code={b.errorCode} tone="risk" />
      ) : null;
    stepToShow = b.stepCode;
  } else if (run) {
    tone = "t-switch";
    icon = "loader";
    text = (
      <>
        Đang chạy ở <b>{titleOf(run.stepCode)}</b>
      </>
    );
    stepToShow = run.stepCode;
  }
  return (
    <div className={`vnote vnote-one ${tone}`}>
      <Icon name={icon} size={15} className={icon === "loader" ? "spin" : undefined} />
      <span className="vnote-text">{text}</span>
      {tag}
      {stepToShow ? (
        <button type="button" className="vnote-act" onClick={() => onShowStep(stepToShow!)}>
          Xem bước <Icon name="next" size={13} />
        </button>
      ) : null}
    </div>
  );
}
