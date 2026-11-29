/*
 * Popup dùng chung: nội dung mở thêm hiện đè lên trang, không đẩy layout xung quanh.
 * Đóng bằng nút ×, bấm ra nền mờ hoặc phím Esc. Trên điện thoại hiện như tấm trượt từ dưới lên.
 */
import { useEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Icon } from "./Icon";

export function Modal({
  title,
  badge,
  sub,
  onClose,
  onBack,
  children,
  footer,
}: {
  title: string;
  /** Nhãn nhỏ đặt cùng hàng với tiêu đề */
  badge?: ReactNode;
  sub?: ReactNode;
  onClose: () => void;
  /** Có thì hiện nút quay lại trước tiêu đề (popup đang mở một lớp con, vd lời gọi trong một lần chạy) */
  onBack?: () => void;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    box.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      prev?.focus?.();
    };
  }, [onClose]);

  return createPortal(
    <div className="modal-bg" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={box}>
        <div className="modal-head">
          <div className="modal-titles">
            <div className="modal-title-row">
              {onBack ? (
                <button type="button" className="modal-x modal-back" onClick={onBack} aria-label="Quay lại">
                  <Icon name="back" size={16} />
                </button>
              ) : null}
              <h3>{title}</h3>
              {badge}
            </div>
            {sub ? <div className="modal-sub">{sub}</div> : null}
          </div>
          <button type="button" className="modal-x" onClick={onClose} aria-label="Đóng">
            <Icon name="x" size={16} />
          </button>
        </div>
        <div className="modal-body">{children}</div>
        {footer ? <div className="modal-foot">{footer}</div> : null}
      </div>
    </div>,
    document.body,
  );
}
