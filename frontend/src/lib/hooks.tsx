import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { api } from "../api/client";
import type { CatalogSnapshot, Component, Team } from "../types";

/* ---------- useAsync ---------- */

export interface AsyncState<T> {
  data?: T;
  error?: string;
  loading: boolean;
  reload: () => void;
}

export function useAsync<T>(fn: () => Promise<T>, deps: unknown[]): AsyncState<T> {
  const [state, setState] = useState<{ data?: T; error?: string; loading: boolean }>({ loading: true });
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let alive = true;
    setState((s) => ({ data: s.data, loading: true }));
    fn().then(
      (data) => alive && setState({ data, loading: false }),
      (e: unknown) => alive && setState({ error: e instanceof Error ? e.message : String(e), loading: false }),
    );
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick]);
  return { ...state, reload: () => setTick((t) => t + 1) };
}

/* ---------- Router theo hash: #/search, #/journey/:id?step=, #/flows/:code/:ver, #/catalog ---------- */

export interface Route {
  parts: string[];
  params: URLSearchParams;
}

function parse(): Route {
  const raw = location.hash.replace(/^#\/?/, "");
  const [path, qs] = raw.split("?");
  return { parts: path ? path.split("/").map(decodeURIComponent) : [], params: new URLSearchParams(qs ?? "") };
}

export function useRoute(): Route {
  const [r, setR] = useState(parse);
  useEffect(() => {
    const on = () => setR(parse());
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);
  return r;
}

export const go = (path: string) => {
  location.hash = path.startsWith("#") ? path : `#/${path.replace(/^\//, "")}`;
};
export const journeyHref = (id: string, step?: string) => `#/journey/${id}${step ? `?step=${step}` : ""}`;
export const flowHref = (code: string, ver?: number) => `#/flows/${code}${ver ? `/${ver}` : ""}`;

/* ---------- Catalog: tải một lần, tra team của component ---------- */

interface CatalogCtx {
  catalog?: CatalogSnapshot;
  error?: string;
  refresh: () => void;
  team: (code: string | null | undefined) => Team | undefined;
  comp: (code: string) => Component | undefined;
  /** Team chịu trách nhiệm cho một component (null nếu bên ngoài MoMo) */
  teamOfComp: (code: string) => Team | undefined;
}

const Ctx = createContext<CatalogCtx | null>(null);

export function CatalogProvider({ children }: { children: ReactNode }) {
  const { data, error, reload } = useAsync(() => api.getCatalog(), []);
  const value = useMemo<CatalogCtx>(() => {
    const teams = new Map((data?.teams ?? []).map((t) => [t.teamCode, t]));
    const comps = new Map((data?.components ?? []).map((c) => [c.componentCode, c]));
    return {
      catalog: data,
      error,
      refresh: reload,
      team: (code) => (code ? teams.get(code) : undefined),
      comp: (code) => comps.get(code),
      teamOfComp: (code) => {
        const t = comps.get(code)?.teamCode;
        return t ? teams.get(t) : undefined;
      },
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, error]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useCatalog(): CatalogCtx {
  const v = useContext(Ctx);
  if (!v) throw new Error("useCatalog ngoài CatalogProvider");
  return v;
}

/* ---------- Toast ---------- */

const ToastCtx = createContext<(msg: string) => void>(() => {});

export function ToastProvider({ children }: { children: ReactNode }) {
  const [msg, setMsg] = useState<string | null>(null);
  const timer = useRef<number>();
  const show = useCallback((m: string) => {
    setMsg(m);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setMsg(null), 2200);
  }, []);
  return (
    <ToastCtx.Provider value={show}>
      {children}
      <div className="toast" role="status" aria-live="polite" data-on={msg ? "1" : "0"}>
        {msg}
      </div>
    </ToastCtx.Provider>
  );
}

export const useToast = () => useContext(ToastCtx);

/* ---------- Kích thước phần tử ---------- */

export function useWidth<T extends HTMLElement>(): [React.RefObject<T>, number] {
  const ref = useRef<T>(null);
  const [w, setW] = useState(0);
  useEffect(() => {
    if (!ref.current) return;
    const ro = new ResizeObserver(([e]) => setW(Math.round(e.contentRect.width)));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return [ref, w];
}
