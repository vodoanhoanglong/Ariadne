/*
 * Suy ra version của một hành trình lúc xem. Event không mang version.
 *
 *  1. Ứng viên: các version đã publish mà cửa sổ [active_from, active_to] chứa giờ bắt đầu hành trình.
 *     Bình thường chỉ có một. Đang chuyển version thì có hai.
 *  2. Có hai ứng viên: giữ bản mà event của hành trình khớp (fits). Có event của bước chỉ bản mới có,
 *     hoặc đã đi qua đường chỉ bản cũ có, là biết ngay.
 *  3. Khớp cả hai: hành trình đang dừng đúng chỗ hai bản khác nhau. Hiển thị theo bản mới,
 *     nêu các bước có thể đến tiếp theo, và chỉ báo quá SLA khi quá ở mọi bản.
 *
 * active_from của version mới = giờ bắt đầu sớm nhất của các hành trình chỉ khớp bản đó. Vì tính từ event,
 * service deploy trước hay team publish trước đều cho cùng kết quả.
 */
import type { Component, FlowVersion, Journey, JourneyEval, StepEvent, VersionMatch } from "../types";
import { evaluate, initStepOf, ms, outEdges, verdict } from "./evaluate";

/**
 * Event của hành trình có khớp version này không:
 *  - mọi bước có event đều có trong version,
 *  - mỗi bước có event (trừ bước đầu) có ít nhất một bước đứng trước cũng có event,
 *  - nextStep chỉ trỏ vào cạnh có trong version,
 *  - bước rẽ nhánh (từ hai cạnh ra) đã SUCCESS thì phải có nextStep.
 */
export function fits(flow: FlowVersion, events: StepEvent[]): boolean {
  const known = new Set(flow.steps.map((s) => s.stepCode));
  const seen = new Set(events.map((e) => e.stepCode));
  if ([...seen].some((c) => !known.has(c))) return false;
  const init = initStepOf(flow);
  const preds: Record<string, string[]> = {};
  flow.edges.forEach((e) => (preds[e.toStep] ||= []).push(e.fromStep));
  if ([...seen].some((c) => c !== init && !(preds[c] ?? []).some((p) => seen.has(p)))) return false;
  const out = outEdges(flow);
  return events.every((e) => {
    const outs = out[e.stepCode] ?? [];
    if (e.nextStep?.length) return e.nextStep.every((n) => outs.includes(n));
    return !(e.status === "SUCCESS" && outs.length > 1);
  });
}

/** Các version đang hiệu lực vào thời điểm t, mới nhất trước */
export function candidatesAt(versions: FlowVersion[], t: number): FlowVersion[] {
  return versions
    .filter((v) => v.status !== "DRAFT" && v.activeFrom && ms(v.activeFrom) <= t && (!v.activeTo || t <= ms(v.activeTo)))
    .sort((a, b) => b.version - a.version);
}

export interface Resolved {
  flow: FlowVersion;
  match: VersionMatch;
  eval: JourneyEval;
}

export function resolveJourney(
  journey: Journey,
  events: StepEvent[],
  versions: FlowVersion[],
  now: number,
  components: Record<string, Component>,
): Resolved {
  const t = ms(journey.startedAt);
  const published = versions.filter((v) => v.status !== "DRAFT").sort((a, b) => b.version - a.version);
  const cands = candidatesAt(versions, t);
  const one = (flow: FlowVersion, kind: VersionMatch["kind"]): Resolved => ({
    flow,
    match: { kind, version: flow.version },
    eval: evaluate(journey, flow, events, now, components),
  });

  if (cands.length <= 1) return one(cands[0] ?? published.find((v) => v.activeFrom && ms(v.activeFrom) <= t) ?? published[0], "single");

  const fit = cands.filter((v) => fits(v, events));
  if (fit.length === 0) return one(cands[0], "mismatch");
  if (fit.length === 1) return one(fit[0], "evidence");

  // Khớp nhiều bản: hiển thị theo bản mới nhất, nhưng chỉ báo quá SLA khi quá ở mọi bản
  const evs = fit.map((f) => ({ f, e: evaluate(journey, f, events, now, components) }));
  const primary = evs[0];
  const waitingOf = (f: FlowVersion, e: JourneyEval) =>
    Object.values(e.steps)
      .filter((s) => s.status === "run" || s.status === "late")
      .map((s) => ({ stepCode: s.stepCode, title: f.steps.find((x) => x.stepCode === s.stepCode)?.title ?? s.stepCode }));
  const lateEverywhere = evs.every(({ e }) => Object.values(e.steps).some((s) => s.status === "late"));
  let ev = primary.e;
  if (!lateEverywhere) {
    const steps = Object.fromEntries(
      Object.entries(ev.steps).map(([k, s]) => [k, s.status === "late" ? { ...s, status: "run" as const } : s]),
    );
    ev = { ...ev, steps, ...verdict(primary.f, steps, components) };
  }
  return {
    flow: primary.f,
    match: { kind: "unsure", version: primary.f.version, alternatives: evs.map(({ f, e }) => ({ version: f.version, waiting: waitingOf(f, e) })) },
    eval: ev,
  };
}
