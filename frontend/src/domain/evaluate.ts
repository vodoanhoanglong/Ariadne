/*
 * Tính trạng thái hành trình lúc xem, đúng cách API sẽ tính (tab Kiến trúc):
 *  1. Lấy bước và cạnh của version đã suy ra cho hành trình (domain/version.ts).
 *  2. Đi từ bước đầu theo cạnh; ở điểm rẽ nhánh đi theo nextStep. Bước có event luôn tính là đã chạy.
 *  3. Bước nhiều dòng (mỗi TID một dòng): có dòng FAILED thì "xong một phần" hoặc "lỗi".
 *  4. Bước kế chưa có event: chưa quá sla_ms tính từ ended_at bước trước là đang chạy, quá là gãy.
 *  5. Team trạm gãy lấy theo error.component nếu có, không thì component của bước.
 * Mock dùng file này; BE port lại cùng logic.
 */
import type { Component, FlowVersion, Journey, JourneyEval, OverallStatus, StepEvent, StepState } from "../types";

export const ms = (iso: string) => Date.parse(iso);
export const edgeKey = (a: string, b: string) => `${a}>${b}`;

export function outEdges(flow: FlowVersion): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  flow.edges.forEach((e) => (out[e.fromStep] ||= []).push(e.toStep));
  return out;
}

export function initStepOf(flow: FlowVersion): string {
  const hasIn = new Set(flow.edges.map((e) => e.toStep));
  const roots = flow.steps.filter((s) => !hasIn.has(s.stepCode));
  return (roots[0] ?? flow.steps[0]).stepCode;
}

export function evaluate(
  journey: Journey,
  flow: FlowVersion,
  events: StepEvent[],
  now: number,
  components: Record<string, Component>,
): JourneyEval {
  const rowsBy: Record<string, StepEvent[]> = {};
  events.forEach((e) => (rowsBy[e.stepCode] ||= []).push(e));
  const out = outEdges(flow);
  const init = initStepOf(flow);
  const reach = new Set<string>([init]);
  const from: Record<string, number> = { [init]: ms(journey.startedAt) };
  const used = new Set<string>();
  const steps: Record<string, StepState> = {};
  const warnings: JourneyEval["warnings"] = [];
  const ordered = [...flow.steps].sort((a, b) => a.seq - b.seq);

  for (const s of ordered) {
    const rows = rowsBy[s.stepCode] ?? [];
    if (!rows.length && !reach.has(s.stepCode)) {
      steps[s.stepCode] = { stepCode: s.stepCode, status: "skip", events: [], failedCount: 0, softError: false };
      continue;
    }
    if (rows.length) {
      const nf = rows.filter((r) => r.status === "FAILED").length;
      const end = Math.max(...rows.map((r) => ms(r.endedAt)));
      const beg = Math.min(...rows.map((r) => ms(r.startedAt)));
      steps[s.stepCode] = {
        stepCode: s.stepCode,
        status: nf === 0 ? "ok" : nf === rows.length ? "fail" : "partial",
        events: rows,
        failedCount: nf,
        softError: rows.some((r) => r.status === "SUCCESS" && !!r.error),
        startedAt: beg,
        endedAt: end,
      };
      const outs = out[s.stepCode] ?? [];
      const next = new Set<string>();
      rows.forEach((r) => {
        if (r.nextStep?.length)
          r.nextStep.forEach((n) => {
            // Chỉ đi theo cạnh có trong version; nextStep lạ bị bỏ qua và báo lại
            if (outs.includes(n)) next.add(n);
            else warnings.push({ stepCode: s.stepCode, message: `nextStep "${n}" không có cạnh ${s.stepCode} → ${n} trong ${flow.flowCode} v${flow.version}` });
          });
        else if (outs.length === 1 && r.status === "SUCCESS") next.add(outs[0]);
      });
      next.forEach((n) => {
        reach.add(n);
        used.add(edgeKey(s.stepCode, n));
        from[n] = Math.max(from[n] ?? 0, end);
      });
    } else {
      const due = from[s.stepCode] + s.slaMs;
      steps[s.stepCode] = {
        stepCode: s.stepCode,
        status: now > due ? "late" : "run",
        events: [],
        failedCount: 0,
        softError: false,
        waitingSince: from[s.stepCode],
        dueAt: due,
      };
    }
  }
  flow.edges.forEach((e) => {
    if (steps[e.fromStep]?.events.length && steps[e.toStep]?.events.length) used.add(edgeKey(e.fromStep, e.toStep));
  });

  return { initStep: init, warnings, steps, usedEdges: [...used], ...verdict(flow, steps, components) };
}

/** Trạng thái chung và điểm gãy: trạm đầu tiên (theo seq) quá SLA, lỗi hoặc xong một phần */
export function verdict(
  flow: FlowVersion,
  steps: Record<string, StepState>,
  components: Record<string, Component>,
): Pick<JourneyEval, "overall" | "breakPoint"> {
  const ordered = [...flow.steps].sort((a, b) => a.seq - b.seq);
  const ks = Object.values(steps).map((x) => x.status);
  const overall: OverallStatus = ks.includes("late")
    ? "late"
    : ks.includes("run")
      ? "run"
      : ks.includes("partial")
        ? "partial"
        : ks.includes("fail")
          ? "fail"
          : "ok";

  const brk = ordered.find((s) => ["late", "fail", "partial"].includes(steps[s.stepCode].status));
  let breakPoint: JourneyEval["breakPoint"];
  if (brk) {
    const st = steps[brk.stepCode];
    const errRow = st.events.find((r) => r.status === "FAILED" && r.error) ?? st.events.find((r) => r.error);
    const compCode = errRow?.error?.component ?? brk.componentCode;
    const comp = components[compCode] ?? components[brk.componentCode];
    breakPoint = {
      stepCode: brk.stepCode,
      title: brk.title,
      status: st.status,
      componentCode: compCode,
      teamCode: brk.teamOverride ?? comp?.teamCode ?? null,
      errorCode: errRow?.error?.code,
    };
  }
  return { overall, breakPoint };
}

/** Các bước đã chọn ở điểm rẽ nhánh (tên bước), để hiện "Nhánh: Trừ Túi Thần Tài" */
export function branchTitles(flow: FlowVersion, events: StepEvent[]): string[] {
  const out = outEdges(flow);
  const names: string[] = [];
  events.forEach((e) => {
    if (e.nextStep && (out[e.stepCode] ?? []).length > 1)
      e.nextStep.forEach((n) => {
        const t = flow.steps.find((s) => s.stepCode === n)?.title ?? n;
        if (!names.includes(t)) names.push(t);
      });
  });
  return names;
}
