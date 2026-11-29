/*
 * Chi tiết hành trình, cùng khuôn với bản đồ luồng:
 *  1. Đầu trang: luồng nào, trạng thái chung, các mã cần tra (bấm để copy), lúc bắt đầu, chạy bao lâu.
 *     Một dải nói ngay chuyện chính: kẹt / lỗi ở bước nào, team nào lo; hoặc đã xong.
 *     Đặt cạnh kết luận của agent trên cùng một hàng: hai thứ người xem nhìn đầu tiên.
 *  2. Đường đi trên sơ đồ; bấm một bước để xem chi tiết ngay bên dưới.
 *  3. Thời gian từng bước.
 *  4. Hành trình con (nếu có), khối riêng, không vẽ chung sơ đồ: mỗi dòng một hành trình, bấm để mở.
 *     Khối Kết quả của bước gọi chỉ có link nhảy xuống bảng này (không lặp lại danh sách).
 *  5. Hành trình cha (nếu có) ở dưới cùng.
 */
import { useCallback, useEffect, useState } from "react";
import { api } from "../api/client";
import type { JourneyDetail, OverallStatus } from "../types";
import { fmtDay, fmtDur, fmtTime, OVERALL_LABEL } from "../lib/format";
import { flowHref, journeyHref, useAsync } from "../lib/hooks";
import { Icon } from "../components/Icon";
import { Pipeline, PipelineLegend } from "../components/Pipeline";
import { StepPanel } from "../components/StepPanel";
import { Waterfall, WaterfallLegend } from "../components/Waterfall";
import { AgentCard } from "../components/AgentCard";
import { focusSteps, runTime } from "../domain/evaluate";
import { SetupCode } from "../components/SetupCode";

export function JourneyPage({ id, step }: { id: string; step?: string }) {
  const { data: jd, error, loading } = useAsync(() => api.getJourney(id), [id]);
  const [sel, setSel] = useState<string | null>(null);

  useEffect(() => {
    if (!jd) return;
    // Mở trang: chọn sẵn bước đầu tiên mang trạng thái chung (cùng bước với "Xem bước" ở dải trạng thái)
    setSel(step ?? focusSteps(jd)[0] ?? jd.eval.initStep);
  }, [jd, step]);

  const onSelect = useCallback((_jid: string, s: string) => setSel(s), []);
  // Bấm "N hành trình con" ở khối Kết quả: cuộn xuống bảng Hành trình con, tô sáng các dòng gọi từ bước đó một lúc
  const [flash, setFlash] = useState<string | null>(null);
  useEffect(() => {
    if (!flash) return;
    const t = window.setTimeout(() => setFlash(null), 1800);
    return () => window.clearTimeout(t);
  }, [flash]);
  const showChildren = useCallback((s: string) => {
    document.getElementById("journey-children")?.scrollIntoView({ behavior: "smooth", block: "start" });
    setFlash(s);
  }, []);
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
        <StepPanel jd={jd} stepCode={selStep} onShowChildren={showChildren} />
      </section>


      <section className="card jtime">
        <div className="card-head">
          <h2>Thời gian từng bước</h2>
          <WaterfallLegend />
        </div>
        <Waterfall jd={jd} selected={selStep} onSelect={showStep} />
      </section>

      {jd.children.length ? <ChildJourneys jd={jd} flash={flash} /> : null}
      {jd.parent ? <ParentJourney jd={jd} /> : null}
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

/** Hành trình cha: khối riêng ở dưới cùng trang. Bấm để mở hành trình cha tại bước đã gọi */
function ParentJourney({ jd }: { jd: JourneyDetail }) {
  const p = jd.parent!;
  return (
    <section className="card jkids">
      <div className="card-head">
        <h2>Hành trình cha</h2>
      </div>
      {/* Chỉ một mũi tên trở về, không cần chữ; tên bước đã gọi nằm ở nhãn cho trình đọc màn hình và tooltip */}
      <a
        className="jparent"
        href={journeyHref(p.journeyId, jd.journey.parentStepCode)}
        title={`Về hành trình cha, bước ${p.stepTitle}`}
        aria-label={`Về hành trình cha ${p.flowName}, bước ${p.stepTitle}`}
      >
        <span className="jkid-flow">
          <Icon name="layers" size={15} />
          <b>{p.flowName}</b>
          <code className="code-tag">{p.flowCode}</code>
        </span>
        <span className="jparent-back">
          <Icon name="return" size={15} />
        </span>
      </a>
    </section>
  );
}

/** Hành trình con: khối riêng ở cuối trang. Mỗi dòng: luồng nào, gọi từ bước nào, tình trạng, lúc nào, bao lâu */
function ChildJourneys({ jd, flash }: { jd: JourneyDetail; flash: string | null }) {
  return (
    <section className="card jkids" id="journey-children">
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
          <a
            key={c.journey.journeyId}
            className={`jkid s-${c.eval.overall}${flash && flash === c.journey.parentStepCode ? " is-flash" : ""}`}
            href={journeyHref(c.journey.journeyId)}
          >
            {/* Bảng không lặp icon ở từng dòng. Luồng và bước gọi cùng một kiểu: tên trên, code dưới */}
            <span className="jkid-nc jkid-flow">
              <b>{c.flow.name}</b>
              <code className="code-tag">{c.flow.flowCode}</code>
            </span>
            <span className="jkid-nc">
              <b>{from?.title ?? c.journey.parentStepCode}</b>
              <code className="code-tag">{c.journey.parentStepCode}</code>
            </span>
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

/**
 * Dải trạng thái chung: một dòng, cùng một kiểu cho mọi biến thể (icon + chữ + "Xem bước"). Không liệt kê lỗi, không mã lỗi:
 * muốn biết chi tiết thì bấm "Xem bước" (trỏ vào bước đầu tiên mang trạng thái chung) hoặc nhìn sơ đồ.
 * Nhiều bước cùng trạng thái chung thì ghi tổng số bước thay cho tên ("Lỗi tại 2 bước") để CS biết không chỉ một chỗ.
 */
const NOTE: Record<OverallStatus, { tone: string; icon: string; verb: string; after?: string }> = {
  late: { tone: "t-risk", icon: "clock", verb: "Kẹt tại", after: "Kẹt sau" },
  fail: { tone: "t-risk", icon: "alert", verb: "Lỗi tại" },
  run: { tone: "t-switch", icon: "loader", verb: "Đang chạy ở", after: "Đang chạy sau" },
  partial: { tone: "t-draft", icon: "alert", verb: "Lỗi một phần tại" },
  ok: { tone: "t-ok", icon: "check", verb: "Hoàn tất" },
};

function MainNote({ jd, onShowStep }: { jd: JourneyDetail; onShowStep: (s: string) => void }) {
  const n = NOTE[jd.eval.overall];
  const focus = focusSteps(jd);
  const first = focus[0];
  // Một bước thì gọi tên bước; nhiều bước cùng trạng thái thì ghi tổng số bước ("Lỗi một phần tại 2 bước").
  // Xem bước vẫn trỏ vào bước đầu tiên, các bước còn lại nhìn trên sơ đồ.
  const title = focus.length > 1 ? `${focus.length} bước` : first ? (jd.flow.steps.find((s) => s.stepCode === first)?.title ?? first) : undefined;
  // Bước đầu tiên là bước rẽ nhánh đã xong (đang chờ một trong các nhánh): "Đang chạy sau X" / "Kẹt sau X"
  const verb = first && jd.eval.steps[first]?.status !== jd.eval.overall && n.after ? n.after : n.verb;
  return (
    <div className={`vnote vnote-one ${n.tone}`}>
      <Icon name={n.icon} size={15} className={n.icon === "loader" ? "spin" : undefined} />
      <span className="vnote-text">
        <b>
          {verb}
          {title ? ` ${title}` : ""}
        </b>
      </span>
      {first ? (
        <button type="button" className="vnote-act" onClick={() => onShowStep(first)}>
          Xem bước <Icon name="next" size={13} />
        </button>
      ) : null}
    </div>
  );
}
