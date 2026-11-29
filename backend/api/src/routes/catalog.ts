/*
 * Catalog (Postgres). Kiểu trả về đúng như frontend/src/types.ts.
 */
import { route, todo } from "../http.js";

/** CatalogSnapshot: team, component, flow (tóm tắt các version, bản đang chạy, hiệu lực) */
route("GET", "/api/catalog", todo("đọc team, component, flow từ catalog"));

/** FlowVersion: bước (flow_step) và cạnh (step_edge) của một version */
route("GET", "/api/flows/:code/versions/:ver", todo("đọc flow_step + step_edge của version"));

/**
 * FlowSummary. Publish bản nháp trong một transaction:
 * bản đang chạy -> RETIRED, retired_at = now(); bản nháp -> PUBLISHED, published_at = now()
 */
route("POST", "/api/flows/:code/versions/:ver/publish", todo("publish version"));

/** Team: sửa kênh trực, PIC */
route("PATCH", "/api/teams/:code", todo("cập nhật team"));

/** Component: bật / tắt (chỉ cho demo) */
route("PATCH", "/api/components/:code", todo("cập nhật component"));
