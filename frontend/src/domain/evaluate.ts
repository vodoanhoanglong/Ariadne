/*
 * Tính trạng thái hành trình lúc xem, đúng cách API sẽ tính (xem docs/tai-lieu.html):
 *  1. Lấy bước và cạnh của version đã suy ra cho hành trình (domain/version.ts).
 *  2. Service chỉ gửi step_code của mình (không có next_step). Đường đã đi được ghép từ event:
 *     mỗi bước có event nối về bước trước có event gần nhất theo cạnh (bước trước xong muộn nhất, trước lúc bước này bắt đầu).
 *  3. Bước nhiều dòng (mỗi TID một dòng): có dòng FAILED thì "xong một phần" hoặc "lỗi".
 *  4. Bước đã xong (không phải Lỗi) mà chưa bước kế nào có event thì đang chờ bước kế:
 *     - một đường ra: chờ đúng bước đó, hạn = sla_ms của nó, tính từ ended_at bước trước;
 *     - nhiều đường ra (rẽ nhánh): chưa biết đi nhánh nào, chờ mọi nhánh, hạn = sla_ms lớn nhất của các nhánh (tránh báo kẹt sai).
 *     Quá hạn là Đang kẹt. Bước Lỗi mà không bước kế nào có event thì hành trình dừng ở đó, không chờ.
 *  5. Team trạm gãy lấy theo error.component nếu có, không thì component của bước.
 *  6. Bước có event RUNNING (service đã nhận việc) mà chưa có event kết thúc: đang xử lý trong service,
 *     hạn = sla_ms tính từ started_at của chính event RUNNING. Quá hạn là Đang kẹt, lỗi thuộc team của service đó.
 *  7. Cạnh "call" (gọi đồng bộ): bước sau chạy bên trong bước trước. Bước trước đang chạy mà bước nó gọi cũng chưa xong
 *     thì bước trước đang chờ bước đó (waitingOn). Điểm cần xem là bước sâu nhất của chuỗi, không phải bước ngoài cùng.
 *  8. Lỗi lan ngược theo chuỗi gọi: bước trước FAILED và calls của nó có lời gọi lỗi sang component của bước nó gọi
 *     thì lỗi đến từ bước đó (causedBy), chỉ cảnh báo. Gốc lỗi là bước lỗi mà calls không có lời gọi lỗi sang bước nào.
 * Mock dùng file này; BE port lại cùng logic.
 */
import type { Component, FlowVersion, Journey, JourneyDetail, JourneyEval, OverallStatus, StepEvent, StepState } from "../types";
import { groupCalls } from "./calls";

export const ms = (iso: string) => Date.parse(iso);
export const edgeKey = (a: string, b: string) => `${a}>${b}`;

export function outEdges(flow: FlowVersion): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  flow.edges.forEach((e) => (out[e.fromStep] ||= []).push(e.toStep));
  return out;
}

/** Đường ra tuần tự (bỏ cạnh gọi đồng bộ): dùng để tính chờ bước kế và điểm rẽ nhánh */
export function seqOutEdges(flow: FlowVersion): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  flow.edges.filter((e) => e.kind !== "call").forEach((e) => (out[e.fromStep] ||= []).push(e.toStep));
  return out;
}

export function inEdges(flow: FlowVersion): Record<string, string[]> {
  const inn: Record<string, string[]> = {};
  flow.edges.forEach((e) => (inn[e.toStep] ||= []).push(e.fromStep));
  return inn;
}

export function initStepOf(flow: FlowVersion): string {
  const hasIn = new Set(flow.edges.map((e) => e.toStep));
  const roots = flow.steps.filter((s) => !hasIn.has(s.stepCode));
  return (roots[0] ?? flow.steps[0]).stepCode;
}

/** Bước đã chạy (có event): trạng thái, thời gian, x/y */
function ranStep(stepCode: string, rows: StepEvent[], now: number, slaMs: number): StepState {
  // Còn lần chạy đã nhận việc (RUNNING) mà chưa có event kết thúc: bước đang xử lý trong service
  const open = rows.filter((r) => r.status === "RUNNING");
  if (open.length) {
    const since = Math.min(...open.map((r) => ms(r.startedAt)));
    const due = since + slaMs;
    return {
      stepCode,
      status: now > due ? "late" : "run",
      events: rows,
      failedCount: rows.filter((r) => r.status === "FAILED").length,
      softError: false,
      startedAt: Math.min(...rows.map((r) => ms(r.startedAt))),
      received: true,
      waitingSince: since,
      dueAt: due,
    };
  }
  // Mỗi dòng event là một lần chạy (khóa step_code + tid), kể cả dòng tid rỗng: service tự quyết định gửi mấy dòng.
  // x/y đếm mọi dòng như nhau
  const runs = rows;
  const nf = runs.filter((r) => r.status === "FAILED").length;
  // ended_at có thể rỗng: lấy giờ kết thúc muộn nhất trong các dòng có giờ; không dòng nào có thì không biết thời gian của bước
  const ends = rows.filter((r) => r.endedAt).map((r) => ms(r.endedAt!));
  const soft = runs.some((r) => r.status === "SUCCESS" && !!r.error);
  // Xong một phần: nhiều lần chạy có lần lỗi, hoặc bước xong nhưng có lời gọi phụ lỗi (lỗi phụ)
  let parts: StepState["parts"];
  if (runs.length > 1) parts = { ok: runs.length - nf, total: runs.length };
  else if (soft) {
    // Lời gọi được gọi lại tính là một, kết quả theo lần cuối
    const calls = groupCalls(rows[0].calls);
    const failed = calls.filter((c) => !c.last.ok).length;
    // Phần = chính bước + từng lời gọi phụ (cột calls). Không có lời gọi nào thì coi như bước + một lời gọi lỗi
    parts = calls.length ? { ok: 1 + calls.length - Math.max(failed, 1), total: 1 + calls.length } : { ok: 1, total: 2 };
  }
  return {
    stepCode,
    status: nf === runs.length ? "fail" : nf > 0 || soft ? "partial" : "ok",
    events: rows,
    failedCount: nf,
    softError: soft,
    parts,
    startedAt: Math.min(...rows.map((r) => ms(r.startedAt))),
    endedAt: ends.length ? Math.max(...ends) : undefined,
  };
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
  const seqOut = seqOutEdges(flow);
  const inn = inEdges(flow);
  const init = initStepOf(flow);
  const sla = Object.fromEntries(flow.steps.map((s) => [s.stepCode, s.slaMs]));
  const steps: Record<string, StepState> = {};
  const warnings: JourneyEval["warnings"] = [];
  const used = new Set<string>();

  // 1. Bước có event
  for (const s of flow.steps) if (rowsBy[s.stepCode]?.length) steps[s.stepCode] = ranStep(s.stepCode, rowsBy[s.stepCode], now, sla[s.stepCode]);
  const ran = (c: string) => !!steps[c]?.events.length;
  // Mốc "xong" của bước để nối và tính hạn bước kế: giờ kết thúc, không có thì giờ bắt đầu
  const doneAt = (c: string) => steps[c].endedAt ?? steps[c].startedAt!;

  // 2. Ghép đường đã đi: mỗi bước có event nối về các bước trước có event (theo cạnh), xét theo thứ tự seq.
  //    - Bỏ bước trước xong sau lúc bước này bắt đầu (trừ khi chỉ còn những bước đó).
  //    - Bỏ bước trước nằm phía trên một bước trước khác: Gạch nợ → Xử lý pending → Thành công thì Thành công nối về
  //      Xử lý pending, không tô thêm đường thẳng Gạch nợ → Thành công.
  //    - Còn nhiều bước trước ngang hàng thì nối cả: Thành công và Hoàn tiền cùng vào Sau giao dịch (hóa đơn đi hai nhánh).
  const reaches = (a: string, b: string): boolean => {
    const seen = new Set<string>();
    const go = (x: string): boolean => {
      if (x === b) return true;
      if (seen.has(x)) return false;
      seen.add(x);
      return (out[x] ?? []).some((n) => used.has(edgeKey(x, n)) && go(n));
    };
    return go(a);
  };
  const seqOf = Object.fromEntries(flow.steps.map((s) => [s.stepCode, s.seq]));
  for (const c of Object.keys(steps).sort((a, b) => seqOf[a] - seqOf[b])) {
    if (c === init) continue;
    let preds = (inn[c] ?? []).filter(ran);
    if (!preds.length) {
      warnings.push({ stepCode: c, message: `bước ${c} có event nhưng không nối được với bước nào trước đó trong ${flow.flowCode} v${flow.version}` });
      continue;
    }
    const beg = steps[c].startedAt!;
    const before = preds.filter((p) => doneAt(p) <= beg + 1000);
    if (before.length) preds = before;
    preds.filter((p) => !preds.some((q) => q !== p && reaches(p, q))).forEach((p) => used.add(edgeKey(p, c)));
  }

  // 3. Bước đang chờ: bước đã xong (không Lỗi) mà chưa đường ra nào được đi
  const wait: Record<string, { since: number; due: number; after?: string }> = {};
  const addWait = (c: string, since: number, due: number, after?: string) => {
    const w = wait[c];
    if (!w || due > w.due) wait[c] = { since, due, after };
  };
  if (!ran(init)) addWait(init, ms(journey.startedAt), ms(journey.startedAt) + sla[init]);
  for (const c of Object.keys(steps)) {
    // Chỉ đường tuần tự: bước được gọi đồng bộ không "chờ tới lượt", bước gọi nó tự gọi sang
    const outs = seqOut[c] ?? [];
    // Bước lỗi thì hành trình dừng; bước đang xử lý (đã nhận việc, chưa xong) thì chưa tới lượt bước kế
    if (!outs.length || steps[c].status === "fail" || steps[c].received) continue;
    if (outs.some((n) => used.has(edgeKey(c, n)))) continue;
    const since = doneAt(c);
    if (outs.length === 1) addWait(outs[0], since, since + sla[outs[0]]);
    else {
      // Rẽ nhánh, chưa biết đi nhánh nào: chờ mọi nhánh, hạn theo nhánh có SLA lớn nhất
      const due = since + Math.max(...outs.map((n) => sla[n]));
      outs.forEach((n) => addWait(n, since, due, c));
    }
  }

  // 3b. Chuỗi gọi đồng bộ: bước đang chạy mà bước nó gọi (cạnh "call") cũng đang chạy thì đang chờ bước đó
  for (const e of flow.edges) {
    if (e.kind !== "call") continue;
    const a = steps[e.fromStep];
    const b = steps[e.toStep];
    if (a?.received && b && (b.status === "run" || b.status === "late")) a.waitingOn = e.toStep;
    // Lỗi lan ngược: bước trước lỗi, và calls của nó ghi lời gọi sang bước sau bị lỗi
    const target = flow.steps.find((s) => s.stepCode === e.toStep)?.componentCode;
    const calledFailed = a?.events.some((r) => r.status === "FAILED" && r.calls?.some((x) => x.target === target && !x.ok));
    if (a?.status === "fail" && b?.status === "fail" && calledFailed) a.causedBy = e.toStep;
  }

  // 4. Còn lại: đang chờ (chạy / kẹt) hoặc không đi qua
  for (const s of flow.steps) {
    if (steps[s.stepCode]) continue;
    const w = wait[s.stepCode];
    steps[s.stepCode] = w
      ? { stepCode: s.stepCode, status: now > w.due ? "late" : "run", events: [], failedCount: 0, softError: false, waitingSince: w.since, dueAt: w.due, waitAfter: w.after }
      : { stepCode: s.stepCode, status: "skip", events: [], failedCount: 0, softError: false };
  }

  return { initStep: init, warnings, steps, usedEdges: [...used], ...verdict(flow, steps, components) };
}

/**
 * Thứ tự ưu tiên trạng thái chung (đã chốt cho CS): Kẹt → Lỗi → Đang chạy → Xong một phần → Thành công.
 *  - Kẹt đứng đầu: ca duy nhất cần chuyển team trực ngay.
 *  - Đang chạy trên Xong một phần: hành trình chưa xong thì chưa kết luận, CS bảo khách chờ.
 */
export const OVERALL_ORDER: OverallStatus[] = ["late", "fail", "run", "partial", "ok"];

/**
 * Trạng thái chung và điểm gãy.
 *  - Trạng thái chung: trạng thái cao nhất trong các bước theo OVERALL_ORDER.
 *  - Điểm gãy: bước cần xử lý (Kẹt, rồi Lỗi, rồi Xong một phần); cùng mức thì bước đầu tiên theo seq.
 */
export function verdict(
  flow: FlowVersion,
  steps: Record<string, StepState>,
  components: Record<string, Component>,
): Pick<JourneyEval, "overall" | "breakPoint"> {
  const ordered = [...flow.steps].sort((a, b) => a.seq - b.seq);
  const ks = new Set(Object.values(steps).map((x) => x.status));
  const overall = OVERALL_ORDER.find((k) => ks.has(k)) ?? "ok";

  // Bước đang chờ bước nó gọi đồng bộ không phải điểm cần xem: điểm gãy là bước sâu nhất của chuỗi
  const firstOf = (k: string) =>
    ordered.find((s) => steps[s.stepCode]?.status === k && !steps[s.stepCode].waitingOn && !steps[s.stepCode].causedBy) ??
    ordered.find((s) => steps[s.stepCode]?.status === k);
  const brk = firstOf("late") ?? firstOf("fail") ?? firstOf("partial");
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

/** Các bước đã chọn ở điểm rẽ nhánh (tên bước), để hiện "Nhánh: Trừ Túi Thần Tài". Lấy từ đường đã đi */
export function branchTitles(flow: FlowVersion, usedEdges: string[]): string[] {
  const out = outEdges(flow);
  const names: string[] = [];
  usedEdges.forEach((k) => {
    const [a, b] = k.split(">");
    if ((out[a] ?? []).length > 1) {
      const t = flow.steps.find((s) => s.stepCode === b)?.title ?? b;
      if (!names.includes(t)) names.push(t);
    }
  });
  return names;
}

/**
 * Thời gian thực tế các bước đã chạy: hợp các khoảng [bắt đầu, kết thúc] của những bước đã có event.
 * Không tính bước chưa có event (đang chạy, quá SLA) và khoảng chờ giữa các bước; bước chạy chồng nhau chỉ tính một lần.
 * Bước không chồng nhau thì bằng đúng tổng các dòng trong khối Thời gian từng bước.
 */
export function runTime(jd: JourneyDetail): { ran: number; live: boolean } {
  const live = jd.eval.overall === "late" || jd.eval.overall === "run";
  const spans = Object.values(jd.eval.steps)
    .filter((x) => x.startedAt !== undefined && x.endedAt !== undefined)
    .map((x) => [x.startedAt!, x.endedAt!] as [number, number])
    .sort((a, b) => a[0] - b[0]);
  let ran = 0;
  let curA = 0;
  let curB = -Infinity;
  for (const [a, b] of spans) {
    if (a > curB) {
      if (curB > curA) ran += curB - curA;
      curA = a;
      curB = b;
    } else curB = Math.max(curB, b);
  }
  if (curB > curA) ran += curB - curA;
  return { ran, live };
}

/**
 * Các bước mang trạng thái chung của hành trình, theo thứ tự trên sơ đồ (seq).
 * Dải trạng thái ghi tên bước, hoặc tổng số bước nếu nhiều ("Lỗi tại 2 bước"); "Xem bước" và bước chọn sẵn khi mở trang trỏ vào bước đầu tiên.
 * Đang chờ sau điểm rẽ nhánh (chưa biết nhánh) thì các nhánh gộp thành chính bước rẽ nhánh: dải ghi "Kẹt sau X".
 * Thành công thì rỗng.
 */
export function focusSteps(jd: JourneyDetail): string[] {
  const o = jd.eval.overall;
  if (o === "ok") return [];
  const all = [...jd.flow.steps].sort((a, b) => a.seq - b.seq).filter((s) => jd.eval.steps[s.stepCode]?.status === o);
  // Chuỗi gọi đồng bộ: chỉ trỏ vào bước sâu nhất, các bước ngoài chỉ đang chờ nó
  const deep = all.filter((s) => !jd.eval.steps[s.stepCode].waitingOn && !jd.eval.steps[s.stepCode].causedBy);
  const codes = (deep.length ? deep : all).map((s) => jd.eval.steps[s.stepCode].waitAfter ?? s.stepCode);
  return [...new Set(codes)];
}
