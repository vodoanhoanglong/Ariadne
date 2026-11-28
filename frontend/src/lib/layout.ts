/*
 * Xếp đồ thị bước thành pipeline trái → phải.
 *  - Cột = đường dài nhất từ bước đầu.
 *  - Làn: đường chính đi thẳng một làn. Ở điểm rẽ nhánh, nhánh "chính" giữ làn của bước trước;
 *    nhánh vòng (dẫn tới một nhánh khác của cùng điểm rẽ, như PENDING → RESULT_OK) và nhánh phụ
 *    lấy làn trống gần nhất.
 * Catalog chỉ có seq, không lưu toạ độ, nên FE tự xếp.
 */
import type { FlowVersion } from "../types";
import { initStepOf, outEdges } from "../domain/evaluate";

export interface Placed {
  col: number;
  lane: number;
}

export function layoutFlow(flow: FlowVersion): { pos: Record<string, Placed>; cols: number; lanes: number } {
  const out = outEdges(flow);
  const seq: Record<string, number> = {};
  flow.steps.forEach((s) => (seq[s.stepCode] = s.seq));
  const bySeq = (a: string, b: string) => seq[a] - seq[b];

  // Cột theo đường dài nhất (đồ thị không vòng, đã kiểm khi publish)
  const col: Record<string, number> = {};
  const order = [...flow.steps].sort((a, b) => a.seq - b.seq).map((s) => s.stepCode);
  const init = initStepOf(flow);
  order.forEach((c) => (col[c] = c === init ? 0 : -1));
  // Lặp đủ số bước để lan truyền (đồ thị nhỏ, vài chục bước)
  for (let i = 0; i < order.length; i++)
    order.forEach((c) => {
      if (col[c] < 0) return;
      (out[c] ?? []).forEach((n) => (col[n] = Math.max(col[n], col[c] + 1)));
    });
  order.forEach((c) => {
    if (col[c] < 0) col[c] = 0;
  });

  const reaches = (a: string, b: string, seen = new Set<string>()): boolean => {
    if (a === b) return true;
    if (seen.has(a)) return false;
    seen.add(a);
    return (out[a] ?? []).some((n) => reaches(n, b, seen));
  };

  const lane: Record<string, number> = {};
  const laneNodes: string[][] = [];
  const put = (c: string, l: number) => {
    if (lane[c] !== undefined) laneNodes[lane[c]] = laneNodes[lane[c]].filter((n) => n !== c);
    lane[c] = l;
    (laneNodes[l] ||= []).push(c);
  };
  const freeLaneFrom = (startCol: number) => {
    for (let l = 0; ; l++) if (!(laneNodes[l] ?? []).some((n) => col[n] >= startCol)) return l;
  };
  const slotFree = (l: number, c: string) => !(laneNodes[l] ?? []).some((n) => n !== c && col[n] === col[c]);

  put(init, 0);
  const topo = [...order].sort((a, b) => col[a] - col[b] || bySeq(a, b));
  topo.forEach((c) => {
    if (lane[c] === undefined) put(c, freeLaneFrom(col[c]));
    const succ = [...(out[c] ?? [])];
    const isDetour = (s: string) => succ.some((o) => o !== s && reaches(s, o));
    succ.sort((a, b) => Number(isDetour(a)) - Number(isDetour(b)) || bySeq(a, b));
    succ.forEach((s, i) => {
      if (i === 0) {
        // Nhánh chính giữ làn của bước trước. Bước gộp (nhiều bước trước) lấy làn thấp nhất còn trống.
        if (lane[s] === undefined || (lane[s] > lane[c] && slotFree(lane[c], s))) put(s, lane[c]);
      } else if (lane[s] === undefined) put(s, freeLaneFrom(col[c] + 1));
    });
  });

  const pos: Record<string, Placed> = {};
  order.forEach((c) => (pos[c] = { col: col[c], lane: lane[c] }));
  return {
    pos,
    cols: Math.max(...Object.values(col)) + 1,
    lanes: Math.max(...Object.values(lane)) + 1,
  };
}
