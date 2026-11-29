/*
 * Hành trình (StarRocks + catalog). Kiểu trả về đúng như frontend/src/types.ts.
 * Trạng thái, điểm gãy, đường đã đi tính lúc xem, cùng logic với frontend/src/domain/evaluate.ts
 * (port sang đây hoặc tách thành package dùng chung). Version của hành trình chọn theo journey.started_at:
 * published_at <= started_at < coalesce(retired_at, 'infinity').
 */
import { route, todo } from "../http.js";

/** JourneySummary[]: tra theo mode = agent | tid | journey, bắt buộc from / to (journey_dt) */
route("GET", "/api/journeys", todo("tìm hành trình gốc theo agent_id / tid / journey_id trong khoảng ngày, kèm con"));

/** JourneySummary[]: các hành trình gốc mới nhất cho màn Tra cứu lúc chưa nhập gì */
route("GET", "/api/journeys/recent", todo("hành trình gốc mới nhất"));

/** JourneyDetail: journey + event (kèm calls) + version + eval + children + parent */
route("GET", "/api/journeys/:id", todo("đọc event của hành trình, chọn version, chạy evaluate"));

/** AgentSummary: kết luận, tiền đang ở đâu, tin soạn sẵn */
route("GET", "/api/journeys/:id/agent", todo("tóm tắt bằng luật (sau này có thể dùng LLM)"));
