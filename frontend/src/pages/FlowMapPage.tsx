/*
 * Bản đồ luồng: trang chi tiết của một luồng, mở từ Catalog › Luồng hoặc từ một hành trình.
 *  - Đầu trang: tên luồng, mã luồng, owner, nút chọn phiên bản (popup), một dải ghi chú khi xem bản nháp hoặc bản đã ngừng.
 *  - Mỗi luồng chỉ có một bản đang chạy; hành trình thuộc bản có hiệu lực lúc nó bắt đầu (domain/version.ts).
 *  - Thay đổi so với bản trước chỉ tô trên sơ đồ (bước mới, bước sửa, đường mới), chú thích giải nghĩa.
 *  - Mỗi khối có tên, mã bước, SLA, team. Bấm khối để xem chi tiết bước ngay dưới sơ đồ.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { api } from "../api/client";
import type { FlowStep, FlowSummary, FlowVersion, FlowVersionSummary } from "../types";
import { fmtDay, fmtDur, fmtHM } from "../lib/format";
import { flowHref, go, useAsync, useCatalog } from "../lib/hooks";
import { diffFlow, type FlowDiff } from "../domain/diff";
import { initStepOf, outEdges, seqOutEdges } from "../domain/evaluate";
import { Icon } from "../components/Icon";
import { Pipeline, PipelineLegend, type MapDiff } from "../components/Pipeline";
import { ChannelChip, Person } from "../components/StepPanel";
import { SetupCode } from "../components/SetupCode";

const liveOf = (f: FlowSummary) => f.versions.filter((v) => v.status === "PUBLISHED").at(-1);
const when = (iso?: string) => (iso ? `${fmtDay(iso)} ${fmtHM(iso)}` : "");

function pickVersion(f: FlowSummary, ver?: number) {
  if (ver && f.versions.some((v) => v.version === ver)) return ver;
  return (liveOf(f) ?? f.versions.at(-1)!).version;
}

type Tone = "live" | "old" | "draft";

/**
 * SLA tối đa: tổng SLA theo đường dài nhất từ bước đầu tới bước cuối, coi mỗi bước dùng hết SLA của nó.
 * = thời gian lâu nhất một giao dịch có thể đi hết luồng mà chưa bước nào quá hạn.
 * Chỉ đi theo đường tuần tự: bước được gọi đồng bộ chạy bên trong bước gọi nó, SLA của bước gọi đã gồm thời gian chờ.
 */
function maxSla(fv: FlowVersion): { ms: number; path: string[] } {
  const out = seqOutEdges(fv);
  const sla = Object.fromEntries(fv.steps.map((s) => [s.stepCode, s.slaMs]));
  const memo: Record<string, { ms: number; path: string[] }> = {};
  const walk = (c: string): { ms: number; path: string[] } => {
    if (memo[c]) return memo[c];
    const best = (out[c] ?? []).map(walk).sort((a, b) => b.ms - a.ms)[0];
    return (memo[c] = { ms: (sla[c] ?? 0) + (best?.ms ?? 0), path: [c, ...(best?.path ?? [])] });
  };
  return walk(initStepOf(fv));
}

/** Nhãn trạng thái của một bản. Mỗi luồng chỉ có một bản đang chạy */
function stateOf(v: FlowVersionSummary): { tone: Tone; label: string } {
  if (v.status === "DRAFT") return { tone: "draft", label: "Bản nháp" };
  if (v.status === "RETIRED") return { tone: "old", label: "Đã ngừng" };
  return { tone: "live", label: "Đang chạy" };
}

export function FlowMapPage({ code, ver }: { code?: string; ver?: number }) {
  const { catalog, team } = useCatalog();
  const flows = catalog?.flows ?? [];
  const flow = flows.find((f) => f.flowCode === code) ?? flows[0];
  const version = flow ? pickVersion(flow, ver) : undefined;
  const { data: fv, loading } = useAsync(
    () => (flow && version ? api.getFlowVersion(flow.flowCode, version) : Promise.resolve(undefined)),
    [flow?.flowCode, version],
  );
  const baseVer = fv?.flowCode === flow?.flowCode ? fv?.baseVersion : undefined;
  const base = useAsync(
    () => (flow && baseVer ? api.getFlowVersion(flow.flowCode, baseVer) : Promise.resolve(undefined)),
    [flow?.flowCode, baseVer],
  );
  const ready = !!fv && !!flow && fv.flowCode === flow.flowCode && fv.version === version;

  const [selStep, setSelStep] = useState<string | undefined>();
  useEffect(() => setSelStep(undefined), [flow?.flowCode, version]);
  const onSelect = useCallback((_j: string, s: string) => setSelStep(s), []);

  const diff = useMemo(() => {
    if (!ready || !base.data || base.data.version !== baseVer) return undefined;
    return diffFlow(base.data, fv!);
  }, [ready, fv, base.data, baseVer]);
  const mapDiff = useMemo<MapDiff | undefined>(
    () =>
      diff && version
        ? {
            added: new Set(diff.addedSteps.map((s) => s.stepCode)),
            changed: new Set(diff.changedSteps.map((c) => c.stepCode)),
            newEdges: new Set(diff.addedEdges.map(([a, b]) => `${a}>${b}`)),
            removedSteps: diff.removedSteps,
            removedEdges: diff.removedEdges.map(([fromStep, toStep]) => ({ fromStep, toStep })),
          }
        : undefined,
    [diff, version],
  );

  if (!flow || !version) return <div className="page"><div className="skeleton-block" style={{ height: 300 }} /></div>;
  const cur = flow.versions.find((v) => v.version === version)!;
  const owner = team(flow.ownerTeam);
  const step = ready ? (fv!.steps.find((s) => s.stepCode === selStep) ?? fv!.steps.find((s) => s.stepCode === initStepOf(fv!))) : undefined;
  const hasDiff = !!diff && !diff.empty;

  return (
    <div className="page wide map-page">
      <nav className="crumbs" aria-label="Đường dẫn">
        <a href="#/catalog?tab=flows">Catalog</a>
        <Icon name="next" size={13} />
        <a href={`#/catalog?tab=flows&flow=${flow.flowCode}`}>Luồng</a>
        <Icon name="next" size={13} />
        <span aria-current="page">{flow.name}</span>
      </nav>

      <section className="card map-card">
        <header className="map-head">
          <div className="map-head-main">
            <div className="map-title-row">
              <h1 className="map-title">{flow.name}</h1>
              <SetupCode code={flow.flowCode} what="luồng" />
            </div>
            <p className="map-desc">{flow.description}</p>
            <dl className="map-meta">
              <div>
                <dt>Owner</dt>
                <dd>{owner ? <a href={`#/catalog?tab=teams&team=${owner.teamCode}`}>{owner.name}</a> : "—"}</dd>
              </div>
              {cur.status === "DRAFT" ? null : (
                <div>
                  <dt>Hiệu lực</dt>
                  <dd className="num">
                    {`${cur.activeFrom ? when(cur.activeFrom) : "chờ giao dịch đầu"} → ${cur.activeTo ? when(cur.activeTo) : "nay"}`}
                  </dd>
                </div>
              )}
              <div>
                <dt>Số bước</dt>
                <dd className="num">{fv && ready ? fv.steps.length : cur.stepCount}</dd>
              </div>
              {ready ? <MaxSla fv={fv!} /> : null}
            </dl>
          </div>
          <VersionPicker flow={flow} version={version} />
        </header>
        <VersionNotice flow={flow} v={cur} diff={diff} />
      </section>

      <section className="card map-card">
        <div className="card-head">
          <h2>Sơ đồ các bước</h2>
          <PipelineLegend mode="map" withDiff={hasDiff} />
        </div>
        {ready ? (
          <Pipeline mode="map" flow={fv!} selected={step?.stepCode} onSelect={onSelect} diff={mapDiff} />
        ) : (
          <div className="skeleton-block" style={{ height: 260 }} aria-busy={loading} />
        )}
        {ready && step ? <StepDetail fv={fv!} step={step} diff={diff} onSel={setSelStep} /> : null}
      </section>
    </div>
  );
}

function MaxSla({ fv }: { fv: FlowVersion }) {
  const m = useMemo(() => maxSla(fv), [fv]);
  const title = (c: string) => fv.steps.find((s) => s.stepCode === c)?.title ?? c;
  return (
    <div title={`Cộng SLA theo đường dài nhất, mỗi bước dùng hết SLA:\n${m.path.map(title).join(" → ")}`}>
      <dt>SLA tối đa</dt>
      <dd className="num">{fmtDur(m.ms)}</dd>
    </div>
  );
}

/* ---------- Chọn phiên bản ---------- */

function VersionPicker({ flow, version }: { flow: FlowSummary; version: number }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as globalThis.Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);
  const cur = flow.versions.find((v) => v.version === version)!;
  const st = stateOf(cur);
  const rows = [...flow.versions].reverse();
  return (
    <div className="vpick" ref={ref}>
      <button type="button" className="vpick-btn" onClick={() => setOpen(!open)} aria-expanded={open} aria-haspopup="listbox">
        <span className={`vdot t-${st.tone}`} />
        <b>v{version}</b>
        <span className="vpick-st">{st.label}</span>
        <Icon name="next" size={14} className="vpick-chev" />
      </button>
      {open ? (
        <div className="vpop" role="listbox" aria-label="Các phiên bản">
          <div className="vpop-head">{flow.versions.length} phiên bản</div>
          {rows.map((v) => {
            const s = stateOf(v);
            // Bản nháp chưa có hiệu lực: chỉ hiện nhãn Nháp
            const span = v.status === "DRAFT" ? null : `${v.activeFrom ? when(v.activeFrom) : "chờ giao dịch đầu"} → ${v.activeTo ? when(v.activeTo) : "nay"}`;
            return (
              <button
                key={v.version}
                type="button"
                role="option"
                aria-selected={v.version === version}
                className="vpop-row"
                onClick={() => {
                  setOpen(false);
                  go(flowHref(flow.flowCode, v.version));
                }}
              >
                {/* Chấm màu + số bản; bên phải: trạng thái bằng chữ cùng màu, dòng dưới là hiệu lực */}
                <b className="vpop-ver">
                  <span className={`vdot t-${s.tone}`} />v{v.version}
                </b>
                <span className="vpop-main">
                  <span className={`vpop-st t-${s.tone}`}>{s.label}</span>
                  {span ? <span className="vpop-span num">{span}</span> : null}
                </span>
                {v.version === version ? <Icon name="check" size={15} className="vpop-check" /> : null}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

/* ---------- Ghi chú cho bản đang xem: chỉ khi đã ngừng hoặc còn nháp ---------- */

/**
 * Bản nháp: nhắc đúng thời điểm publish theo loại thay đổi so với bản trước.
 *  - Thêm bước: publish sau khi deploy xong (publish sớm thì máy chưa deploy không bắn event bước mới, báo kẹt giả).
 *  - Bỏ bước: publish trước khi deploy (publish muộn thì máy đã deploy không bắn event bước cũ, báo kẹt giả).
 *  - Vừa thêm vừa bỏ: hai thời điểm ngược nhau, nên tách làm hai bản.
 *  - Chỉ sửa: lúc nào cũng được.
 */
function publishRule(diff?: FlowDiff): string {
  if (!diff) return "Bản nháp";
  const add = diff.addedSteps.length > 0;
  const del = diff.removedSteps.length > 0;
  if (add && del) return "Có cả bước mới và bước bị loại bỏ. Cần tách thành hai bản để publish riêng.";
  if (add) return "Có bước mới. Chỉ publish khi các service liên quan đã deploy hoàn tất.";
  if (del) return "Có bước bị loại bỏ. Cần publish trước khi các service liên quan bắt đầu deploy.";
  return "Chỉ cập nhật thông tin bước. Có thể publish bất cứ lúc nào.";
}

function VersionNotice({ flow, v, diff }: { flow: FlowSummary; v: FlowVersionSummary; diff?: FlowDiff }) {
  const st = stateOf(v);
  const live = liveOf(flow);
  let icon = "clock";
  let text: ReactNode;
  let action: { href: string; label: string } | undefined;
  if (st.tone === "draft") {
    icon = "edit";
    text = publishRule(diff);
    action = { href: `#/catalog?tab=flows&flow=${flow.flowCode}`, label: "Mở Catalog" };
  } else if (st.tone === "old") {
    text = "Giao dịch bắt đầu trong thời gian hiệu lực vẫn xem theo bản này.";
    if (live) action = { href: flowHref(flow.flowCode, live.version), label: `Xem bản đang chạy v${live.version}` };
  } else return null;
  return (
    <div className={`vnote t-${st.tone}`}>
      <Icon name={icon} size={15} />
      <span className="vnote-text">{text}</span>
      {action ? (
        <a className="vnote-act" href={action.href}>
          {action.label} <Icon name="next" size={13} />
        </a>
      ) : null}
    </div>
  );
}

/** SLA của bước: "⏱ 4s"; bản này có đổi thì "⏱ 2s → 4s", giá trị mới tô màu "Bước sửa" */
function SlaValue({ ms, fromMs }: { ms: number; fromMs?: number }) {
  const changed = fromMs !== undefined && fromMs !== ms;
  return (
    <span className="sla-v">
      <Icon name="clock" size={14} />
      {changed ? (
        <>
          <span className="sla-old num">{fmtDur(fromMs)}</span>
          <span className="sla-arrow" aria-hidden="true">→</span>
        </>
      ) : null}
      <b className={`num${changed ? " is-mod" : ""}`}>{fmtDur(ms)}</b>
    </span>
  );
}

/* ---------- Chi tiết bước đang chọn ---------- */

function StepDetail({ fv, step, diff, onSel }: { fv: FlowVersion; step: FlowStep; diff?: FlowDiff; onSel: (s: string) => void }) {
  const { comp, team, teamOfComp } = useCatalog();
  const out = outEdges(fv);
  const title = (c: string) => fv.steps.find((s) => s.stepCode === c)?.title ?? c;
  const ins = fv.edges.filter((e) => e.toStep === step.stepCode).map((e) => e.fromStep);
  const outs = out[step.stepCode] ?? [];
  const c = comp(step.componentCode);
  const t = step.teamOverride ? team(step.teamOverride) : teamOfComp(step.componentCode);
  const added = diff?.addedSteps.some((s) => s.stepCode === step.stepCode);
  const changed = diff?.changedSteps.find((x) => x.stepCode === step.stepCode);
  // Phần nào bị sửa so với bản trước thì tô cùng màu với nhãn "Bước sửa"
  const slaChange = changed?.fields.find((f) => f.field === "sla");
  const titleMod = !!changed?.fields.some((f) => f.field === "title");
  const compMod = !!changed?.fields.some((f) => f.field === "component");
  const chips = (list: string[], empty: string) =>
    list.length ? (
      // Nhiều bước ở cùng một phía luôn là "một trong các bước" (rẽ nhánh hoặc gộp nhánh), nên nối bằng "hoặc"
      <span className="sd-chips">
        {list.map((s, i) => (
          <span key={s} className="sd-chip-wrap">
            {i ? <span className="sd-or">hoặc</span> : null}
            <button type="button" className="sd-chip" onClick={() => onSel(s)}>
              {title(s)}
            </button>
          </span>
        ))}
      </span>
    ) : (
      <span className="muted">{empty}</span>
    );
  return (
    <div className="sdetail">
      <div className="sd-head">
        <h3 className={titleMod ? "is-mod" : undefined}>{step.title}</h3>
        <SetupCode code={step.stepCode} what="bước" />
        {step.stepCode === initStepOf(fv) ? <span className="sd-tag t-accent">Bước đầu</span> : null}
        {outs.length > 1 ? <span className="sd-tag">Rẽ nhánh</span> : null}
        {added ? <span className="sd-tag t-new">Bước mới</span> : null}
        {changed ? <span className="sd-tag t-warn">Bước sửa</span> : null}
      </div>
      <div className="sd-body">
        <section className="sd-box">
          <h4>Phụ trách</h4>
          <dl className="sd-rows">
            <div>
              <dt>Service</dt>
              <dd>
                <a className={compMod ? "is-mod" : undefined} href={`#/catalog?tab=components&comp=${step.componentCode}`}>
                  {c?.name ?? step.componentCode}
                </a>
                {c?.description ? <span className="sd-sub">{c.description}</span> : null}
              </dd>
            </div>
            <div>
              <dt>Team</dt>
              <dd>
                {t ? <a href={`#/catalog?tab=teams&team=${t.teamCode}`}>{t.name}</a> : <span className="muted">{c?.external ?? "Bên ngoài MoMo"}</span>}
              </dd>
            </div>
            {t ? (
              <>
                <div>
                  <dt>PIC</dt>
                  <dd>
                    <Person name={t.picDefault} />
                  </dd>
                </div>
                <div>
                  <dt>Kênh trực</dt>
                  <dd>
                    <ChannelChip channel={t.contactChannel} url={t.contactUrl} />
                  </dd>
                </div>
              </>
            ) : null}
            <div>
              <dt>SLA</dt>
              <dd>
                <SlaValue ms={step.slaMs} fromMs={slaChange?.fromMs} />
              </dd>
            </div>
          </dl>
        </section>
        <section className="sd-box">
          <h4>Vị trí trong luồng</h4>
          <dl className="sd-path">
            <div className="sd-pr">
              <dt>Trước</dt>
              <span className="sd-dot" />
              <dd>{chips(ins, "Bắt đầu luồng")}</dd>
            </div>
            <div className="sd-pr cur">
              <dt>Bước này</dt>
              <span className="sd-dot" />
              <dd>
                <span className="sd-cur">{step.title}</span>
              </dd>
            </div>
            <div className="sd-pr">
              <dt>Sau</dt>
              <span className="sd-dot" />
              <dd>
                {chips(outs, "Kết thúc luồng")}
              </dd>
            </div>
          </dl>
        </section>
      </div>
    </div>
  );
}
