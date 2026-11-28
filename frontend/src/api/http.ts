/*
 * Gọi BE thật. Đường dẫn theo hợp đồng trong client.ts; BE trả đúng các kiểu trong types.ts.
 * Base URL: VITE_API_BASE (mặc định cùng origin, dev server proxy /api sang :8080).
 */
import type { AriadneApi } from "./client";

const BASE = (import.meta.env.VITE_API_BASE as string | undefined) ?? "";

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(BASE + path, {
    headers: { "content-type": "application/json" },
    ...init,
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`${res.status} ${res.statusText}${text ? `: ${text}` : ""}`);
  }
  return res.json() as Promise<T>;
}

const enc = encodeURIComponent;

export const httpApi: AriadneApi = {
  getCatalog: () => call("/api/catalog"),
  getFlowVersion: (code, ver) => call(`/api/flows/${enc(code)}/versions/${ver}`),
  searchJourneys: (q) => call(`/api/journeys?mode=${q.mode}&q=${enc(q.value)}&from=${q.from}&to=${q.to}`),
  getRecentJourneys: (limit = 8) => call(`/api/journeys/recent?limit=${limit}`),
  getJourney: (id) => call(`/api/journeys/${enc(id)}`),
  getTrace: (traceId) => call(`/api/traces/${enc(traceId)}`),
  getAgentSummary: (id) => call(`/api/journeys/${enc(id)}/agent`),
  publishFlow: (code, ver) => call(`/api/flows/${enc(code)}/versions/${ver}/publish`, { method: "POST" }),
  retireFlow: (code, ver) => call(`/api/flows/${enc(code)}/versions/${ver}/retire`, { method: "POST" }),
  updateTeam: (code, patch) => call(`/api/teams/${enc(code)}`, { method: "PATCH", body: JSON.stringify(patch) }),
  setComponentActive: (code, active) =>
    call(`/api/components/${enc(code)}`, { method: "PATCH", body: JSON.stringify({ active }) }),
};
