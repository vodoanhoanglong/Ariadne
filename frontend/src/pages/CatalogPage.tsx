/*
 * Catalog: ba mục con chọn từ menu trái (hoặc tab trên mobile): Luồng, Service, Team.
 * Luồng: mỗi dòng cho biết bản đang chạy và (nếu đang chuyển) thanh % gọn.
 * Mở ra: bảng các bản với trạng thái và khoảng hiệu lực từ → đến. Bấm một bản để sang bản đồ.
 */
import { useEffect, useState } from "react";
import { api } from "../api/client";
import type { Component, FlowSummary, Team } from "../types";
import { fmtDay, fmtHM } from "../lib/format";
import { flowHref, useCatalog, useToast } from "../lib/hooks";
import { Icon } from "../components/Icon";
import { FlowStatusTag } from "../components/Status";
import { ChannelChip } from "../components/StepPanel";
import { SetupCode } from "../components/SetupCode";

export type CatalogTab = "flows" | "components" | "teams";

export const CATALOG_TABS: { k: CatalogTab; label: string; lead: string }[] = [
  { k: "flows", label: "Luồng", lead: "Mỗi luồng đang chạy bản nào. Bấm để xem các bản." },
  { k: "components", label: "Service", lead: "Các màn hình, dịch vụ và đối tác mà một giao dịch đi qua: làm gì, team nào lo, đã gắn SDK chưa." },
  { k: "teams", label: "Team", lead: "Mỗi team lo mảng nào, gọi ở kênh nào, ai phụ trách." },
];

export function CatalogPage({ tab, openFlow, openTeam, openComp }: { tab: CatalogTab; openFlow?: string; openTeam?: string; openComp?: string }) {
  const cur = CATALOG_TABS.find((t) => t.k === tab)!;
  return (
    <div className="page wide">
      <header className="page-head">
        <div>
          <div className="eyebrow">Catalog</div>
          <h1>{cur.label}</h1>
          <p className="lead">{cur.lead}</p>
        </div>
      </header>
      <nav className="seg cat-tabs-mobile" aria-label="Mục catalog">
        {CATALOG_TABS.map((t) => (
          <a key={t.k} href={`#/catalog?tab=${t.k}`} aria-pressed={tab === t.k}>
            {t.label}
          </a>
        ))}
      </nav>

      {tab === "flows" ? <FlowsTab openFlow={openFlow} /> : null}
      {tab === "components" ? <ComponentsTable focus={openComp} /> : null}
      {tab === "teams" ? <TeamsTable focus={openTeam} /> : null}
    </div>
  );
}

/* ---------------- Luồng ---------------- */

const when = (iso?: string) => (iso ? `${fmtDay(iso)} ${fmtHM(iso)}` : "");

function FlowsTab({ openFlow }: { openFlow?: string }) {
  const { catalog } = useCatalog();
  const flows = catalog?.flows ?? [];
  const [open, setOpen] = useState<string | undefined>(openFlow);
  return (
    <section className="card flist">
      <div className="flist-row flist-head" aria-hidden="true">
        <span>Luồng</span>
        <span>Bản</span>
        <span>Trạng thái</span>
        <span>Owner</span>
        <span />
      </div>
      {flows.map((f) => (
        <FlowRow key={f.flowCode} flow={f} open={open === f.flowCode} onToggle={() => setOpen(open === f.flowCode ? undefined : f.flowCode)} />
      ))}
    </section>
  );
}

/** Đang chuyển: bản cũ và bản mới cùng đang chạy */
const liveSwitch = (f: FlowSummary) =>
  f.switching && f.versions.find((v) => v.version === f.switching!.toVersion)?.status === "PUBLISHED" ? f.switching : undefined;

function FlowRow({ flow, open, onToggle }: { flow: FlowSummary; open: boolean; onToggle: () => void }) {
  const { team } = useCatalog();
  const live = flow.versions.filter((v) => v.status === "PUBLISHED").at(-1);
  const sw = liveSwitch(flow);
  return (
    <div className={`flist-item${open ? " is-open" : ""}`}>
      <button type="button" className="flist-row" onClick={onToggle} aria-expanded={open}>
        <span className="fl-name">
          <b>{flow.name}</b>
          <span className="mono muted small">{flow.flowCode}</span>
        </span>
        <span className="fl-ver">
          {sw ? (
            <>
              <span className="v-old">v{sw.fromVersion}</span>
              <Icon name="next" size={13} />
              <span>v{sw.toVersion}</span>
            </>
          ) : live ? (
            <span>v{live.version}</span>
          ) : (
            <span className="muted">—</span>
          )}
        </span>
        <span className="fl-state">
          {sw ? (
            <span className="st-switch" title={`${sw.pct}% giao dịch ${sw.windowMin} phút qua đã đi theo v${sw.toVersion}`}>
              <span className="st-switch-lbl">Đang chuyển</span>
              <span className="st-switch-track" role="progressbar" aria-valuenow={sw.pct} aria-valuemin={0} aria-valuemax={100}>
                <i style={{ width: `${Math.max(sw.pct, 2)}%` }} />
              </span>
              <b className="num">{sw.pct}%</b>
            </span>
          ) : live ? (
            <FlowStatusTag status="PUBLISHED" />
          ) : (
            <span className="muted small">Chưa chạy</span>
          )}
        </span>
        <span className="fl-owner muted">{team(flow.ownerTeam)?.name}</span>
        <span className="fl-chev">
          <Icon name="next" size={16} />
        </span>
      </button>
      {open ? <VersionTable flow={flow} /> : null}
    </div>
  );
}

function VersionTable({ flow }: { flow: FlowSummary }) {
  const sw = liveSwitch(flow);
  const rows = [...flow.versions].reverse();
  return (
    <div className="vtable">
      <div className="vrow vrow-head" aria-hidden="true">
        <span>Bản</span>
        <span>Trạng thái</span>
        <span>Từ</span>
        <span>Đến</span>
        <span />
      </div>
      {rows.map((v) => {
        const outgoing = sw?.fromVersion === v.version && v.status === "PUBLISHED";
        return (
          <div key={v.version} className={`vrow f-${v.status}`}>
            <a className="vrow-link" href={flowHref(flow.flowCode, v.version)} title={`Xem bản đồ v${v.version}`}>
              <span className="vrow-ver">v{v.version}</span>
              <span>
                <FlowStatusTag status={v.status} label={outgoing ? "Đang thay dần" : undefined} />
              </span>
              <span className="num">{v.status === "DRAFT" ? "—" : v.activeFrom ? when(v.activeFrom) : "chờ giao dịch đầu"}</span>
              <span className="num">{v.status === "DRAFT" ? "—" : v.activeTo ? when(v.activeTo) : "nay"}</span>
            </a>
            <span className="vrow-act">
              {v.status === "DRAFT" ? <PublishAction flow={flow} version={v.version} /> : null}
              {outgoing ? <RetireAction flow={flow} version={v.version} /> : null}
              <Icon name="next" size={14} />
            </span>
          </div>
        );
      })}
    </div>
  );
}

/** Publish lúc nào cũng được: catalog khai báo trước, các team bắn event sau */
function PublishAction({ flow, version }: { flow: FlowSummary; version: number }) {
  const { refresh } = useCatalog();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      className="btn primary small"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        try {
          await api.publishFlow(flow.flowCode, version);
          toast(`Đã publish ${flow.flowCode} v${version}`);
          refresh();
        } catch (e) {
          toast(e instanceof Error ? e.message : String(e));
        } finally {
          setBusy(false);
        }
      }}
    >
      Publish
    </button>
  );
}

function RetireAction({ flow, version }: { flow: FlowSummary; version: number }) {
  const { refresh } = useCatalog();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      className="btn ghost small"
      disabled={busy}
      title="Giao dịch bắt đầu sau lúc này chỉ so với bản mới"
      onClick={async () => {
        setBusy(true);
        try {
          await api.retireFlow(flow.flowCode, version);
          toast(`Đã ngừng ${flow.flowCode} v${version}`);
          refresh();
        } catch (e) {
          toast(e instanceof Error ? e.message : String(e));
        } finally {
          setBusy(false);
        }
      }}
    >
      Ngừng v{version}
    </button>
  );
}

/* ---------------- Tab Component, Team ---------------- */

const COMP_GROUPS: { k: string; icon: string; title: string; stat: string; sub: string; pick: (c: Component) => boolean }[] = [
  { k: "app", icon: "phone", title: "Màn hình trong app", stat: "màn hình trong app", sub: "Nơi người dùng thao tác", pick: (c) => c.layer === "APP" },
  { k: "be", icon: "server", title: "Dịch vụ của MoMo", stat: "dịch vụ của MoMo", sub: "Xử lý phía sau mỗi giao dịch", pick: (c) => c.layer === "BE" && !c.external },
  { k: "ext", icon: "building", title: "Đối tác bên ngoài", stat: "đối tác bên ngoài", sub: "Ngân hàng, nhà cung cấp. Không gắn SDK, team kết nối báo thay", pick: (c) => !!c.external },
];

function ComponentsTable({ focus }: { focus?: string }) {
  const { catalog } = useCatalog();
  useEffect(() => {
    if (focus && catalog) document.getElementById(`comp-${focus}`)?.scrollIntoView({ block: "center" });
  }, [focus, catalog]);
  const comps = catalog?.components ?? [];
  const internal = comps.filter((c) => !c.external);
  const off = internal.filter((c) => !c.active).length;
  return (
    <>
      <div className="cstats">
        {COMP_GROUPS.map((g) => (
          <button key={g.k} type="button" className="cstat" onClick={() => document.getElementById(`cg-${g.k}`)?.scrollIntoView({ behavior: "smooth", block: "start" })}>
            <span className={`cicon g-${g.k}`}><Icon name={g.icon} size={16} /></span>
            <span><b className="num">{comps.filter(g.pick).length}</b> {g.stat}</span>
          </button>
        ))}
        <span className={`cstat sdk-sum ${off ? "has-off" : ""}`}>
          <span className="sdk-dot" />
          <span><b className="num">{internal.length - off}/{internal.length}</b> đã gắn SDK</span>
        </span>
      </div>
      {COMP_GROUPS.map((g) => {
        const rows = comps.filter(g.pick).sort((a, b) => Number(a.active) - Number(b.active));
        return (
          <section key={g.k} id={`cg-${g.k}`} className="card cgroup">
            <header className="cgroup-head">
              <span className={`cicon g-${g.k}`}><Icon name={g.icon} size={16} /></span>
              <div>
                <h2>{g.title} <span className="cgroup-n">{rows.length}</span></h2>
                <p>{g.sub}</p>
              </div>
            </header>
            <div className="clist">
              <div className="crow chead" aria-hidden="true">
                <span>{g.k === "ext" ? "Đối tác" : g.k === "app" ? "Màn hình" : "Dịch vụ"}</span>
                <span>Mã cấu hình</span>
                <span>{g.k === "ext" ? "Kết nối qua" : "Team"}</span>
                <span>{g.k === "ext" ? "" : "SDK"}</span>
              </div>
              {rows.map((c) => <CompRow key={c.componentCode} c={c} ext={g.k === "ext"} focus={focus === c.componentCode} />)}
            </div>
          </section>
        );
      })}
    </>
  );
}

function CompRow({ c, ext, focus }: { c: Component; ext: boolean; focus: boolean }) {
  const { team } = useCatalog();
  const t = team(c.teamCode);
  return (
    <div id={`comp-${c.componentCode}`} className={`crow${focus ? " is-focus" : ""}`}>
      <div className="crow-main">
        <b>{c.name}</b>
        {c.description ? <p>{c.description}</p> : null}
      </div>
      <SetupCode code={c.componentCode} what="service" label="Mã cấu hình" />
      <div className="crow-team">
        <span className="crow-k">{ext ? "Kết nối qua" : "Team"}</span>
        {t ? (
          <a href={`#/catalog?tab=teams&team=${t.teamCode}`} title="Xem team: kênh trực, người phụ trách">
            {t.name}
          </a>
        ) : (
          <span className="muted">Bên ngoài MoMo</span>
        )}
      </div>
      <div className="crow-sdk">
        {ext ? null : c.active ? (
          <span className="sdkpill on"><Icon name="check" size={12} stroke={3} /> Đã gắn SDK</span>
        ) : (
          <span className="sdkpill off"><span className="sdk-dot" /> Chưa gắn SDK</span>
        )}
      </div>
    </div>
  );
}

function TeamsTable({ focus }: { focus?: string }) {
  const { catalog } = useCatalog();
  useEffect(() => {
    if (focus && catalog) document.getElementById(`team-${focus}`)?.scrollIntoView({ block: "center" });
  }, [focus, catalog]);
  return (
    <section className="card cgroup">
      <div className="trow trow-head" aria-hidden="true">
        <span>Team</span>
        <span>Mã cấu hình</span>
        <span>Kênh trực</span>
        <span>Người phụ trách</span>
      </div>
      {catalog?.teams.map((t) => (
        <TeamRow key={t.teamCode} t={t} focus={focus === t.teamCode} owns={catalog.components.filter((c) => c.teamCode === t.teamCode)} />
      ))}
    </section>
  );
}

const initials = (name: string) => {
  const w = name.trim().split(/\s+/);
  return ((w.length > 1 ? w[w.length - 2][0] : "") + (w[w.length - 1]?.[0] ?? "")).toUpperCase();
};

function TeamRow({ t, owns, focus }: { t: Team; owns: Component[]; focus: boolean }) {
  return (
    <div id={`team-${t.teamCode}`} className={`titem${focus ? " is-focus" : ""}`}>
      <div className="trow">
        <div className="trow-main">
          <b>{t.name}</b>
          {t.description ? <p>{t.description}</p> : null}
          {owns.length ? (
            <div className="towns">
              <span className="towns-k">Phụ trách</span>
              {owns.map((c) => (
                <a key={c.componentCode} className="tag-soft" href={`#/catalog?tab=components&comp=${c.componentCode}`} title="Xem ở mục Service">
                  {c.name}
                </a>
              ))}
            </div>
          ) : null}
        </div>
        <SetupCode code={t.teamCode} what="team" label="Mã cấu hình" />
        <div className="trow-cell">
          <span className="crow-k">Kênh trực</span>
          <ChannelChip channel={t.contactChannel} url={t.contactUrl} />
        </div>
        <div className="trow-cell">
          <span className="crow-k">Người phụ trách</span>
          <span className="tpic">
            <span className="tavatar" aria-hidden="true">{initials(t.picDefault)}</span>
            <b>{t.picDefault}</b>
          </span>
        </div>
      </div>
    </div>
  );
}
