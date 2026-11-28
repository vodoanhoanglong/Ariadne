import type { FlowStatus, OverallStatus, StepStatus } from "../types";
import { OVERALL_LABEL, STEP_LABEL } from "../lib/format";
import { Icon } from "./Icon";

export const STATUS_ICON: Record<StepStatus, string> = {
  ok: "check",
  partial: "alert",
  fail: "x",
  late: "clock",
  run: "loader",
  skip: "minus",
};

export function StatusIcon({ status, size = 14 }: { status: StepStatus; size?: number }) {
  return (
    <span className={`sicon s-${status}`} style={{ width: size + 8, height: size + 8 }}>
      <Icon name={STATUS_ICON[status]} size={size} stroke={2.6} className={status === "run" ? "spin" : undefined} />
    </span>
  );
}

export function StatusPill({ status, overall, extra }: { status: StepStatus; overall?: boolean; extra?: string }) {
  const label = overall ? OVERALL_LABEL[status as OverallStatus] : STEP_LABEL[status];
  return (
    <span className={`pill s-${status}`}>
      <Icon name={STATUS_ICON[status]} size={12} stroke={2.8} className={status === "run" ? "spin" : undefined} />
      {label}
      {extra ? <span className="pill-extra">{extra}</span> : null}
    </span>
  );
}

const FLOW_STATUS_VI: Record<FlowStatus, string> = { PUBLISHED: "Đang chạy", DRAFT: "Nháp", RETIRED: "Đã ngừng" };

export function FlowStatusTag({ status, label }: { status: FlowStatus; label?: string }) {
  return (
    <span className={`ftag f-${status}`} title={status}>
      {label ?? FLOW_STATUS_VI[status]}
    </span>
  );
}

/** Dải trạng thái các bước, dùng trong danh sách kết quả */
export function Track({ track }: { track: { stepCode: string; title: string; status: StepStatus }[] }) {
  return (
    <span className="track" aria-label={track.map((t) => `${t.title}: ${STEP_LABEL[t.status]}`).join(", ")}>
      {track.map((t) => (
        <span key={t.stepCode} className={`track-seg s-${t.status}`} title={`${t.title} · ${STEP_LABEL[t.status]}`} />
      ))}
    </span>
  );
}
