import type { StepStatus } from "../types";

const tf = new Intl.DateTimeFormat("vi-VN", {
  timeZone: "Asia/Ho_Chi_Minh",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: false,
});
const df = new Intl.DateTimeFormat("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", day: "2-digit", month: "2-digit" });

export const toMs = (v: string | number) => (typeof v === "number" ? v : Date.parse(v));
export const fmtTime = (v: string | number) => tf.format(toMs(v));
export const fmtHM = (v: string | number) => fmtTime(v).slice(0, 5);
export const fmtDay = (v: string | number) => df.format(toMs(v));

/** Số gọn cho chip trên sơ đồ: dưới 1 giây là ms, còn lại là giây nguyên, không số thập phân (2s, 110s); từ 10 phút là phút (12m) */
export function fmtChip(msVal: number): string {
  const sec = msVal / 1000;
  if (sec < 1) return `${Math.round(msVal)}ms`;
  if (sec < 600) return `${Math.round(sec)}s`;
  return `${Math.round(sec / 60)}m`;
}

/** 340ms · 1,9s · 1m 8s */
export function fmtDur(msVal: number): string {
  const sec = msVal / 1000;
  if (sec < 1) return `${Math.round(msVal)}ms`;
  if (sec < 60) return `${String(Math.round(sec * 10) / 10).replace(".", ",")}s`;
  const m = Math.floor(sec / 60);
  const r = Math.round(sec % 60);
  if (m >= 60) return `${Math.floor(m / 60)}h ${m % 60}m`;
  return `${m}m${r ? ` ${r}s` : ""}`;
}

export const STEP_LABEL: Record<StepStatus, string> = {
  ok: "Thành công",
  partial: "Xong một phần",
  fail: "Lỗi",
  late: "Đang kẹt",
  run: "Đang chạy",
  skip: "Không đi qua",
};

export const OVERALL_LABEL: Record<Exclude<StepStatus, "skip">, string> = {
  ok: "Thành công",
  partial: "Xong một phần",
  fail: "Lỗi",
  late: "Đang kẹt",
  run: "Đang chạy",
};

export const shortId = (id: string) => (id.length > 12 ? `${id.slice(0, 8)}…${id.slice(-4)}` : id);

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
