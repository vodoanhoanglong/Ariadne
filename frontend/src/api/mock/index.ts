/*
 * API giả lập: cùng chữ ký với BE, tính điểm gãy bằng domain/evaluate.ts, có độ trễ nhỏ cho giống thật.
 * Thay đổi (publish, sửa team) chỉ nằm trong bộ nhớ của tab.
 */
import type { AriadneApi } from "../client";
import type { Component, FlowSummary, FlowVersion, Journey, JourneyDetail, JourneySummary } from "../../types";
import { branchTitles } from "../../domain/evaluate";
import { resolveJourney } from "../../domain/version";
import { AGENT, CALL_TEAM, COMPONENTS, DEMO_NOW, EVENTS, FLOW_META, FLOW_VERSIONS, JOURNEYS, TEAMS, TRACES } from "./data";

const teams = TEAMS.map((t) => ({ ...t }));
const components = COMPONENTS.map((c) => ({ ...c }));
const flows = FLOW_VERSIONS.map((f) => ({ ...f }));

const delay = <T>(v: T, msVal = 160): Promise<T> =>
  new Promise((r) => setTimeout(() => r(structuredClone(v)), msVal + Math.random() * 120));
const fail = (msg: string) => Promise.reject(new Error(msg));

const compMap = () => Object.fromEntries(components.map((c) => [c.componentCode, c])) as Record<string, Component>;
const flowOf = (code: string, ver: number) => flows.find((f) => f.flowCode === code && f.version === ver);
const versionsOf = (code: string) => flows.filter((f) => f.flowCode === code);
const resolve = (j: Journey) => resolveJourney(j, eventsOf(j.journeyId), versionsOf(j.flowCode), DEMO_NOW, compMap());
const eventsOf = (id: string) => EVENTS.filter((e) => e.journeyId === id);

function summaries(): FlowSummary[] {
  return Object.keys(FLOW_META).map((code) => ({
    flowCode: code,
    name: FLOW_META[code].name,
    ownerTeam: FLOW_META[code].ownerTeam,
    description: FLOW_META[code].description,
    versions: flows
      .filter((f) => f.flowCode === code)
      .sort((a, b) => a.version - b.version)
      .map((f) => ({ version: f.version, status: f.status, stepCount: f.steps.length, publishedAt: f.publishedAt, activeFrom: f.activeFrom, activeTo: f.activeTo })),
  }));
}

function summarize(j: Journey, hitTid?: string): JourneySummary {
  const { flow, match, eval: ev } = resolve(j);
  const events = eventsOf(j.journeyId);
  const ordered = [...flow.steps].sort((a, b) => a.seq - b.seq);
  return {
    journey: j,
    flowName: flow.name,
    flowVersion: flow.version,
    match,
    overall: ev.overall,
    breakPoint: ev.breakPoint,
    branches: branchTitles(flow, events),
    tids: events.filter((e) => e.tid).map((e) => e.tid!),
    track: ordered
      .filter((s) => ev.steps[s.stepCode].status !== "skip")
      .map((s) => ({ stepCode: s.stepCode, title: s.title, status: ev.steps[s.stepCode].status })),
    hitStep: hitTid ? events.find((e) => e.tid === hitTid)?.stepCode : undefined,
    children: JOURNEYS.filter((c) => c.parentJourneyId === j.journeyId).map((c) => summarize(c)),
  };
}

function detail(j: Journey): JourneyDetail {
  const { flow, match, eval: ev } = resolve(j);
  const events = eventsOf(j.journeyId);
  const parent = j.parentJourneyId ? JOURNEYS.find((p) => p.journeyId === j.parentJourneyId) : undefined;
  const pflow = parent ? resolve(parent).flow : undefined;
  return {
    journey: j,
    flow,
    match,
    events,
    eval: ev,
    children: JOURNEYS.filter((c) => c.parentJourneyId === j.journeyId).map(detail),
    parent:
      parent && pflow
        ? {
            journeyId: parent.journeyId,
            flowCode: parent.flowCode,
            flowName: pflow.name,
            stepTitle: pflow.steps.find((s) => s.stepCode === j.parentStepCode)?.title ?? j.parentStepCode ?? "",
          }
        : undefined,
    evaluatedAt: DEMO_NOW,
  };
}

const inRange = (dt: string, from: string, to: string) => dt >= from && dt <= to;

export const mockApi: AriadneApi = {
  getCatalog: () => delay({ teams, components, flows: summaries() }),

  getFlowVersion: (code, ver) => {
    const f = flowOf(code, ver);
    return f ? delay(f as FlowVersion) : fail(`Không có ${code} v${ver}`);
  },

  searchJourneys: ({ mode, value, from, to }) => {
    const v = value.trim();
    if (!v) return delay([]);
    if (!from || !to) return fail("Cần chọn khoảng ngày");
    const pool = JOURNEYS.filter((j) => inRange(j.journeyDt, from, to));
    let out: JourneySummary[] = [];
    if (mode === "agent") {
      out = pool.filter((j) => !j.parentJourneyId && j.agentId === v).map((j) => summarize(j));
    } else if (mode === "tid") {
      const ids = new Set(EVENTS.filter((e) => e.tid === v).map((e) => e.journeyId));
      out = pool.filter((j) => ids.has(j.journeyId)).map((j) => summarize(j, v));
    } else if (v.length >= 6) {
      out = pool.filter((j) => j.journeyId.startsWith(v)).map((j) => summarize(j));
    }
    out.sort((a, b) => b.journey.startedAt.localeCompare(a.journey.startedAt));
    return delay(out, 240);
  },

  getRecentJourneys: (limit = 8) =>
    delay(
      JOURNEYS.filter((j) => !j.parentJourneyId)
        .sort((a, b) => b.startedAt.localeCompare(a.startedAt))
        .slice(0, limit)
        .map((j) => summarize(j)),
      220,
    ),

  getJourney: (id) => {
    const j = JOURNEYS.find((x) => x.journeyId === id);
    return j ? delay(detail(j)) : fail("Không tìm thấy hành trình");
  },

  getTrace: (traceId) =>
    delay(
      (TRACES[traceId] ?? []).map((c) => ({
        ...c,
        teamCode: components.find((x) => x.componentCode === c.target)?.teamCode ?? CALL_TEAM[c.target] ?? undefined,
      })),
      120,
    ),

  getAgentSummary: (id) => {
    const a = AGENT[id];
    return a ? delay({ journeyId: id, ...a }, 500) : fail("Agent chưa có kết luận");
  },

  publishFlow: (code, ver) => {
    const f = flowOf(code, ver);
    if (!f) return fail("Không có version này");
    if (f.status !== "DRAFT") return fail("Chỉ publish được bản nháp");
    // Mỗi luồng chỉ có một bản đang chạy. Publish bản mới thì bản đang chạy tự ngừng đúng lúc đó:
    // giao dịch bắt đầu từ giờ này trở đi xem theo bản mới, giao dịch trước đó giữ bản cũ.
    const now = new Date(DEMO_NOW).toISOString();
    flows
      .filter((o) => o.flowCode === code && o.status === "PUBLISHED")
      .forEach((o) => Object.assign(o, { status: "RETIRED", activeTo: now }));
    Object.assign(f, { status: "PUBLISHED", publishedAt: now, activeFrom: now, activeTo: undefined });
    return delay(summaries().find((s) => s.flowCode === code)!);
  },

  updateTeam: (code, patch) => {
    const t = teams.find((x) => x.teamCode === code);
    if (!t) return fail("Không có team");
    Object.assign(t, patch);
    return delay(t);
  },

  setComponentActive: (code, active) => {
    const c = components.find((x) => x.componentCode === code);
    if (!c) return fail("Không có component");
    c.active = active;
    return delay(c);
  },
};
