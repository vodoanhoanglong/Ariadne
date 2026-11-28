/*
 * Kết luận của agent, viết cho người không rành kỹ thuật:
 * một câu kết luận, tiền đang ở đâu, có bao nhiêu ca giống vậy, giải thích ngắn, và các tin nhắn soạn sẵn.
 * Agent chỉ soạn, người bấm gửi.
 */
import { useState } from "react";
import { api } from "../api/client";
import type { AgentSummary, JourneyDetail } from "../types";
import { copyText } from "../lib/format";
import { useAsync, useCatalog, useToast } from "../lib/hooks";
import { Icon } from "./Icon";

const SIDE: Record<AgentSummary["side"], { label: string; tone: string }> = {
  customer: { label: "Lỗi phía khách", tone: "run" },
  partner: { label: "Lỗi phía đối tác", tone: "warn" },
  system: { label: "Sự cố hệ thống", tone: "risk" },
  none: { label: "Không có lỗi", tone: "ok" },
};

export function AgentCard({ jd }: { jd: JourneyDetail }) {
  const id = jd.journey.journeyId;
  const { data, loading, error } = useAsync(() => api.getAgentSummary(id), [id]);
  const { comp } = useCatalog();
  const [open, setOpen] = useState<number | null>(null);
  const [more, setMore] = useState(false);
  const toast = useToast();

  return (
    <section className="card acard" aria-busy={loading}>
      <div className="acard-head">
        <h2>
          <Icon name="spark" size={15} /> Kết luận
        </h2>
        {data ? <span className={`side-chip t-${SIDE[data.side].tone}`}>{SIDE[data.side].label}</span> : null}
      </div>

      {loading && !data ? (
        <div className="agent-loading">
          <div className="skeleton-line w80" />
          <div className="skeleton-line w60" />
          <div className="skeleton-line" />
        </div>
      ) : null}
      {error ? <p className="muted small">{error}</p> : null}

      {data ? (
        <>
          <p className="acard-verdict">{data.verdict}</p>
          <dl className="sd-rows acard-facts">
            <div>
              <dt>Tiền</dt>
              <dd>{data.moneyState}</dd>
            </div>
            {data.similar ? (
              <div>
                <dt>Ca tương tự</dt>
                <dd>
                  <span>
                    <b className="num">{data.similar.count}</b> ca khác gãy ở {data.similar.stepTitle} trong {data.similar.windowMin} phút qua
                  </span>
                  <span className="sd-sub">Cùng {comp(data.similar.component)?.name ?? data.similar.component}</span>
                </dd>
              </div>
            ) : null}
          </dl>
          <div className="acard-sumwrap">
            <p className={`acard-sum${more ? "" : " is-clamped"}`}>{data.summary}</p>
            {data.summary.length > 160 ? (
              <button type="button" className="link-btn" onClick={() => setMore(!more)}>
                {more ? "Thu gọn" : "Xem thêm"}
              </button>
            ) : null}
          </div>
          {data.actions.length ? (
            <div className="acard-actions">
              <div className="acard-btns">
                {data.actions.map((a, i) => (
                  <button
                    key={i}
                    type="button"
                    className={`btn small ${a.primary ? "primary" : ""}${open === i ? " is-open" : ""}`}
                    onClick={() => setOpen(open === i ? null : i)}
                    aria-expanded={open === i}
                  >
                    <Icon name="send" size={13} />
                    {a.label}
                  </button>
                ))}
              </div>
              {open !== null ? (
                <div className="draft">
                  {data.actions[open].to ? <span className="sd-sub">Gửi tới {data.actions[open].to}</span> : null}
                  <p>{data.actions[open].draft}</p>
                  <div className="draft-foot">
                    <span className="muted small">Bản nháp, bạn tự gửi.</span>
                    <button
                      type="button"
                      className="btn small"
                      onClick={async () => toast((await copyText(data.actions[open].draft)) ? "Đã copy bản nháp" : "Trình duyệt chặn copy, hãy bôi đen để copy")}
                    >
                      <Icon name="copy" size={13} /> Copy
                    </button>
                  </div>
                </div>
              ) : null}
            </div>
          ) : null}
        </>
      ) : null}
    </section>
  );
}
