/*
 * Pipeline: đồ thị bước vẽ trái → phải bằng React Flow.
 *  - mode "journey": tô trạng thái từng trạm, nét hồng là đường đã đi. Trạm gọi hành trình con chỉ mang dấu hiệu; hành trình con nằm ở khối riêng.
 *  - mode "map": bản đồ luồng của một version. Khối to hơn: tên, mã bước, SLA, team.
 *    Tô bước mới, bước sửa, đường mới so với version gốc; tô đường ra vào của bước đang chọn.
 *  - Đường nối gấp khúc, chỗ rẽ đặt ở khe giữa hai cột và chọn làn trống, để không cắt qua khối.
 */
import { memo, useMemo } from "react";
import {
  BaseEdge,
  getSmoothStepPath,
  MarkerType,
  Background,
  BackgroundVariant,
  Controls,
  Handle,
  Position,
  ReactFlow,
  type Edge,
  type EdgeProps,
  type Node,
  type NodeProps,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import type { FlowStep, FlowVersion, JourneyDetail, StepEdge, StepStatus } from "../types";
import { layoutFlow } from "../lib/layout";
import { edgeKey, initStepOf, seqOutEdges } from "../domain/evaluate";
import { fmtChip, fmtDur, STEP_LABEL } from "../lib/format";
import { useCatalog, useWidth } from "../lib/hooks";
import { Icon } from "./Icon";
import { STATUS_ICON } from "./Status";
import { LegendPopover, type LegendGroup } from "./LegendPopover";

/** Kích thước khối, khoảng cột và làn theo mode */
const DIMS = {
  journey: { NW: 224, NH: 88, CW: 280, LH: 120 },
  map: { NW: 224, NH: 88, CW: 280, LH: 120 },
};

type Tone = "ok" | "warn" | "risk" | "accent";
/** Chip trạng thái + số đo trên khối: bản đồ dùng "plain" (SLA), hành trình dùng màu theo trạng thái */
type ChipTone = "plain" | "ok" | "warn" | "risk" | "run" | "late" | "skip";

interface StepData extends Record<string, unknown> {
  title: string;
  sub: string;
  status: StepStatus | "plain" | "new" | "mod" | "del";
  /** Khối lớn: mã bước, team, và số đo bên phải (bản đồ: SLA; hành trình: thời gian chạy, quá hạn, x/y) */
  map?: { code: string; team: string; metric: string; metricTone?: ChipTone; metricIcon?: string; spin?: boolean };
  badge?: { text: string; tone: Tone };
  /** Nhãn trạng thái đọc cho trình đọc màn hình khi khác nhãn chuẩn (ví dụ "Lỗi do Gọi nhà mạng") */
  statusLabel?: string;
  selected: boolean;
  branch: boolean;
  init: boolean;
  onSelect?: () => void;
}
type StepNodeT = Node<StepData, "step">;

/** Khối của bản đồ luồng: tên + rẽ nhánh / mã bước + SLA / team */
/**
 * Khối lớn: tên bước (+ dấu rẽ nhánh) / mã bước + một chip / team.
 * Chip gộp trạng thái và số đo vào một chỗ: bản đồ hiện SLA, hành trình hiện "✓ 380ms" (xanh / đỏ theo SLA), "⟳ 30s" (đang chạy / kẹt), "⚠ 5/6".
 */
function MapNodeBody({ data }: { data: StepData }) {
  const m = data.map!;
  return (
    <>
      <span className="pn-top">
        <span className="pnode-title">{data.title}</span>
        {data.branch ? (
          <span className="pn-branch" title="Điểm rẽ nhánh">
            <Icon name="branch" size={12} />
          </span>
        ) : null}
      </span>
      <span className="pn-mid">
        <code className="pn-code">{m.code}</code>
        {m.metric ? (
          <span className={`pn-chip t-${m.metricTone ?? "plain"}`} title={m.metricTone === "late" ? "Chưa xong, đã quá SLA" : undefined}>
            {m.metricIcon ? <Icon name={m.metricIcon} size={11} stroke={2.6} className={m.spin ? "spin" : undefined} /> : null}
            {m.metric}
          </span>
        ) : null}
      </span>
      <span className="pn-team">
        <Icon name="users" size={11} /> {m.team}
      </span>
    </>
  );
}

const StepNode = memo(function StepNode({ data }: NodeProps<StepNodeT>) {
  const st = data.status;
  if (data.map)
    return (
      <>
        <Handle type="target" position={Position.Left} id="l" className="h-hidden" isConnectable={false} />
        <button
          type="button"
          className={`pnode pnode-map s-${st}${data.selected ? " is-sel" : ""}${data.onSelect ? "" : " is-static"}`}
          onClick={data.onSelect}
          aria-label={`${data.title} (${data.map.code})${st === "del" ? ": đã bỏ ở bản này" : st !== "plain" && st !== "new" && st !== "mod" ? `: ${data.statusLabel ?? STEP_LABEL[st as StepStatus]}` : ""}`}
          aria-pressed={data.selected}
        >
          <MapNodeBody data={data} />
          {data.init ? <span className="pnode-start" title="Bước đầu" /> : null}
        </button>
        {data.badge ? <span className={`pbadge t-${data.badge.tone}`}>{data.badge.text}</span> : null}
        <Handle type="source" position={Position.Right} id="r" className="h-hidden" isConnectable={false} />
      </>
    );
  const plain = st === "plain" || st === "new" || st === "mod" || st === "del";
  const icon = plain ? (data.branch ? "branch" : null) : STATUS_ICON[st as StepStatus];
  const label = plain ? data.title : `${data.title}: ${data.statusLabel ?? STEP_LABEL[st as StepStatus]}`;
  return (
    <>
      <Handle type="target" position={Position.Left} id="l" className="h-hidden" isConnectable={false} />
      <button
        type="button"
        className={`pnode s-${st}${data.selected ? " is-sel" : ""}${data.onSelect ? "" : " is-static"}`}
        onClick={data.onSelect}
        aria-label={label}
        aria-pressed={data.selected}
        tabIndex={data.onSelect ? 0 : -1}
      >
        {icon ? (
          <span className={`pnode-ic s-${st}`}>
            <Icon name={icon} size={13} stroke={2.6} className={st === "run" ? "spin" : undefined} />
          </span>
        ) : null}
        <span className="pnode-body">
          <span className="pnode-title">{data.title}</span>
          <span className="pnode-sub">{data.sub}</span>
        </span>
        {data.init ? <span className="pnode-start" title="Bước đầu" /> : null}
      </button>
      {data.badge ? <span className={`pbadge t-${data.badge.tone}`}>{data.badge.text}</span> : null}
      <Handle type="source" position={Position.Right} id="r" className="h-hidden" isConnectable={false} />
    </>
  );
});

/** Đường gấp khúc, chỗ rẽ dọc đặt ở `cx` (khe giữa hai cột) */
function RouteEdge({ sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, data, markerEnd, style }: EdgeProps) {
  const [path, labelX, labelY] = getSmoothStepPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
    borderRadius: 10,
    centerX: (data as { cx?: number } | undefined)?.cx,
  });
  // Cạnh gọi đồng bộ: ghi chữ "gọi" giữa đường để phân biệt với đường tuần tự
  const call = (data as { call?: boolean } | undefined)?.call;
  return (
    <BaseEdge
      path={path}
      markerEnd={markerEnd}
      style={style}
      label={call ? "gọi" : undefined}
      labelX={labelX}
      labelY={labelY}
      labelShowBg
      labelBgPadding={[6, 2]}
      labelBgBorderRadius={6}
      labelStyle={{ fontSize: 11, fontWeight: 600, fill: "var(--muted)" }}
      labelBgStyle={{ fill: "var(--canvas)" }}
    />
  );
}

const nodeTypes = { step: StepNode };
const edgeTypes = { route: RouteEdge };

/** Thay đổi so với version gốc, để tô trên bản đồ */
export interface MapDiff {
  added: Set<string>;
  changed: Set<string>;
  /** `${from}>${to}` */
  newEdges: Set<string>;
  /** Bước có ở bản trước, bản này bỏ: vẫn vẽ mờ ở chỗ cũ để thấy bản này bỏ gì */
  removedSteps: FlowStep[];
  /** Đường có ở bản trước, bản này bỏ */
  removedEdges: StepEdge[];
}

export interface PipelineProps {
  mode: "journey" | "map";
  flow: FlowVersion;
  journey?: JourneyDetail;
  /** Bước đang chọn, dạng `${journeyId}:${stepCode}` hoặc stepCode khi mode map */
  selected?: string;
  onSelect?: (journeyId: string, stepCode: string) => void;
  diff?: MapDiff;
}

export function Pipeline({ mode, flow, journey, selected, onSelect, diff }: PipelineProps) {
  const { NW, NH, CW, LH } = DIMS[mode];
  const { teamOfComp, comp, team } = useCatalog();
  const [wrapRef, width] = useWidth<HTMLDivElement>();

  const built = useMemo(() => {
    const nodes: Node[] = [];
    const edges: Edge[] = [];

    const teamName = (compCode: string, override?: string) => {
      const t = override ? team(override) : teamOfComp(compCode);
      return t?.name ?? comp(compCode)?.external ?? compCode;
    };

    function addFlow(f: FlowVersion, jd: JourneyDetail | undefined, ox: number, oy: number) {
      const { pos } = layoutFlow(f);
      const taken = new Set(Object.values(pos).map((p) => `${p.lane}:${p.col}`));
      const laneFree = (lane: number, c1: number, c2: number) => {
        for (let c = c1; c <= c2; c++) if (taken.has(`${lane}:${c}`)) return false;
        return true;
      };
      const gap = (CW - NW) / 2;
      /** Chỗ rẽ dọc: đi ngang trên làn trống rồi mới rẽ, để không cắt qua khối */
      const centerX = (from: string, to: string) => {
        const a = pos[from];
        const b = pos[to];
        if (!a || !b || a.lane === b.lane) return undefined;
        const nearTarget = ox + b.col * CW - gap;
        const nearSource = ox + a.col * CW + NW + gap;
        if (b.col - a.col <= 1) return nearSource;
        if (laneFree(a.lane, a.col + 1, b.col - 1)) return nearTarget;
        return nearSource;
      };
      const selStep = mode === "map" ? selected : undefined;
      // Rẽ nhánh và bước đầu tính theo bản đang xem, không tính đường đã bỏ
      // Rẽ nhánh chỉ tính đường tuần tự: cạnh gọi đồng bộ không phải một nhánh
      const out = seqOutEdges(flow);
      const delSteps = new Set(diff?.removedSteps.map((s) => s.stepCode) ?? []);
      const delEdges = new Set(diff?.removedEdges.map((e) => edgeKey(e.fromStep, e.toStep)) ?? []);
      const jid = jd?.journey.journeyId ?? "map";
      const used = new Set(jd?.eval.usedEdges ?? []);
      const now = jd?.evaluatedAt ?? 0;
      f.steps.forEach((s) => {
        const p = pos[s.stepCode];
        const st = jd?.eval.steps[s.stepCode];
        const kids = jd?.children.filter((c) => c.journey.parentStepCode === s.stepCode) ?? [];
        const sub = teamName(s.componentCode, s.teamOverride);
        // Số đo bên phải khối
        let metric = fmtDur(s.slaMs);
        let metricTone: ChipTone = "plain";
        let metricIcon: string | undefined = "clock";
        let spin = false;
        if (st) {
          // Chip chỉ có đúng các kiểu trong chú thích (PipelineLegend), không thêm kiểu riêng
          if (st.status === "partial" && st.parts) {
            // Xong một phần: phần thành công / tổng phần (lần chạy, hoặc bước + lời gọi phụ)
            metric = `${st.parts.ok}/${st.parts.total}`;
            metricTone = "warn";
            metricIcon = "alert";
          } else if (st.status === "late" && st.waitingSince !== undefined) {
            // Chưa có event, đã quá SLA: y như chip "đang chạy" (thời gian chạy tới giờ xem, icon xoay), chỉ đổi sang màu đỏ
            metric = fmtChip(now - st.waitingSince);
            metricTone = "late";
            metricIcon = "loader";
            spin = true;
          } else if (st.startedAt !== undefined && st.endedAt !== undefined) {
            // Đã xong (thành công hay lỗi, chạy một hay nhiều lần): ✓ + thời gian, màu chỉ theo SLA (trong / quá).
            // Lỗi đã thể hiện ở màu khối, chip không báo lại.
            const d = st.endedAt - st.startedAt;
            metric = fmtChip(d);
            metricTone = d > s.slaMs ? "risk" : "ok";
            metricIcon = "check";
          } else if (st.waitingSince !== undefined) {
            // Chưa có event, còn trong hạn (quá hạn đã rơi vào nhánh "late" ở trên): cùng màu với khối "Đang chạy"
            metric = fmtChip(now - st.waitingSince);
            metricTone = "run";
            metricIcon = "loader";
            spin = true;
          } else {
            metric = "";
            metricTone = "skip";
            metricIcon = undefined;
          }
        }
        const id = `${jid}:${s.stepCode}`;
        const selKey = mode === "map" ? s.stepCode : id;
        nodes.push({
          id,
          type: "step",
          position: { x: ox + p.col * CW, y: oy + p.lane * LH },
          data: {
            title: s.title,
            sub,
            // Lỗi lan ngược từ bước nó gọi: tô vàng (cảnh báo), gốc lỗi mới đỏ
            status: st ? (st.causedBy ? "partial" : st.status) : delSteps.has(s.stepCode) ? "del" : diff?.added.has(s.stepCode) ? "new" : diff?.changed.has(s.stepCode) ? "mod" : "plain",
            map: { code: s.stepCode, team: teamName(s.componentCode, s.teamOverride), metric, metricTone, metricIcon, spin },
            badge: kids.length
              ? { text: `${kids.length} hành trình con`, tone: "accent" }
              : st?.waitingOn
                ? { text: `chờ ${f.steps.find((x) => x.stepCode === st.waitingOn)?.title ?? st.waitingOn}`, tone: "accent" }
                : st?.causedBy
                  ? { text: `lỗi do ${f.steps.find((x) => x.stepCode === st.causedBy)?.title ?? st.causedBy}`, tone: "warn" }
                  : undefined,
            statusLabel: st?.causedBy ? `Lỗi do ${f.steps.find((x) => x.stepCode === st.causedBy)?.title ?? st.causedBy}` : undefined,
            selected: selected === selKey,
            branch: (out[s.stepCode] ?? []).length > 1,
            init: s.stepCode === (jd ? jd.eval.initStep : initStepOf(flow)),
            // Bước đã bỏ chỉ để nhìn, không bấm được (bản này không còn bước đó)
            onSelect: onSelect && !delSteps.has(s.stepCode) ? () => onSelect(jid, s.stepCode) : undefined,
          } satisfies StepData,
          width: NW,
          height: NH,
          draggable: false,
          selectable: false,
          connectable: false,
        });
      });
      f.edges.forEach((e) => {
        const on = used.has(edgeKey(e.fromStep, e.toStep));
        const tgt = jd?.eval.steps[e.toStep]?.status;
        const isNew = !!diff?.newEdges.has(`${e.fromStep}>${e.toStep}`);
        const isDel = delEdges.has(edgeKey(e.fromStep, e.toStep));
        const isSel = !isDel && !!selStep && (e.fromStep === selStep || e.toStep === selStep);
        const mapCls = `e-map${isDel ? " e-del" : isNew ? " e-new" : ""}${isSel ? " e-sel" : ""}`;
        edges.push({
          id: `${jid}:${e.fromStep}>${e.toStep}`,
          source: `${jid}:${e.fromStep}`,
          target: `${jid}:${e.toStep}`,
          sourceHandle: "r",
          targetHandle: "l",
          type: "route",
          data: { cx: centerX(e.fromStep, e.toStep), call: e.kind === "call" },
          className: mode === "map" ? mapCls : on ? "e-on" : "e-off",
          animated: on && (tgt === "late" || tgt === "run"),
          zIndex: mode === "map" ? (isSel ? 3 : isNew ? 2 : isDel ? 0 : 1) : on ? 2 : 1,
          markerEnd:
            mode === "map"
              ? { type: MarkerType.ArrowClosed, width: 14, height: 14, color: isSel ? "var(--accent)" : isNew ? "var(--ok)" : isDel ? "var(--line-strong)" : "var(--muted)" }
              : { type: MarkerType.ArrowClosed, width: 14, height: 14, color: on ? "var(--accent)" : "var(--line-strong)" },
        });
      });
    }

    // Bản đồ luồng có so bản trước: vẽ thêm bước, đường đã bỏ (mờ) để xếp đúng chỗ cũ
    const ghost =
      mode === "map" && diff && (diff.removedSteps.length || diff.removedEdges.length)
        ? { ...flow, steps: [...flow.steps, ...diff.removedSteps], edges: [...flow.edges, ...diff.removedEdges] }
        : flow;
    // Hành trình con không vẽ chung sơ đồ: khối gọi nó chỉ mang dấu hiệu, danh sách nằm ở khối riêng bên dưới
    addFlow(ghost, journey, 0, 0);

    // Khung nội dung, để tự canh zoom và vị trí
    const xs = nodes.map((n) => n.position.x);
    const ys = nodes.map((n) => n.position.y);
    const x2 = nodes.map((n) => n.position.x + (n.width ?? NW));
    const y2 = nodes.map((n) => n.position.y + (n.height ?? NH));
    const box = { minX: Math.min(...xs), minY: Math.min(...ys) - 12, maxX: Math.max(...x2) + 8, maxY: Math.max(...y2) };
    return { nodes, edges, box };
  }, [flow, journey, selected, mode, diff, onSelect, team, teamOfComp, comp, NW, NH, CW, LH]);

  // Zoom vừa bề ngang; nếu luồng dài thì giữ chữ đọc được và canh vào bước đang chọn
  const { box } = built;
  const cw = box.maxX - box.minX;
  const ch = box.maxY - box.minY;
  const avail = Math.max(width - 32, 200);
  // Bản đồ luồng là cái nhìn tổng: cho thu nhỏ hơn để thấy cả luồng
  // Bản đồ luồng giữ cỡ thật để đọc rõ, luồng dài thì kéo ngang
  const zoom = 1;
  const height = Math.round(Math.min(680, Math.max(180, ch * zoom + 56)));
  // Hành trình: canh vào trạm đang chọn. Bản đồ luồng: giữ nguyên chỗ đang xem khi bấm chọn bước, không nhảy.
  const focusNode = mode === "map" ? undefined : built.nodes.find((n) => (n.data as StepData).selected);
  let x: number;
  if (cw * zoom <= avail) x = (width - cw * zoom) / 2 - box.minX * zoom;
  else {
    const fx = focusNode ? focusNode.position.x + NW / 2 : box.minX;
    x = width / 2 - fx * zoom;
    x = Math.min(16 - box.minX * zoom, Math.max(width - 16 - box.maxX * zoom, x));
  }
  const y = (height - ch * zoom) / 2 - box.minY * zoom;
  const vpKey = `${flow.flowCode}-${flow.version}-${journey?.journey.journeyId ?? ""}-${Math.round(width / 40)}-${focusNode?.id ?? ""}`;

  return (
    <div ref={wrapRef} className={`pipeline${cw * zoom > avail ? " is-wide" : ""}`} style={{ height }}>
      {width > 0 ? (
        <ReactFlow
          key={vpKey}
          nodes={built.nodes}
          edges={built.edges}
          nodeTypes={nodeTypes}
          edgeTypes={edgeTypes}
          defaultViewport={{ x, y, zoom }}
          minZoom={0.35}
          maxZoom={1.6}
          nodesDraggable={false}
          nodesConnectable={false}
          elementsSelectable={false}
          zoomOnScroll={false}
          zoomOnDoubleClick={false}
          preventScrolling={false}
          proOptions={{ hideAttribution: true }}
        >
          <Background variant={BackgroundVariant.Dots} gap={18} size={1.2} className="pipeline-bg" />
          <Controls showInteractive={false} position="bottom-right" />
        </ReactFlow>
      ) : null}
    </div>
  );
}

export function PipelineLegend({ mode, withDiff }: { mode: "journey" | "map"; withDiff?: boolean }) {
  const groups: LegendGroup[] =
    mode === "map"
      ? [
          {
            title: "Ký hiệu",
            rows: [
              { mark: <i className="lg-start" />, label: "Bước đầu", desc: "Nơi luồng bắt đầu" },
              { mark: <span className="pn-branch"><Icon name="branch" size={12} /></span>, label: "Rẽ nhánh", desc: "Bước có nhiều đường đi tiếp" },
              { mark: <span className="pn-chip t-plain"><Icon name="clock" size={12} />30s</span>, label: "SLA", desc: "Thời gian tối đa cho riêng bước" },
              { mark: <i className="lg-path" />, label: "Đường đang chọn", desc: "Đường vào, ra của bước đang chọn" },
            ],
          },
          ...(withDiff
            ? [
                {
                  title: "So với bản trước",
                  rows: [
                    { mark: <i className="lg-node new" />, label: "Bước mới", desc: "Bản trước chưa có" },
                    { mark: <i className="lg-node mod" />, label: "Bước sửa", desc: "Đổi SLA, tên hoặc team" },
                    { mark: <i className="lg-edge new" />, label: "Đường mới", desc: "Nối mới giữa hai bước" },
                    { mark: <i className="lg-node del" />, label: "Bước bỏ", desc: "Bản trước có, bản này bỏ" },
                    { mark: <i className="lg-edge del" />, label: "Đường bỏ", desc: "Bản trước có, bản này bỏ" },
                  ],
                },
              ]
            : []),
        ]
      : [
          {
            title: "Trạng thái bước",
            rows: [
              { mark: <i className="lg-node s-ok" />, label: "Thành công", desc: "Chạy xong, không lỗi" },
              // Cùng màu vàng: xong một phần và lỗi lan ngược từ bước nó gọi đồng bộ, gộp một dòng
              { mark: <i className="lg-node s-partial" />, label: "Xong một phần / lỗi lan", desc: "Có lần chạy hoặc lời gọi lỗi, hoặc chỉ nhận lỗi từ bước nó gọi đồng bộ" },
              { mark: <i className="lg-node s-fail" />, label: "Lỗi", desc: "Bước trả về lỗi, là gốc lỗi" },
              { mark: <i className="lg-node s-late" />, label: "Đang kẹt", desc: "Chưa xong, đã quá SLA" },
              { mark: <i className="lg-node s-run" />, label: "Đang chạy", desc: "Chưa xong, còn trong hạn" },
              { mark: <i className="lg-node s-skip" />, label: "Không đi qua", desc: "Đi nhánh khác hoặc chưa tới" },
            ],
          },
          {
            title: "Đường và số trên bước",
            rows: [
              { mark: <i className="lg-path" />, label: "Đã đi", desc: "Đường giao dịch đã đi qua" },
              { mark: <span className="pn-branch"><Icon name="branch" size={12} /></span>, label: "Rẽ nhánh", desc: "Bước có nhiều đường đi tiếp" },
              { mark: <span className="pn-chip t-ok"><Icon name="check" size={11} />60ms</span>, label: "Trong SLA", desc: "Thời gian chạy chưa vượt hạn" },
              { mark: <span className="pn-chip t-risk"><Icon name="check" size={11} />3s</span>, label: "Quá SLA", desc: "Đã xong nhưng vượt hạn" },
              { mark: <span className="pn-chip t-run"><Icon name="loader" size={11} className="spin" />30s</span>, label: "Đang chạy", desc: "Chưa xong, còn trong hạn" },
              { mark: <span className="pn-chip t-late"><Icon name="loader" size={11} className="spin" />45s</span>, label: "Đang kẹt", desc: "Chưa xong, đã quá hạn" },
              { mark: <span className="pn-chip t-warn"><Icon name="alert" size={11} />5/6</span>, label: "Xong một phần", desc: "Phần thành công / tổng: lần chạy, hoặc bước + lời gọi bên khác" },
            ],
          },
        ];

  return <LegendPopover groups={groups} tip="Bấm vào một bước để xem chi tiết. Luồng dài thì kéo sơ đồ sang ngang." />;
}
