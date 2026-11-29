/*
 * Lời gọi sang service khác (cột calls của event), theo thứ tự gọi.
 * Gọi lại (retry): service gửi một phần tử cho lời gọi, các lần thử trước nằm trong `retries`;
 * ok / ms / error của phần tử là của lần cuối. UI không tự đoán retry từ các phần tử khác nhau.
 */
import type { StepCall, StepCallTry } from "../types";

export interface CallGroup {
  /** Lời gọi: kết quả, thời gian, lỗi là của lần cuối */
  last: StepCall;
  /** Mọi lần thử theo thứ tự, gồm cả lần cuối. Hơn 1 phần tử là có gọi lại */
  tries: StepCallTry[];
}

export function groupCalls(calls: StepCall[] | undefined): CallGroup[] {
  return (calls ?? []).map((c) => ({ last: c, tries: [...(c.retries ?? []), c] }));
}
