/*
 * Thời gian từng bước, đo theo ngưỡng SLA của chính bước đó (không dùng chung một trục giờ):
 *  thanh dài từ 0 tới 2× SLA, vạch giữa là hạn SLA. Thanh vượt vạch = chậm hơn SLA; chạm mép phải = chậm gấp đôi trở lên.
 *  Màu chỉ có hai: xanh là trong SLA, đỏ là quá SLA (kể cả bước đang chạy, bước lỗi).
 *  Bước chưa có event: tính từ lúc bước trước xong tới giờ xem. Bước đã nhận việc (RUNNING): tính từ lúc nhận việc, cột "Thực tế" có chấm nhấp nháy = số còn đang đếm.
 */
import type { JourneyDetail } from "../types";
import { fmtDur } from "../lib/format";
import { LegendPopover, type LegendGroup } from "./LegendPopover";
import { Icon } from "./Icon";

// Màu theo SLA chỉ có hai: trong SLA và quá SLA. Bước đang chạy hay bước lỗi cũng tô theo đúng quy tắc này.
type Tone = "ok" | "over";

export function Waterfall({ jd, selected, onSelect }: { jd: JourneyDetail; selected?: string; onSelect: (step: string) => void }) {
  const now = jd.evaluatedAt;
  const rows = [...jd.flow.steps]
    .sort((a, b) => a.seq - b.seq)
    .filter((s) => jd.eval.steps[s.stepCode].status !== "skip")
    .map((s) => {
      const x = jd.eval.steps[s.stepCode];
      // Đang chờ: chưa có event, hoặc đã nhận việc (event RUNNING) mà chưa có event kết thúc
      const waiting = x.status === "late" || x.status === "run";
      // Đã có event nhưng không có giờ kết thúc (ended_at rỗng): không tính được thời gian, không vẽ thanh
      const unknown = !waiting && x.endedAt === undefined;
      const ms = waiting ? now - (x.waitingSince ?? now) : unknown ? 0 : x.endedAt! - x.startedAt!;
      const tone: Tone = ms > s.slaMs ? "over" : "ok";
      return { s, ms, tone, waiting, unknown, ratio: ms / s.slaMs };
    });

  return (
    <div className="gauge">
      <div className="gauge-row gauge-head" aria-hidden="true">
        <span>Bước</span>
        <span className="gauge-scale">
          <span>0</span>
          <span className="gauge-mid">Hạn SLA</span>
          <span>2× SLA</span>
        </span>
        <span className="r">Thực tế</span>
        <span className="r">SLA</span>
      </div>
      {rows.map(({ s, ms, tone, ratio, waiting, unknown }) => (
        <button
          type="button"
          key={s.stepCode}
          className={`gauge-row t-${tone}${selected === s.stepCode ? " is-sel" : ""}`}
          onClick={() => onSelect(s.stepCode)}
        >
          <span className="gauge-label">{s.title}</span>
          <span className="gauge-track" role="img" aria-label={unknown ? "Không có giờ kết thúc" : `${fmtDur(ms)} trên hạn ${fmtDur(s.slaMs)}`}>
            {unknown ? null : <span className="gauge-bar" style={{ width: `${Math.max(Math.min(ratio / 2, 1) * 100, 1.5)}%` }} />}
            <span className="gauge-sla" />
            {ratio > 2 ? <span className="gauge-cap" title="Chậm gấp đôi SLA trở lên" /> : null}
          </span>
          <span className="gauge-val r num">
            {waiting ? <Icon name="loader" size={13} className="spin live-spin" /> : null}
            {unknown ? <span className="muted">—</span> : fmtDur(ms)}
          </span>
          <span className="gauge-sla-v r num">{fmtDur(s.slaMs)}</span>
        </button>
      ))}
    </div>
  );
}

/** Chú thích khối Thời gian từng bước, đặt ở góc khối như chú thích sơ đồ */
export function WaterfallLegend() {
  const groups: LegendGroup[] = [
    {
      title: "Màu thanh",
      rows: [
        { mark: <i className="sw t-ok" />, label: "Trong SLA", desc: "Chưa vượt hạn của bước" },
        { mark: <i className="sw t-over" />, label: "Quá SLA", desc: "Đã vượt hạn của bước" },
      ],
    },
    {
      title: "Cách đọc",
      rows: [
        { mark: <i className="sw-line" />, label: "Hạn SLA", desc: "Vạch giữa thanh; mép phải là gấp đôi SLA" },
        { mark: <Icon name="loader" size={14} className="spin live-spin" />, label: "Chưa xong", desc: "Chưa có event kết thúc, số còn đang đếm" },
      ],
    },
  ];
  return <LegendPopover groups={groups} tip="Bấm vào một dòng để xem chi tiết bước đó." />;
}
