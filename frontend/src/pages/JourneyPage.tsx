/*
 * Chi tiết hành trình, cùng khuôn với bản đồ luồng:
 *  1. Đầu trang: luồng nào, trạng thái chung, các mã cần tra (bấm để copy), lúc bắt đầu, chạy bao lâu.
 *     Một dải nói ngay chuyện chính: kẹt / lỗi ở bước nào, team nào lo; hoặc đã xong.
 *     Đặt cạnh kết luận của agent trên cùng một hàng: hai thứ người xem nhìn đầu tiên.
 *  2. Đường đi trên sơ đồ; bấm một bước để xem chi tiết ngay bên dưới.
 *  3. Hành trình con (nếu có) ở khối riêng, không vẽ chung sơ đồ: mỗi dòng một hành trình, bấm để mở.
 *  4. Thời gian từng bước ở cuối trang.
 */
import { useCallback, useEffect, useState } from "react";
import { api } from "../api/client";
import type { JourneyDetail } from "../types";
import { fmtDay, fmtDur, fmtTime, OVERALL_LABEL } from "../lib/format";
import { flowHref, go, journeyHref, useAsync, useCatalog } from "../lib/hooks";
import { Icon } from "../components/Icon";
import { Pipeline, PipelineLegend } from "../components/Pipeline";
import { ChannelChip, StepPanel } from "../components/StepPanel";
import { Waterfall } from "../components/Waterfall";
import { AgentCard } from "../components/AgentCard";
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
        <p className="map-tip">Bấm vào một bước để xem chi tiết. Luồng dài thì kéo sơ đồ sang ngang.</p>
        <StepPanel jd={jd} stepCode={selStep} onOpenJourney={onOpen} />
      </section>

      {jd.children.length ? <ChildJourneys jd={jd} /> : null}

      <section className="card jtime">
        <div className="card-head">
          <h2>Thời gian từng bước</h2>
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
  const waiting = ev.overall === "late" || ev.overall === "run";
  const ends = jd.events.map((e) => Date.parse(e.endedAt));
  const start = Date.parse(j.startedAt);
  const dur = (waiting ? jd.evaluatedAt : Math.max(...ends)) - start;
  const passed = Object.values(ev.steps).filter((x) => x.events.length).length;
  const onPath = Object.values(ev.steps).filter((x) => x.status !== "skip").length;
  const ver =
    jd.match.kind === "unsure"
      ? jd.match.alternatives!.map((a) => `v${a.version}`).sort().join(" hoặc ")
      : `v${jd.flow.version}`;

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
            <div>
              <dt>Bước đã qua</dt>
              <dd className="num">
                {passed}/{onPath}
              </dd>
            </div>
          </dl>
        </div>
        <span className={`jstate s-${ev.overall}`}>
          <i />
          {OVERALL_LABEL[ev.overall as keyof typeof OVERALL_LABEL]}
        </span>
      </header>
      {/* Luôn nằm sát đáy khối để mép dưới thẳng hàng với khối Kết luận bên cạnh */}
      <div className="jhead-notes">
        <MainNote jd={jd} onShowStep={onShowStep} />
        {jd.parent ? (
          <a className="vnote t-neutral" href={journeyHref(jd.parent.journeyId, j.parentStepCode)}>
            <Icon name="layers" size={15} />
            <span className="vnote-text">
              Hành trình con của <b>{jd.parent.flowName}</b>, được gọi từ bước <b>{jd.parent.stepTitle}</b>
            </span>
            <span className="vnote-act">
              Mở hành trình cha <Icon name="next" size={13} />
            </span>
          </a>
        ) : null}
        <VersionNote jd={jd} />
      </div>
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
        const live = c.eval.overall === "late" || c.eval.overall === "run";
        const end = live || !c.events.length ? c.evaluatedAt : Math.max(...c.events.map((e) => Date.parse(e.endedAt)));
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
              {fmtDur(end - start)}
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

/** Dải nói chuyện chính của hành trình: gãy ở đâu, ai lo; hoặc đã xong / đang chạy */
function MainNote({ jd, onShowStep }: { jd: JourneyDetail; onShowStep: (s: string) => void }) {
  const { team, comp } = useCatalog();
  const b = jd.eval.breakPoint;
  if (!b) {
    const run = Object.values(jd.eval.steps).find((x) => x.status === "run");
    const runTitle = run ? jd.flow.steps.find((s) => s.stepCode === run.stepCode)?.title : undefined;
    return (
      <div className={`vnote ${run ? "t-switch" : "t-ok"}`}>
        <Icon name={run ? "loader" : "check"} size={15} />
        <span className="vnote-text">
          {run ? (
            <>
              Đang chạy ở bước <b>{runTitle}</b>, chưa có bước nào lỗi.
            </>
          ) : (
            <>
              <b>Hoàn tất.</b> Mọi bước trên đường đi đều xong, không có lỗi.
            </>
          )}
        </span>
        {run ? (
          <button type="button" className="vnote-act" onClick={() => onShowStep(run.stepCode)}>
            Xem bước <Icon name="next" size={13} />
          </button>
        ) : null}
      </div>
    );
  }
  const st = jd.eval.steps[b.stepCode];
  const t = team(b.teamCode);
  const verb = b.status === "late" ? "Kẹt tại" : b.status === "partial" ? "Lỗi một phần tại" : "Lỗi tại";
  return (
    <div className={`vnote ${b.status === "partial" ? "t-draft" : "t-risk"}`}>
      <Icon name={b.status === "late" ? "clock" : "alert"} size={15} />
      <span className="vnote-text vnote-break">
        <b>
          {verb} {b.title}
        </b>
        {b.status === "late" && st?.dueAt ? <span className="vnote-tag">Quá SLA {fmtDur(jd.evaluatedAt - st.dueAt)}</span> : null}
        {b.errorCode ? <code className="code-tag">{b.errorCode}</code> : null}
        <span className="vnote-who">
          <Icon name="users" size={13} />
          {t ? (
            <>
              {t.name}
              <ChannelChip channel={t.contactChannel} url={t.contactUrl} />
            </>
          ) : (
            (comp(b.componentCode)?.external ?? "Bên ngoài MoMo")
          )}
        </span>
      </span>
      <button type="button" className="vnote-act" onClick={() => onShowStep(b.stepCode)}>
        Xem bước <Icon name="next" size={13} />
      </button>
    </div>
  );
}

/** Chỉ hiện khi cần: chưa chắc bản nào, hoặc event không khớp bản nào */
function VersionNote({ jd }: { jd: JourneyDetail }) {
  const m = jd.match;
  if (m.kind === "unsure") {
    const alts = [...(m.alternatives ?? [])].sort((a, b) => a.version - b.version);
    return (
      <div className="vnote t-switch">
        <Icon name="branch" size={15} />
        <span className="vnote-text">
          <b>Chưa chắc đi theo {alts.map((a) => `v${a.version}`).join(" hay ")}.</b> Luồng đang chuyển bản và giao dịch dừng đúng chỗ hai bản khác nhau. Chỉ báo kẹt
          khi quá hạn ở mọi bản.
        </span>
      </div>
    );
  }
  if (m.kind === "mismatch")
    return (
      <div className="vnote t-draft">
        <Icon name="alert" size={15} />
        <span className="vnote-text">
          <b>Event không khớp bản nào của luồng.</b> Đang hiển thị theo v{m.version}; có thể service gửi sai bước hoặc thiếu event.
        </span>
      </div>
    );
  return null;
}
