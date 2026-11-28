/*
 * Thời gian từng bước, đo theo ngưỡng SLA của chính bước đó (không dùng chung một trục giờ):
 *  thanh dài từ 0 tới 2× SLA, vạch giữa là hạn SLA. Thanh vượt vạch = chậm hơn SLA; chạm mép phải = chậm gấp đôi trở lên.
 *  Bước chưa có event: thanh sọc, tính từ lúc bước trước xong tới giờ xem; quá SLA thì sọc đỏ. Cột "Thực tế" có chấm nhấp nháy = đang chạy.
 */
import type { JourneyDetail } from "../types";
import { fmtDur } from "../lib/format";

type Tone = "ok" | "over" | "fail" | "wait" | "late";

export function Waterfall({ jd, selected, onSelect }: { jd: JourneyDetail; selected?: string; onSelect: (step: string) => void }) {
  const now = jd.evaluatedAt;
  const rows = [...jd.flow.steps]
    .sort((a, b) => a.seq - b.seq)
    .filter((s) => jd.eval.steps[s.stepCode].status !== "skip")
    .map((s) => {
      const x = jd.eval.steps[s.stepCode];
      const waiting = x.startedAt === undefined;
      const ms = waiting ? now - (x.waitingSince ?? now) : x.endedAt! - x.startedAt!;
      // Cùng quy tắc với thanh SLA trong khung Kết quả: đang chạy mà quá SLA là đỏ
      const tone: Tone = waiting
        ? ms > s.slaMs
          ? "late"
          : "wait"
        : x.status === "fail"
          ? "fail"
          : ms > s.slaMs
            ? "over"
            : "ok";
      return { s, ms, tone, waiting, ratio: ms / s.slaMs };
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
      {rows.map(({ s, ms, tone, ratio }) => (
        <button
          type="button"
          key={s.stepCode}
          className={`gauge-row t-${tone}${selected === s.stepCode ? " is-sel" : ""}`}
          onClick={() => onSelect(s.stepCode)}
        >
          <span className="gauge-label">{s.title}</span>
          <span className="gauge-track" role="img" aria-label={`${fmtDur(ms)} trên hạn ${fmtDur(s.slaMs)}`}>
            <span className="gauge-bar" style={{ width: `${Math.max(Math.min(ratio / 2, 1) * 100, 1.5)}%` }} />
            <span className="gauge-sla" />
            {ratio > 2 ? <span className="gauge-cap" title="Chậm gấp đôi SLA trở lên" /> : null}
          </span>
          <span className="gauge-val r num">
            {tone === "wait" || tone === "late" ? <span className="live-dot" title="Đang chạy, chưa có event" /> : null}
            {fmtDur(ms)}
          </span>
          <span className="gauge-sla-v r num">{fmtDur(s.slaMs)}</span>
        </button>
      ))}
      <div className="gauge-legend">
        <span>
          <i className="sw t-ok" />
          Trong SLA
        </span>
        <span>
          <i className="sw t-over" />
          Chậm hơn SLA
        </span>
        <span>
          <i className="sw t-wait" />
          Đang chạy
        </span>
        <span>
          <i className="sw t-late" />
          Đang chạy, đã quá SLA
        </span>
        {rows.some((r) => r.tone === "fail") ? (
          <span>
            <i className="sw t-fail" />
            Bước lỗi
          </span>
        ) : null}
        <span>
          <i className="sw-line" />
          Hạn SLA
        </span>
      </div>
    </div>
  );
}
