/*
 * So sánh hai version của cùng một luồng.
 * Một version là bản chụp trọn vẹn: flow + mọi flow_step + mọi step_edge mang cùng (flow_code, version).
 * Đổi bất kỳ bước, cạnh, SLA hay component nào đều ra version mới của cả luồng.
 */
import type { FlowStep, FlowVersion } from "../types";

export interface StepChange {
  stepCode: string;
  title: string;
  /** fromMs / toMs chỉ có khi field = "sla", để hiện mức tăng giảm */
  fields: { field: "title" | "component" | "sla"; from: string; to: string; fromMs?: number; toMs?: number }[];
}

export interface FlowDiff {
  addedSteps: FlowStep[];
  removedSteps: FlowStep[];
  changedSteps: StepChange[];
  addedEdges: [string, string][];
  removedEdges: [string, string][];
  empty: boolean;
}

const fmtSla = (ms: number) => (ms >= 60000 ? `${ms / 60000}m` : ms >= 1000 ? `${ms / 1000}s` : `${ms}ms`);

export function diffFlow(prev: FlowVersion, next: FlowVersion): FlowDiff {
  const before = new Map(prev.steps.map((s) => [s.stepCode, s]));
  const after = new Map(next.steps.map((s) => [s.stepCode, s]));
  const addedSteps = next.steps.filter((s) => !before.has(s.stepCode));
  const removedSteps = prev.steps.filter((s) => !after.has(s.stepCode));
  const changedSteps: StepChange[] = [];
  next.steps.forEach((s) => {
    const o = before.get(s.stepCode);
    if (!o) return;
    const fields: StepChange["fields"] = [];
    if (o.title !== s.title) fields.push({ field: "title", from: o.title, to: s.title });
    if (o.componentCode !== s.componentCode) fields.push({ field: "component", from: o.componentCode, to: s.componentCode });
    if (o.slaMs !== s.slaMs) fields.push({ field: "sla", from: fmtSla(o.slaMs), to: fmtSla(s.slaMs), fromMs: o.slaMs, toMs: s.slaMs });
    if (fields.length) changedSteps.push({ stepCode: s.stepCode, title: s.title, fields });
  });
  const key = (a: string, b: string) => `${a}>${b}`;
  const eb = new Set(prev.edges.map((e) => key(e.fromStep, e.toStep)));
  const ea = new Set(next.edges.map((e) => key(e.fromStep, e.toStep)));
  const addedEdges = next.edges.filter((e) => !eb.has(key(e.fromStep, e.toStep))).map((e) => [e.fromStep, e.toStep] as [string, string]);
  const removedEdges = prev.edges.filter((e) => !ea.has(key(e.fromStep, e.toStep))).map((e) => [e.fromStep, e.toStep] as [string, string]);
  return {
    addedSteps,
    removedSteps,
    changedSteps,
    addedEdges,
    removedEdges,
    empty: !addedSteps.length && !removedSteps.length && !changedSteps.length && !addedEdges.length && !removedEdges.length,
  };
}

/** Tóm tắt thay đổi thành vài nhãn ngắn: "+ Chấm gian lận", "− Xử lý pending", "Sửa Gạch nợ", "Đổi đường đi" */
export function changeSummary(d: FlowDiff): { kind: "add" | "del" | "mod"; text: string }[] {
  const out: { kind: "add" | "del" | "mod"; text: string }[] = [];
  d.addedSteps.forEach((s) => out.push({ kind: "add", text: s.title }));
  d.removedSteps.forEach((s) => out.push({ kind: "del", text: s.title }));
  d.changedSteps.forEach((c) => out.push({ kind: "mod", text: `Sửa ${c.title}` }));
  if (!d.addedSteps.length && !d.removedSteps.length && (d.addedEdges.length || d.removedEdges.length)) out.push({ kind: "mod", text: "Đổi đường đi" });
  return out;
}
