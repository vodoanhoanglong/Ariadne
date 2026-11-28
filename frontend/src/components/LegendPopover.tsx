/*
 * Chú thích dạng popup, dùng chung cho sơ đồ (Đường đi, Sơ đồ các bước) và khối Thời gian từng bước.
 *  - Nút "Chú thích" nhỏ ở góc khối, không chiếm chỗ.
 *  - Máy có chuột: rê vào thì mở, rời ra thì đóng. Bấm vào nút thì ghim lại.
 *  - Điện thoại: chạm để mở. Chạm ra ngoài, chạm lại nút hoặc Esc để đóng.
 *  - Mỗi dòng: ký hiệu, tên, một câu giải thích.
 */
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Icon } from "./Icon";

export type LegendRow = { mark: ReactNode; label: string; desc: string };
export type LegendGroup = { title: string; rows: LegendRow[] };

export function LegendPopover({ groups, tip, label = "Chú thích" }: { groups: LegendGroup[]; tip?: string; label?: string }) {
  const [open, setOpen] = useState(false);
  const [pinned, setPinned] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const timer = useRef<number>();
  const id = useId();
  const canHover = typeof window !== "undefined" && !!window.matchMedia?.("(hover: hover) and (pointer: fine)").matches;

  const close = () => {
    setOpen(false);
    setPinned(false);
  };
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) close();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        close();
        btn.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const hoverIn = () => {
    if (!canHover) return;
    window.clearTimeout(timer.current);
    setOpen(true);
  };
  const hoverOut = () => {
    if (!canHover || pinned) return;
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setOpen(false), 160);
  };

  return (
    <div className="lgd" ref={wrap} onMouseEnter={hoverIn} onMouseLeave={hoverOut}>
      <button
        ref={btn}
        type="button"
        className="lgd-btn"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => {
          // Bấm thì ghim popup lại; bấm lần nữa thì đóng
          if (open && pinned) close();
          else {
            setOpen(true);
            setPinned(true);
          }
        }}
      >
        <Icon name="info" size={14} />
        {label}
      </button>
      {open ? (
        <div className="lgd-pop" id={id} role="dialog" aria-label={label}>
          {groups.map((g) => (
            <div key={g.title} className="lgd-group">
              <div className="lgd-title">{g.title}</div>
              <ul>
                {g.rows.map((r) => (
                  <li key={r.label}>
                    <span className="lgd-mark">{r.mark}</span>
                    <span className="lgd-text">
                      <b>{r.label}</b>
                      <span>{r.desc}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          {tip ? <p className="lgd-tip">{tip}</p> : null}
        </div>
      ) : null}
    </div>
  );
}
