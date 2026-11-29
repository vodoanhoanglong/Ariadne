import { useState } from "react";
import type { SearchQuery } from "./types";
import { CatalogProvider, ToastProvider, useRoute } from "./lib/hooks";
import { Icon } from "./components/Icon";
import { DEFAULT_QUERY, SearchPage } from "./pages/SearchPage";
import { JourneyPage } from "./pages/JourneyPage";
import { FlowMapPage } from "./pages/FlowMapPage";
import { CATALOG_TABS, CatalogPage, type CatalogTab } from "./pages/CatalogPage";

const NAV = [
  { key: "search", href: "#/search", icon: "search", label: "Tra cứu" },
  { key: "catalog", href: "#/catalog?tab=flows", icon: "database", label: "Catalog" },
];

export function App() {
  const route = useRoute();
  const [query, setQuery] = useState<SearchQuery>(DEFAULT_QUERY);
  const [p0, p1, p2] = route.parts;
  // Bản đồ luồng là trang chi tiết của Catalog › Luồng
  const active = p0 === "journey" ? "search" : p0 === "flows" ? "catalog" : p0 || "search";
  const t = route.params.get("tab");
  const catTab: CatalogTab = t === "components" || t === "teams" ? t : "flows";

  let page;
  if (p0 === "journey" && p1) page = <JourneyPage id={p1} step={route.params.get("step") ?? undefined} />;
  else if (p0 === "flows") page = <FlowMapPage code={p1} ver={p2 ? Number(p2) : undefined} />;
  else if (p0 === "catalog") {
    page = <CatalogPage key={route.params.get("flow") ?? ""} tab={catTab} openFlow={route.params.get("flow") ?? undefined} openTeam={route.params.get("team") ?? undefined} openComp={route.params.get("comp") ?? undefined} />;
  } else page = <SearchPage query={query} setQuery={setQuery} />;

  return (
    <ToastProvider>
      <CatalogProvider>
        <div className="shell">
          <aside className="side">
            <a className="brand" href="#/search">
              <span className="brand-mark" aria-hidden="true">
                <svg viewBox="0 0 32 32" width="28" height="28">
                  <path d="M5 24c5 0 5-8 11-8s6-8 11-8" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                  <circle cx="5" cy="24" r="3.2" fill="currentColor" />
                  <circle cx="27" cy="8" r="3.2" fill="none" stroke="currentColor" strokeWidth="2.4" />
                </svg>
              </span>
              <span>
                <b>Ariadne</b>
                <small>Follow the thread</small>
              </span>
            </a>
            <nav className="nav" aria-label="Màn hình">
              {NAV.map((n) => (
                <div key={n.key} className="nav-group">
                  <a href={n.href} className="nav-item" aria-current={active === n.key && n.key !== "catalog" ? "page" : undefined}>
                    <Icon name={n.icon} size={18} />
                    <span>{n.label}</span>
                  </a>
                  {n.key === "catalog" ? (
                    <div className="nav-sub">
                      {CATALOG_TABS.map((c) => (
                        <a key={c.k} href={`#/catalog?tab=${c.k}`} aria-current={active === "catalog" && catTab === c.k ? "page" : undefined}>
                          {c.label}
                        </a>
                      ))}
                    </div>
                  ) : null}
                </div>
              ))}
            </nav>
            <div className="side-foot">
              <span className="side-team">꧁ᵀᵉᵃᵐAura꧂</span>
              {/* Tài liệu hệ thống: trang tĩnh frontend/public/tai-lieu.html (nguồn docs/tai-lieu.html), mở tab mới */}
              <a
                className="side-docs"
                href={`${import.meta.env.BASE_URL}tai-lieu.html`}
                target="_blank"
                rel="noopener"
                title="Tài liệu: kiến trúc, dữ liệu, trạng thái, ca mẫu"
                aria-label="Mở tài liệu hệ thống"
              >
                <Icon name="book" size={16} />
                <span>Tài liệu</span>
              </a>
            </div>
          </aside>
          <main className="main">{page}</main>
        </div>
      </CatalogProvider>
    </ToastProvider>
  );
}
