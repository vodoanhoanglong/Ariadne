/*
 * Một kiểu duy nhất cho mọi chỗ hiện mã lỗi / nhãn lỗi (dải trạng thái chung, khối Kết quả, bảng các lần chạy, popup):
 * viên tròn nền nhạt, chữ cùng màu. Vàng = cảnh báo (lỗi không làm dừng hành trình), đỏ = lỗi làm dừng hành trình (bước lỗi, kẹt).
 * Cùng một bước thì mã lỗi cùng một màu ở mọi chỗ.
 */
import type { StepStatus } from "../types";
import { Icon } from "./Icon";

export type ErrTone = "warn" | "risk";

/** Màu theo trạng thái của bước: đỏ chỉ khi lỗi làm hành trình dừng (bước Lỗi / Đang kẹt); còn lại (xong một phần, lời gọi phụ lỗi ở bước vẫn xong) là vàng */
export const errTone = (status: StepStatus): ErrTone => (status === "fail" || status === "late" ? "risk" : "warn");

export function ErrCode({ code, tone, onClick, mono = true }: { code: string; tone: ErrTone; onClick?: () => void; mono?: boolean }) {
  const cls = `err-pill t-${tone}${mono ? " mono" : ""}`;
  if (!onClick) return <span className={cls}>{code}</span>;
  return (
    <button type="button" className={`${cls} is-btn`} onClick={onClick} title="Xem chi tiết">
      {code}
      <Icon name="info" size={12} />
    </button>
  );
}

/** Kết quả của một lời gọi phụ: Success / Failed, cùng kiểu viên tròn */
export function CallResult({ ok, running }: { ok: boolean; running?: boolean }) {
  if (running) return <span className="err-pill t-run">Running</span>;
  return <span className={`err-pill ${ok ? "t-ok" : "t-risk"}`}>{ok ? "Success" : "Failed"}</span>;
}
