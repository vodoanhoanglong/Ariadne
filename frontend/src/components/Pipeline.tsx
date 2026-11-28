/*
 * Pipeline: đồ thị bước vẽ trái → phải bằng React Flow.
 *  - mode "journey": tô trạng thái từng trạm, nét hồng là đường đã đi, hành trình con lồng dưới trạm đã gọi nó.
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
import type { FlowVersion, JourneyDetail, StepStatus } from "../types";
import { layoutFlow } from "../lib/layout";
import { edgeKey, initStepOf, outEdges } from "../domain/evaluate";
import { fmtDur, OVERALL_LABEL, STEP_LABEL } from "../lib/format";
import { useCatalog, useWidth } from "../lib/hooks";
import { Icon } from "./Icon";
import { STATUS_ICON } from "./Status";

/** Kích thước khối, khoảng cột và làn theo mode */
const DIMS = {
  journey: { NW: 224, NH: 88, CW: 280, LH: 120 },
  map: { NW: 224, NH: 88, CW: 280, LH: 120 },
};

type Tone = "ok" | "warn" | "risk" | "accent";
/** Chip trạng thái + số đo trên khối: bản đồ dùng "plain" (SLA), hành trình dùng màu theo trạng thái */
type ChipTone = "plain" | "ok" | "warn" | "risk" | "run" | "skip";

interface StepData extends Record<string, unknown> {
  title: string;
  sub: string;
  status: StepStatus | "plain" | "new" | "mod";
  /** Khối lớn: mã bước, team, và số đo bên phải (bản đồ: SLA; hành trình: thời gian chạy, quá hạn, x/y) */
  map?: { code: string; team: string; metric: string; metricTone?: ChipTone; metricIcon?: string; spin?: boolean };
  badge?: { text: string; tone: Tone };
  selected: boolean;
  branch: boolean;
  init: boolean;
  onSelect?: () => void;
}
interface FrameData extends Record<string, unknown> {
  title: string;
  status: StepStatus;
  onOpen?: () => void;
}
type StepNodeT = Node<StepData, "step">;
type FrameNodeT = Node<FrameData, "frame">;

/** Khối của bản đồ luồng: tên + rẽ nhánh / mã bước + SLA / team */
/**
 * Khối lớn: tên bước (+ dấu rẽ nhánh) / mã bước + một chip / team.
 * Chip gộp trạng thái và số đo vào một chỗ: bản đồ hiện SLA, hành trình hiện "✓ 380ms", "⏱ quá 1m 20s", "⟳ 30s".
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
          <span className={`pn-chip t-${m.metricTone ?? "plain"}`} title={m.metricTone === "risk" && m.metricIcon === "clock" ? "Đã quá SLA" : undefined}>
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
          aria-label={`${data.title} (${data.map.code})${st !== "plain" && st !== "new" && st !== "mod" ? `: ${STEP_LABEL[st as StepStatus]}` : ""}`}
          aria-pressed={data.selected}
        >
          <MapNodeBody data={data} />
          {data.init ? <span className="pnode-start" title="Bước đầu" /> : null}
        </button>
        {data.badge ? <span className={`pbadge t-${data.badge.tone}`}>{data.badge.text}</span> : null}
        <Handle type="source" position={Position.Right} id="r" className="h-hidden" isConnectable={false} />
        <Handle type="source" position={Position.Bottom} id="b" className="h-hidden" isConnectable={false} />
      </>
    );
  const plain = st === "plain" || st === "new" || st === "mod";
  const icon = plain ? (data.branch ? "branch" : null) : STATUS_ICON[st];
  const label = plain ? data.title : `${data.title}: ${STEP_LABEL[st]}`;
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
      <Handle type="source" position={Position.Bottom} id="b" className="h-hidden" isConnectable={false} />
    </>
  );
});

const FrameNode = memo(function FrameNode({ data }: NodeProps<FrameNodeT>) {
  return (
    <div className={`pframe s-${data.status}`}>
      <Handle type="target" position={Position.Top} id="t" className="h-hidden" isConnectable={false} />
      <div className="pframe-head">
        <span className="pframe-title">
          <Icon name="layers" size={13} />
          <span className="pframe-k">Hành trình con</span>
          <b>{data.title}</b>
          <span className={`pframe-st s-${data.status}`}>
            <i />
            {OVERALL_LABEL[data.status as keyof typeof OVERALL_LABEL]}
          </span>
        </span>
        {data.onOpen ? (
          <button type="button" className="pframe-open" onClick={data.onOpen}>
            Mở <Icon name="next" size={12} />
          </button>
        ) : null}
      </div>
    </div>
  );
});

/** Đường gấp khúc, chỗ rẽ dọc đặt ở `cx` (khe giữa hai cột) */
function RouteEdge({ sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, data, markerEnd, style }: EdgeProps) {
  const [path] = getSmoothStepPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
    borderRadius: 10,
    centerX: (data as { cx?: number } | undefined)?.cx,
  });
  return <BaseEdge path={path} markerEnd={markerEnd} style={style} />;
}

const nodeTypes = { step: StepNode, frame: FrameNode };
const edgeTypes = { route: RouteEdge };

/** Thay đổi so với version gốc, để tô trên bản đồ */
export interface MapDiff {
  added: Set<string>;
  changed: Set<string>;
  /** `${from}>${to}` */
  newEdges: Set<string>;
}

export interface PipelineProps {
  mode: "journey" | "map";
  flow: FlowVersion;
  journey?: JourneyDetail;
  /** Bước đang chọn, dạng `${journeyId}:${stepCode}` hoặc stepCode khi mode map */
  selected?: string;
  onSelect?: (journeyId: string, stepCode: string) => void;
  onOpenJourney?: (journeyId: string) => void;
  diff?: MapDiff;
}

export function Pipeline({ mode, flow, journey, selected, onSelect, onOpenJourney, diff }: PipelineProps) {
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
      const out = outEdges(f);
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
          if (st.events.length > 1 || st.status === "partial") {
            metric = `${st.events.length - st.failedCount}/${st.events.length}`;
            metricTone = st.failedCount ? "warn" : "ok";
            metricIcon = st.failedCount ? "alert" : "check";
          } else if (st.status === "late" && st.dueAt) {
            metric = `+${fmtDur(now - st.dueAt)}`;
            metricTone = "risk";
            metricIcon = "clock";
          } else if (st.startedAt !== undefined && st.endedAt !== undefined) {
            metric = fmtDur(st.endedAt - st.startedAt);
            metricTone = st.status === "fail" ? "risk" : st.softError ? "warn" : "ok";
            metricIcon = st.status === "fail" ? "x" : st.softError ? "alert" : "check";
          } else if (st.waitingSince !== undefined) {
            metric = fmtDur(now - st.waitingSince);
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
            status: st ? st.status : diff?.added.has(s.stepCode) ? "new" : diff?.changed.has(s.stepCode) ? "mod" : "plain",
            map: { code: s.stepCode, team: teamName(s.componentCode, s.teamOverride), metric, metricTone, metricIcon, spin },
            badge: kids.length ? { text: `${kids.length} hành trình con`, tone: "accent" } : undefined,
            selected: selected === selKey,
            branch: (out[s.stepCode] ?? []).length > 1,
            init: s.stepCode === (jd ? jd.eval.initStep : initStepOf(f)),
            onSelect: onSelect ? () => onSelect(jid, s.stepCode) : undefined,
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
        const isSel = !!selStep && (e.fromStep === selStep || e.toStep === selStep);
        const mapCls = `e-map${isNew ? " e-new" : ""}${isSel ? " e-sel" : ""}`;
        edges.push({
          id: `${jid}:${e.fromStep}>${e.toStep}`,
          source: `${jid}:${e.fromStep}`,
          target: `${jid}:${e.toStep}`,
          sourceHandle: "r",
          targetHandle: "l",
          type: "route",
          data: { cx: centerX(e.fromStep, e.toStep) },
          className: mode === "map" ? mapCls : on ? "e-on" : "e-off",
          animated: on && (tgt === "late" || tgt === "run"),
          zIndex: mode === "map" ? (isSel ? 3 : isNew ? 2 : 1) : on ? 2 : 1,
          markerEnd:
            mode === "map"
              ? { type: MarkerType.ArrowClosed, width: 14, height: 14, color: isSel ? "var(--accent)" : isNew ? "var(--ok)" : "var(--muted)" }
              : { type: MarkerType.ArrowClosed, width: 14, height: 14, color: on ? "var(--accent)" : "var(--line-strong)" },
        });
      });
      return pos;
    }

    const pos = addFlow(flow, journey, 0, 0);
    const { lanes, cols } = layoutFlow(flow);
    const parentW = (cols - 1) * CW + NW;

    // Hành trình con: lồng dưới trạm đã gọi nó
    let rowY = lanes * LH + 64;
    journey?.children.forEach((child) => {
      const cl = layoutFlow(child.flow);
      const parentStep = child.journey.parentStepCode ?? "";
      const pp = pos[parentStep] ?? { col: 0, lane: 0 };
      const childW = (cl.cols - 1) * CW + NW;
      // Canh giữa dưới trạm đã gọi, nhưng giữ trong bề ngang của hành trình cha
      const ox = Math.max(0, Math.min(pp.col * CW + NW / 2 - childW / 2, parentW - childW));
      const oy = rowY + 40;
      nodes.push({
        id: `frame:${child.journey.journeyId}`,
        type: "frame",
        position: { x: ox - 20, y: rowY },
        data: {
          title: child.flow.name,
          status: child.eval.overall,
          onOpen: onOpenJourney ? () => onOpenJourney(child.journey.journeyId) : undefined,
        } satisfies FrameData,
        style: { width: childW + 40, height: cl.lanes * LH - (LH - NH) + 64 },
        width: childW + 40,
        height: cl.lanes * LH - (LH - NH) + 64,
        draggable: false,
        selectable: false,
        connectable: false,
        zIndex: -1,
      });
      addFlow(child.flow, child, ox, oy);
      edges.push({
        id: `link:${child.journey.journeyId}`,
        source: `${journey.journey.journeyId}:${parentStep}`,
        sourceHandle: "b",
        target: `frame:${child.journey.journeyId}`,
        targetHandle: "t",
        className: "e-child",
        type: "smoothstep",
      });
      rowY = oy + cl.lanes * LH + 40;
    });

    // Khung nội dung, để tự canh zoom và vị trí
    const xs = nodes.map((n) => n.position.x);
    const ys = nodes.map((n) => n.position.y);
    const x2 = nodes.map((n) => n.position.x + (n.width ?? NW));
    const y2 = nodes.map((n) => n.position.y + (n.height ?? NH));
    const box = { minX: Math.min(...xs), minY: Math.min(...ys) - 12, maxX: Math.max(...x2) + 8, maxY: Math.max(...y2) };
    return { nodes, edges, box };
  }, [flow, journey, selected, mode, diff, onSelect, onOpenJourney, team, teamOfComp, comp, NW, NH, CW, LH]);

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
  if (mode === "map")
    return (
      <div className="legend">
        <span><i className="lg-start" />Bước đầu</span>
        <span><Icon name="branch" size={13} />Rẽ nhánh</span>
        {withDiff ? (
          <>
            <span><i className="lg-node new" />Bước mới</span>
            <span><i className="lg-node mod" />Bước sửa</span>
            <span><i className="lg-edge new" />Đường mới</span>
          </>
        ) : null}
      </div>
    );
  return (
    <div className="legend">
      <span><i className="lg-path" />Đã đi</span>
      {(["ok", "partial", "fail", "late", "run", "skip"] as StepStatus[]).map((s) => (
        <span key={s}><i className={`lg-node s-${s}`} />{STEP_LABEL[s]}</span>
      ))}
    </div>
  );
}
