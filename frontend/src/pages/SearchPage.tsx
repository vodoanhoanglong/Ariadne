/*
 * Tra cứu: một ô tìm, chọn tìm theo mã gì (viết rõ bằng chữ), một khoảng ngày.
 * Mới vào chưa nhập gì thì hiện các hành trình gần nhất. Mỗi dòng chỉ giữ: luồng nào, tình trạng (gãy ở đâu), lúc nào.
 * Hành trình con không liệt kê ở đây, chỉ báo là có; mở hành trình để xem.
 */
import { useEffect, useRef, useState, type FormEvent, type MouseEvent } from "react";
import { api } from "../api/client";
import type { JourneySummary, SearchMode, SearchQuery } from "../types";
import { fmtDay, fmtHM, OVERALL_LABEL } from "../lib/format";
import { journeyHref } from "../lib/hooks";
import { Icon } from "../components/Icon";

const MODES: { m: SearchMode; label: string; ph: string }[] = [
  { m: "agent", label: "Mã khách hàng", ph: "Nhập mã khách hàng, ví dụ 10293847" },
  { m: "tid", label: "Mã giao dịch", ph: "Nhập mã giao dịch, ví dụ 91530277416" },
  { m: "journey", label: "Mã hành trình", ph: "Nhập ít nhất 6 ký tự đầu của mã hành trình" },
];

/** Ví dụ để thử nhanh khi demo, ghi bằng lời */
const EXAMPLES: { m: SearchMode; v: string; text: string }[] = [
  { m: "agent", v: "10638291", text: "Giao dịch thành công" },
  { m: "agent", v: "10293847", text: "Khách có 3 giao dịch, 1 đang kẹt" },
  { m: "tid", v: "91530288103", text: "Hóa đơn nước bị từ chối" },
  { m: "agent", v: "10384756", text: "Thanh toán QR, ngân hàng bảo trì" },
  { m: "agent", v: "10471236", text: "Giao dịch đang chạy" },
  { m: "agent", v: "10562938", text: "Chờ nhà cung cấp rồi thành công" },
  { m: "agent", v: "10829475", text: "Kẹt sau điểm rẽ nhánh" },
  { m: "agent", v: "10967431", text: "Đã nhận việc, còn trong SLA" },
  { m: "agent", v: "10950172", text: "Đã nhận việc nhưng kẹt trong service" },
  { m: "agent", v: "10983305", text: "Chuỗi gọi đồng bộ đang chờ nhau" },
  { m: "agent", v: "10991184", text: "Chuỗi gọi lỗi ở bước cuối" },
];

export const DEFAULT_QUERY: SearchQuery = { mode: "agent", value: "", from: "2026-11-24", to: "2026-11-25" };

export function SearchPage({ query, setQuery }: { query: SearchQuery; setQuery: (q: SearchQuery) => void }) {
  const [draft, setDraft] = useState(query);
  const [res, setRes] = useState<{ items?: JourneySummary[]; error?: string; loading: boolean }>({ loading: true });
  const searching = !!query.value.trim();

  useEffect(() => {
    let alive = true;
    setRes((r) => ({ ...r, loading: true, error: undefined }));
    (searching ? api.searchJourneys(query) : api.getRecentJourneys(8)).then(
      (items) => alive && setRes({ items, loading: false }),
      (e: Error) => alive && setRes({ error: e.message, loading: false }),
    );
    return () => {
      alive = false;
    };
  }, [query, searching]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setQuery({ ...draft, value: draft.value.trim() });
  };
  const run = (m: SearchMode, v: string) => {
    const q = { ...draft, mode: m, value: v };
    setDraft(q);
    setQuery(q);
  };
  const clear = () => run(draft.mode, "");
  const mode = MODES.find((x) => x.m === draft.mode)!;
  const shown = MODES.find((x) => x.m === query.mode)!;

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>Tra cứu hành trình</h1>
          <p className="lead">Nhập một mã để xem giao dịch đi tới đâu và gãy ở bước nào.</p>
        </div>
      </header>

      <form className="sbox card" onSubmit={submit}>
        <div className="smodes" role="radiogroup" aria-label="Tìm theo">
          <span className="smodes-k">Tìm theo</span>
          {MODES.map((x) => (
            <button key={x.m} type="button" role="radio" aria-checked={draft.mode === x.m} onClick={() => setDraft({ ...draft, mode: x.m })}>
              {x.label}
            </button>
          ))}
        </div>
        <div className="sbox-row">
          <label className="sinput">
            <Icon name="search" size={18} />
            <input
              value={draft.value}
              onChange={(e) => setDraft({ ...draft, value: e.target.value })}
              placeholder={mode.ph}
              aria-label={mode.label}
              autoComplete="off"
              spellCheck={false}
              inputMode={draft.mode === "journey" ? "text" : "numeric"}
            />
            {draft.value ? (
              <button type="button" className="sinput-x" onClick={clear} aria-label="Xóa">
                <Icon name="x" size={14} />
              </button>
            ) : null}
          </label>
          <div className="sdates">
            <label>
              <span>Từ ngày</span>
              <input type="date" required value={draft.from} max={draft.to} onChange={(e) => setDraft({ ...draft, from: e.target.value })} />
            </label>
            <label>
              <span>Đến ngày</span>
              <input type="date" required value={draft.to} min={draft.from} onChange={(e) => setDraft({ ...draft, to: e.target.value })} />
            </label>
          </div>
          <button type="submit" className="btn primary sbtn">
            Tìm
          </button>
        </div>
        <div className="sexamples">
          <span>Thử nhanh:</span>
          {EXAMPLES.map((x) => (
            <button key={x.v} type="button" onClick={() => run(x.m, x.v)}>
              {x.text}
            </button>
          ))}
        </div>
      </form>

      <section className="card slist">
        <div className="slist-head">
          <div className="slist-title">
            <h2>{searching ? "Kết quả" : "Gần đây"}</h2>
            {res.items ? <span className="scount">{res.items.length} hành trình</span> : null}
            {searching ? (
              <span className="squery">
                <span>{shown.label}</span>
                <code>{query.value}</code>
              </span>
            ) : null}
          </div>
          {searching ? (
            <button type="button" className="btn small ghost" onClick={clear}>
              Xem gần đây
            </button>
          ) : null}
        </div>

        <div className="srow srow-head" aria-hidden="true">
          <span>Luồng</span>
          <span>Tình trạng</span>
          <span>Bắt đầu</span>
          <span />
        </div>

        {res.error ? <div className="empty risk">{res.error}</div> : null}
        {res.loading && !res.items ? <RowsSkeleton /> : null}
        {res.items && res.items.length === 0 && !res.loading ? (
          <div className="empty">
            <Icon name="search" size={22} />
            <b>Không tìm thấy hành trình nào</b>
            <span>Kiểm tra lại mã, hoặc nới khoảng ngày.</span>
          </div>
        ) : null}
        <div className={res.loading ? "is-loading" : undefined}>
          {res.items?.map((r) => (
            <Row key={r.journey.journeyId} r={r} />
          ))}
        </div>
      </section>
    </div>
  );
}

function Row({ r }: { r: JourneySummary }) {
  const j = r.journey;
  const kids = r.children.length;
  return (
    <a className={`srow s-${r.overall}`} href={journeyHref(j.journeyId, r.hitStep)}>
      <span className="srow-main">
        <b>{r.flowName}</b>
        <code className="code-tag">{j.flowCode}</code>
        {kids ? <KidBadge n={kids} /> : null}
      </span>
      <span className="sstat">
        <i />
        {OVERALL_LABEL[r.overall as keyof typeof OVERALL_LABEL]}
      </span>
      <span className="srow-time">
        <b className="num">{fmtHM(j.startedAt)}</b>
        <span>{fmtDay(j.startedAt)}</span>
      </span>
      <span className="srow-chev">
        <Icon name="next" size={16} />
      </span>
    </a>
  );
}

function RowsSkeleton() {
  return (
    <div>
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="srow sk">
          <div className="skeleton-line w60" />
        </div>
      ))}
    </div>
  );
}

/**
 * Ô "có N hành trình con" trên dòng kết quả, kèm chú thích: rê chuột vào thì hiện, bấm (hoặc chạm trên điện thoại) thì ghim.
 * Nằm trong link của cả dòng nên bấm vào ô này không mở hành trình. Bấm ra ngoài hoặc Esc để đóng.
 */
function KidBadge({ n }: { n: number }) {
  const [hover, setHover] = useState(false);
  const [pinned, setPinned] = useState(false);
  // Vị trí theo màn hình (fixed) để không bị khối danh sách (overflow: hidden) cắt mất. Sát mép trên thì lật xuống dưới ô
  const [pos, setPos] = useState<{ x: number; y: number; below: boolean } | null>(null);
  const ref = useRef<HTMLSpanElement>(null);
  const open = hover || pinned;
  useEffect(() => {
    if (!open) return;
    const r = ref.current!.getBoundingClientRect();
    const below = r.top < 110;
    setPos({ x: r.left + r.width / 2, y: below ? r.bottom + 10 : r.top - 10, below });
    const close = () => {
      setPinned(false);
      setHover(false);
    };
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) close();
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    window.addEventListener("scroll", close, true);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", close, true);
    };
  }, [open]);
  const toggle = (e: MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setPinned((p) => !p);
  };
  return (
    <span
      ref={ref}
      className="kid-badge"
      aria-label={`${n} hành trình con`}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onClick={toggle}
    >
      <Icon name="layers" size={13} />
      <b>{n}</b>
      {open && pos ? (
        <span className={`kid-tip${pos.below ? " is-below" : ""}`} role="tooltip" style={{ left: pos.x, top: pos.y }}>
          <b>{n} hành trình con</b>
          <span>Hành trình này gọi thêm hành trình khác. Mở hành trình để xem ở bảng Hành trình con.</span>
        </span>
      ) : null}
    </span>
  );
}
