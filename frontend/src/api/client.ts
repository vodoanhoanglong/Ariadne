/*
 * Hợp đồng FE ↔ BE. FE chỉ gọi qua interface này.
 *  - Mặc định: mock (dữ liệu trong src/api/mock).
 *  - Có BE: chạy với VITE_API=http, các hàm gọi REST tương ứng trong http.ts.
 */
import type {
  AgentSummary,
  CatalogSnapshot,
  Component,
  FlowSummary,
  FlowVersion,
  JourneyDetail,
  JourneySummary,
  SearchQuery,
  Team,
  TraceCall,
} from "../types";
import { mockApi } from "./mock";
import { httpApi } from "./http";

export interface AriadneApi {
  /** GET /api/catalog → team, component, flow (tóm tắt version) */
  getCatalog(): Promise<CatalogSnapshot>;
  /** GET /api/flows/:code/versions/:ver → bước và cạnh */
  getFlowVersion(flowCode: string, version: number): Promise<FlowVersion>;
  /** GET /api/journeys?mode=&q=&from=&to= → hành trình gốc, kèm con */
  searchJourneys(q: SearchQuery): Promise<JourneySummary[]>;
  /** GET /api/journeys/recent?limit= → các hành trình gốc mới nhất, cho màn tra cứu lúc chưa nhập gì */
  getRecentJourneys(limit?: number): Promise<JourneySummary[]>;
  /** GET /api/journeys/:id?dt= → hành trình đã tính điểm gãy */
  getJourney(journeyId: string): Promise<JourneyDetail>;
  /** GET /api/traces/:traceId → lời gọi phụ đọc từ tracing */
  getTrace(traceId: string): Promise<TraceCall[]>;
  /** GET /api/journeys/:id/agent → tóm tắt, phân loại, bản nháp tin nhắn */
  getAgentSummary(journeyId: string): Promise<AgentSummary>;
  /** POST /api/flows/:code/versions/:ver/publish */
  publishFlow(flowCode: string, version: number): Promise<FlowSummary>;
  /** POST /api/flows/:code/versions/:ver/retire → ngừng bản cũ: điền active_to = bây giờ, status RETIRED */
  retireFlow(flowCode: string, version: number): Promise<FlowSummary>;
  /** PATCH /api/teams/:code */
  updateTeam(teamCode: string, patch: Partial<Pick<Team, "contactChannel" | "contactUrl" | "picDefault">>): Promise<Team>;
  /** Chỉ dùng cho demo: giả lập một component bật SDK */
  setComponentActive(componentCode: string, active: boolean): Promise<Component>;
}

export const api: AriadneApi = import.meta.env.VITE_API === "http" ? httpApi : mockApi;
export const isMock = import.meta.env.VITE_API !== "http";
