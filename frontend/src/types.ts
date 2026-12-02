/*
 * Kiểu dữ liệu của Ariadne, theo data model đã chốt.
 *  - Catalog (Postgres): team, component, flow, flow_step, step_edge
 *  - Event (Kafka ariadne.step.v1) → Runtime (StarRocks): journey_step_event, journey
 * Phần "View" là thứ API trả cho FE sau khi đã tính điểm gãy lúc xem.
 */

/* ---------- Catalog ---------- */

export interface Team {
  teamCode: string;
  /** Tên dễ hiểu: team lo mảng gì */
  name: string;
  /** Một câu: team phụ trách việc gì */
  description?: string;
  contactChannel: string;
  /** Link mở thẳng kênh trực (Slack, Teams...) */
  contactUrl?: string;
  /** Họ tên người phụ trách mặc định */
  picDefault: string;
  oncallRef?: string;
  active: boolean;
}

export type Layer = "APP" | "BE";

export interface Component {
  componentCode: string;
  layer: Layer;
  /** Tên dễ hiểu, nói nó là gì (không phải code) */
  name: string;
  /** Một câu: nó làm gì trong giao dịch */
  description?: string;
  /** null: bên ngoài MoMo (ngân hàng phát hành, đối tác) */
  teamCode: string | null;
  repoUrl?: string;
  /** true khi component đã dùng SDK */
  active: boolean;
  /** Mô tả khi là đối tác hoặc connector ra ngoài */
  external?: string;
}

export type FlowStatus = "DRAFT" | "PUBLISHED" | "RETIRED";

export interface FlowStep {
  stepCode: string;
  seq: number;
  componentCode: string;
  teamOverride?: string;
  title: string;
  slaMs: number;
}

export interface StepEdge {
  fromStep: string;
  toStep: string;
  /**
   * "call": gọi đồng bộ (request/response). Bước sau chạy bên trong bước trước: bước trước gọi sang, chờ response rồi mới xong.
   * Không có: tuần tự, bước sau chạy khi bước trước đã xong (event-driven hoặc service điều phối gọi lần lượt).
   */
  kind?: "call";
}

export interface FlowVersion {
  flowCode: string;
  version: number;
  status: FlowStatus;
  name: string;
  ownerTeam: string;
  publishedAt?: string;
  /** Hiệu lực từ: bằng đúng giờ publish bản này */
  activeFrom?: string;
  /** Hiệu lực đến: bằng giờ publish bản kế tiếp, hệ thống tự điền. Trống = đang chạy */
  activeTo?: string;
  /** Version so sánh để tô bước mới */
  baseVersion?: number;
  note?: string;
  steps: FlowStep[];
  edges: StepEdge[];
}

export interface FlowVersionSummary {
  version: number;
  status: FlowStatus;
  stepCount: number;
  publishedAt?: string;
  activeFrom?: string;
  activeTo?: string;
}

export interface FlowSummary {
  flowCode: string;
  name: string;
  ownerTeam: string;
  description?: string;
  versions: FlowVersionSummary[];
}

export interface CatalogSnapshot {
  teams: Team[];
  components: Component[];
  flows: FlowSummary[];
}

/* ---------- Event / Runtime ---------- */

/**
 * SDK gửi 2 event cho mỗi lần chạy bước, cùng khóa (step_code, tid), dòng sau ghi đè dòng trước:
 *  - RUNNING lúc service nhận việc (chỉ có started_at): Ariadne biết service đã nhận và đang xử lý.
 *  - SUCCESS / FAILED lúc xong, kèm ended_at, error, calls.
 */
export type EventStatus = "SUCCESS" | "FAILED" | "RUNNING";

export interface StepError {
  code: string;
  message: string;
  component?: string;
}

/** Một dòng journey_step_event (một event của SDK) */
export interface StepEvent {
  journeyId: string;
  journeyDt: string;
  flowCode: string;
  stepCode: string;
  tid?: string;
  status: EventStatus;
  startedAt: string;
  /** ended_at có thể NULL trong journey_step_event: không biết giờ kết thúc thì không tính được thời gian */
  endedAt?: string;
  error?: StepError;
  /** Cột extra (JSON) của journey_step_event: service tự gửi, key nào giá trị cũng có thể là object / mảng */
  extra?: Record<string, unknown>;
  /** Chỉ để team service tự tra log bên họ; Ariadne không đọc tracing */
  traceId?: string;
  /** Cột calls (JSON): lời gọi phụ của lần chạy này, service gửi kèm event. Dùng cho tab Gọi bên khác và "x/y" khi có lời gọi lỗi */
  calls?: StepCall[];
}

/** Một dòng bảng journey (event isInit) */
export interface Journey {
  journeyId: string;
  journeyDt: string;
  agentId: string;
  startedAt: string;
  flowCode: string;
  parentJourneyId?: string;
  parentStepCode?: string;
}

/**
 * Một lời gọi phụ trong cột calls (JSON) của journey_step_event: service gửi kèm event của bước, Ariadne không đọc tracing.
 * Thuộc đúng lần chạy (event) chứa nó.
 */
export interface StepCall {
  /** component_code của service được gọi */
  target: string;
  purpose: string;
  ok: boolean;
  ms: number;
  /** Lời gọi lỗi: mã lỗi và nội dung (error desc) do service được gọi trả về. Lời gọi lỗi nào cũng có */
  error?: { code: string; message: string };
  /** Team phụ trách service được gọi: API tra catalog theo target, không có trong event */
  teamCode?: string;
  /**
   * Các lần thử trước lần cuối, theo thứ tự (service gọi lại cùng target cho cùng mục đích).
   * ok / ms / error ở trên là của lần cuối. Không có hoặc rỗng = gọi một lần
   */
  retries?: StepCallTry[];
}

/** Một lần thử của lời gọi có gọi lại */
export interface StepCallTry {
  ok: boolean;
  ms: number;
  error?: { code: string; message: string };
}

/* ---------- View: đã tính lúc xem ---------- */

export type StepStatus = "ok" | "partial" | "fail" | "late" | "run" | "skip";
export type OverallStatus = Exclude<StepStatus, "skip">;

export interface StepState {
  stepCode: string;
  status: StepStatus;
  events: StepEvent[];
  failedCount: number;
  /** Có event SUCCESS mang error (lỗi phụ: bước vẫn xong nhưng có lời gọi phụ lỗi / không phản hồi) */
  softError: boolean;
  /**
   * "Xong một phần": số phần thành công / tổng số phần.
   *  - Bước chạy nhiều lần (mỗi TID một lần): phần = mỗi lần chạy.
   *  - Bước một lần có lỗi phụ: phần = chính bước đó + từng lời gọi phụ.
   */
  parts?: { ok: number; total: number };
  startedAt?: number;
  endedAt?: number;
  /** Bước chưa có event: mốc bắt đầu chờ và hạn SLA */
  waitingSince?: number;
  dueAt?: number;
  /**
   * Service đã nhận việc: có event RUNNING mà chưa có event kết thúc. waitingSince là lúc nhận việc, hạn SLA tính từ đó.
   * Không có cờ này mà đang chờ = bước chưa có event nào, hạn tính từ lúc bước trước xong.
   */
  received?: boolean;
  /**
   * Lỗi lan ngược trong chuỗi gọi đồng bộ: bước này FAILED vì bước nó gọi (cạnh "call") lỗi, thấy trong calls
   * (lời gọi sang component của bước đó có ok = false). Bước gốc lỗi là bước lỗi không có lời gọi lỗi nào sang bước khác.
   * UI tô vàng (cảnh báo), không tính là điểm gãy.
   */
  causedBy?: string;
  /** Đang chờ response của bước nó gọi đồng bộ (cạnh "call") mà bước đó cũng chưa xong: chờ nhau theo chuỗi */
  waitingOn?: string;
  /** Đang chờ sau một điểm rẽ nhánh mà chưa biết đi nhánh nào: bước rẽ nhánh đó. Mọi nhánh cùng chờ, cùng hạn */
  waitAfter?: string;
}

export interface BreakPoint {
  stepCode: string;
  title: string;
  status: StepStatus;
  /** Component thật sự gây lỗi (error.component) nếu có, không thì component của bước */
  componentCode: string;
  teamCode: string | null;
  errorCode?: string;
}

export interface JourneyEval {
  initStep: string;
  /** Event lệch catalog, ví dụ bước có event nhưng không nối được với bước nào trước đó trong version */
  warnings: { stepCode: string; message: string }[];
  steps: Record<string, StepState>;
  usedEdges: string[];
  overall: OverallStatus;
  breakPoint?: BreakPoint;
}

/**
 * Version của hành trình: bản có khoảng hiệu lực [activeFrom, activeTo) chứa giờ bắt đầu hành trình.
 * Chỉ theo thời gian, không đoán từ event, nên mỗi hành trình luôn thuộc đúng một version (xem domain/version.ts).
 */
export interface VersionMatch {
  version: number;
}

export interface JourneySummary {
  journey: Journey;
  flowName: string;
  flowVersion: number;
  match: VersionMatch;
  overall: OverallStatus;
  breakPoint?: BreakPoint;
  /** Các bước đã chọn ở điểm rẽ nhánh */
  branches: string[];
  tids: string[];
  /** Dải trạng thái các bước đã đi, theo thứ tự */
  track: { stepCode: string; title: string; status: StepStatus }[];
  /** Tra theo TID: bước sinh ra TID đó */
  hitStep?: string;
  children: JourneySummary[];
}

export interface JourneyDetail {
  journey: Journey;
  flow: FlowVersion;
  match: VersionMatch;
  events: StepEvent[];
  eval: JourneyEval;
  children: JourneyDetail[];
  parent?: { journeyId: string; flowCode: string; flowName: string; stepTitle: string };
  /** Giờ server dùng để tính quá SLA */
  evaluatedAt: number;
}

export interface AgentAction {
  label: string;
  /** Kênh hoặc người nhận, ví dụ #billpay-oncall */
  to?: string;
  draft: string;
  primary?: boolean;
}

export interface AgentSummary {
  journeyId: string;
  verdict: string;
  side: "customer" | "system" | "partner" | "none";
  moneyState: string;
  summary: string;
  similar?: { count: number; windowMin: number; stepTitle: string; component: string };
  evidence: { stepCode: string; ref: string }[];
  actions: AgentAction[];
}

export type SearchMode = "agent" | "tid" | "journey";

export interface SearchQuery {
  mode: SearchMode;
  value: string;
  from: string; // YYYY-MM-DD
  to: string;
}
