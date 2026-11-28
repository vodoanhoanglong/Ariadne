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
}

export interface FlowVersion {
  flowCode: string;
  version: number;
  status: FlowStatus;
  name: string;
  ownerTeam: string;
  publishedAt?: string;
  /** Giờ bắt đầu sớm nhất của các hành trình chỉ khớp version này. Hệ thống tự điền từ event */
  activeFrom?: string;
  /** Giờ bắt đầu muộn nhất của các hành trình chỉ khớp version này, khi đã có version mới thay hẳn */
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

/**
 * Đang chuyển từ version cũ sang version mới (đã publish, hoặc bản nháp mà service đã deploy).
 * pct: trong windowMin phút qua, bao nhiêu % hành trình đã đi qua chỗ hai version khác nhau thì đi theo version mới.
 */
export interface FlowSwitch {
  fromVersion: number;
  toVersion: number;
  pct: number;
  journeys: number;
  windowMin: number;
}

export interface FlowSummary {
  flowCode: string;
  name: string;
  ownerTeam: string;
  description?: string;
  versions: FlowVersionSummary[];
  switching?: FlowSwitch;
}

export interface CatalogSnapshot {
  teams: Team[];
  components: Component[];
  flows: FlowSummary[];
}

/* ---------- Event / Runtime ---------- */

export type EventStatus = "SUCCESS" | "FAILED";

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
  endedAt: string;
  nextStep?: string[];
  error?: StepError;
  extra?: Record<string, string | number | boolean>;
  traceId?: string;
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

export interface TraceCall {
  target: string;
  purpose: string;
  ok: boolean;
  ms: number;
  error?: string;
}

/* ---------- View: đã tính lúc xem ---------- */

export type StepStatus = "ok" | "partial" | "fail" | "late" | "run" | "skip";
export type OverallStatus = Exclude<StepStatus, "skip">;

export interface StepState {
  stepCode: string;
  status: StepStatus;
  events: StepEvent[];
  failedCount: number;
  /** Có event SUCCESS mang error (lỗi phụ) */
  softError: boolean;
  startedAt?: number;
  endedAt?: number;
  /** Bước chưa có event: mốc bắt đầu chờ và hạn SLA */
  waitingSince?: number;
  dueAt?: number;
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
  /** Event lệch catalog, ví dụ nextStep trỏ tới cạnh không có trong version */
  warnings: { stepCode: string; message: string }[];
  steps: Record<string, StepState>;
  usedEdges: string[];
  overall: OverallStatus;
  breakPoint?: BreakPoint;
}

/**
 * Version của hành trình, API suy ra lúc xem (event không mang version):
 *  - single: chỉ một version đang chạy vào lúc hành trình bắt đầu
 *  - evidence: đang chuyển version, event của hành trình chỉ khớp một bản
 *  - unsure: đang chuyển version, hành trình dừng ngay chỗ hai bản khác nhau nên khớp cả hai
 *  - mismatch: event không khớp version nào, hiển thị theo bản mới nhất
 */
export interface VersionMatch {
  kind: "single" | "evidence" | "unsure" | "mismatch";
  version: number;
  /** Các version còn khả năng (khi unsure), kèm bước đang chờ theo từng bản */
  alternatives?: { version: number; waiting: { stepCode: string; title: string }[] }[];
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
