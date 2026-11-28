/*
 * Version của một hành trình: chỉ theo thời gian, không đoán từ event.
 *
 *  Mỗi version có khoảng hiệu lực [activeFrom, activeTo):
 *   - activeFrom = giờ publish bản đó,
 *   - activeTo   = giờ publish bản kế tiếp (hệ thống tự điền khi publish bản mới; trống = đang chạy).
 *  Hành trình thuộc version có khoảng hiệu lực chứa giờ bắt đầu của nó (giờ event của bước đầu).
 *  Bắt đầu đúng mốc publish thì tính cho bản mới. Hành trình đang chạy dở lúc publish vẫn ở bản cũ tới khi xong.
 *
 *  Quy tắc publish để khoảng giao thoa ngắn nhất (team tự tuân, xem README › Version của hành trình):
 *   - Sửa (SLA, tên, mô tả, team, service): publish lúc nào cũng được, các bước không đổi nên đọc event không lệch.
 *   - Thêm bước: publish SAU khi các service đã deploy xong.
 *   - Bỏ bước: publish TRƯỚC khi deploy.
 *  Trong lúc đang deploy, hành trình rơi vào khoảng giao thoa có thể có event của bước không thuộc version của nó;
 *  bước đó không được vẽ (event vẫn lưu đủ, tra bảng event hoặc log service khi cần đối chiếu).
 */
import type { Component, FlowVersion, Journey, JourneyEval, StepEvent, VersionMatch } from "../types";
import { evaluate, ms } from "./evaluate";

/** Version có hiệu lực vào thời điểm t. Trước bản đầu tiên thì lấy bản đầu tiên */
export function versionAt(versions: FlowVersion[], t: number): FlowVersion {
  const published = versions.filter((v) => v.status !== "DRAFT" && v.activeFrom).sort((a, b) => ms(a.activeFrom!) - ms(b.activeFrom!));
  const hit = published.find((v) => ms(v.activeFrom!) <= t && (!v.activeTo || t < ms(v.activeTo)));
  return hit ?? published[0] ?? [...versions].sort((a, b) => a.version - b.version)[0];
}

export interface Resolved {
  flow: FlowVersion;
  match: VersionMatch;
  eval: JourneyEval;
}

export function resolveJourney(
  journey: Journey,
  events: StepEvent[],
  versions: FlowVersion[],
  now: number,
  components: Record<string, Component>,
): Resolved {
  const flow = versionAt(versions, ms(journey.startedAt));
  return { flow, match: { version: flow.version }, eval: evaluate(journey, flow, events, now, components) };
}
