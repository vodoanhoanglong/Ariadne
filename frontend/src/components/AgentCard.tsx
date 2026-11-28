/*
 * Kết luận của agent, viết cho người không rành kỹ thuật:
 * một câu kết luận, tiền đang ở đâu, có bao nhiêu ca giống vậy, giải thích ngắn, và các tin nhắn soạn sẵn.
 * Agent chỉ soạn, người bấm gửi.
 * "Xem thêm" và các tin nhắn soạn sẵn mở trong popup, để khối Kết luận giữ nguyên chiều cao.
 * Các tin soạn sẵn gom vào một nút "Soạn tin": popup liệt kê theo thứ tự ưu tiên (tin chính trước), cùng một kiểu;
 * bấm một tin thì xem bản nháp ngay trong popup đó (chỉ có tiêu đề, muốn chọn tin khác thì đóng rồi mở lại).
 * Chỉ có một tin thì mở thẳng bản nháp.
 */
import { useCallback, useLayoutEffect, useRef, useState } from "react";
import { api } from "../api/client";
import type { AgentSummary, JourneyDetail } from "../types";
import { copyText } from "../lib/format";
import { useAsync, useCatalog, useToast } from "../lib/hooks";
import { Icon } from "./Icon";
import { Modal } from "./Modal";

const SIDE: Record<AgentSummary["side"], { label: string; tone: string }> = {
  customer: { label: "Lỗi phía khách", tone: "run" },
  partner: { label: "Lỗi phía đối tác", tone: "warn" },
  system: { label: "Sự cố hệ thống", tone: "risk" },
  none: { label: "Không cần xử lý", tone: "ok" },
};

export function AgentCard({ jd }: { jd: JourneyDetail }) {
  const id = jd.journey.journeyId;
  const { data, loading, error } = useAsync(() => api.getAgentSummary(id), [id]);
  const { comp } = useCatalog();
  // null: đóng; "list": danh sách tin; số: đang xem bản nháp của tin đó
  const [sheet, setSheet] = useState<null | "list" | number>(null);
  const [more, setMore] = useState(false);
  const toast = useToast();
  const closeSheet = useCallback(() => setSheet(null), []);
  // "Xem thêm" chỉ hiện khi đoạn giải thích thật sự bị cắt thành "…"
  const sumRef = useRef<HTMLParagraphElement>(null);
  const [clamped, setClamped] = useState(false);
  useLayoutEffect(() => {
    const el = sumRef.current;
    if (!el) return;
    const check = () => setClamped(el.scrollHeight > el.clientHeight + 1);
    check();
    const ro = new ResizeObserver(check);
    ro.observe(el);
    return () => ro.disconnect();
  }, [data?.summary]);
  const closeMore = useCallback(() => setMore(false), []);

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
          <p className="acard-sum is-clamped" ref={sumRef}>
            {data.summary}
          </p>
          {more ? (
            <Modal title="Kết luận" badge={<span className={`side-chip t-${SIDE[data.side].tone}`}>{SIDE[data.side].label}</span>} onClose={closeMore}>
              <p className="modal-lead">{data.verdict}</p>
              <p className="modal-text">{data.summary}</p>
            </Modal>
          ) : null}
          {data.actions.length || clamped ? (
            <div className="acard-actions">
              <div className="acard-btns">
                {data.actions.length ? (
                  <button
                    type="button"
                    className="btn small primary"
                    onClick={() => setSheet(data.actions.length === 1 ? 0 : "list")}
                    aria-haspopup="dialog"
                  >
                    <Icon name="send" size={13} />
                    Soạn tin
                    {data.actions.length > 1 ? <span className="btn-count">{data.actions.length}</span> : null}
                  </button>
                ) : null}
                {clamped ? (
                  <button type="button" className="link-btn acard-more" onClick={() => setMore(true)} aria-haspopup="dialog">
                    Xem thêm
                  </button>
                ) : null}
              </div>
              {sheet === "list" ? (
                <Modal title="Soạn tin" sub="Theo thứ tự ưu tiên. Chọn một tin để xem bản nháp." onClose={closeSheet}>
                  <div className="act-list">
                    {byPriority(data.actions).map(({ a, i }) => (
                      <button key={i} type="button" className="act-item" onClick={() => setSheet(i)}>
                        <Icon name="send" size={15} />
                        <span className="act-text">
                          <b>{a.label}</b>
                          <span>{a.to ? `Gửi tới ${a.to}` : "Gửi cho khách qua CSKH"}</span>
                        </span>
                        <Icon name="next" size={15} className="act-chev" />
                      </button>
                    ))}
                  </div>
                </Modal>
              ) : null}
              {typeof sheet === "number" ? (
                <Modal
                  title={data.actions[sheet].label}
                  onClose={closeSheet}
                  footer={
                    <>
                      <span className="muted small">Bản nháp, bạn tự gửi.</span>
                      <button
                        type="button"
                        className="btn small primary"
                        onClick={async () =>
                          toast((await copyText(data.actions[sheet].draft)) ? "Đã copy bản nháp" : "Trình duyệt chặn copy, hãy bôi đen để copy")
                        }
                      >
                        <Icon name="copy" size={13} /> Copy
                      </button>
                    </>
                  }
                >
                  <p className="modal-draft">{data.actions[sheet].draft}</p>
                </Modal>
              ) : null}
            </div>
          ) : null}
        </>
      ) : null}
    </section>
  );
}

/** Tin chính (primary) lên trước, còn lại giữ thứ tự agent đưa ra */
function byPriority(actions: AgentSummary["actions"]) {
  return actions.map((a, i) => ({ a, i })).sort((x, y) => Number(!!y.a.primary) - Number(!!x.a.primary) || x.i - y.i);
}
