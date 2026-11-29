/*
 * Giải thích ngắn khi rê chuột hoặc bấm vào một icon / nhãn. Dùng thay cho việc chèn câu giải thích vào giao diện.
 * Bong bóng vẽ ra body (fixed) để không bị khung cha hay popup cắt mất; sát mép trên thì lật xuống dưới.
 * Bấm ra ngoài, Esc hoặc cuộn trang thì đóng.
 */
import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";

export function Hint({ tip, label, className, children }: { tip: ReactNode; label: string; className?: string; children: ReactNode }) {
  const [hover, setHover] = useState(false);
  const [pinned, setPinned] = useState(false);
  const [pos, setPos] = useState<{ x: number; y: number; below: boolean } | null>(null);
  const ref = useRef<HTMLSpanElement>(null);
  const open = hover || pinned;
  useEffect(() => {
    if (!open) return;
    const r = ref.current!.getBoundingClientRect();
    const below = r.top < 110;
    // Giữ bong bóng (rộng 240px) trong màn hình
    const x = Math.min(Math.max(r.left + r.width / 2, 136), window.innerWidth - 136);
    setPos({ x, y: below ? r.bottom + 10 : r.top - 10, below });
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
  // Không để cú bấm lan ra dòng bảng / summary bao quanh
  const toggle = (e: MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setPinned((p) => !p);
  };
  return (
    <span
      ref={ref}
      className={`hint${className ? ` ${className}` : ""}`}
      role="button"
      tabIndex={0}
      aria-label={label}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onClick={toggle}
      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), e.stopPropagation(), setPinned((p) => !p))}
    >
      {children}
      {open && pos
        ? createPortal(
            <span className={`kid-tip hint-tip${pos.below ? " is-below" : ""}`} role="tooltip" style={{ left: pos.x, top: pos.y }}>
              {tip}
            </span>,
            document.body,
          )
        : null}
    </span>
  );
}
