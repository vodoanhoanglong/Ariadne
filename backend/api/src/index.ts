/*
 * Ariadne API. Khung: mới có router, kết nối DB và danh sách route; các route nghiệp vụ trả 501.
 * Hợp đồng với FE: frontend/src/api/client.ts (AriadneApi) và frontend/src/types.ts.
 */
import { createServer } from "node:http";
import { config } from "./config.js";
import { dispatch } from "./http.js";
import "./routes/health.js";
import "./routes/catalog.js";
import "./routes/journeys.js";
import "./routes/events.js";

createServer((req, res) => void dispatch(req, res)).listen(config.port, () => {
  console.log(`Ariadne API http://localhost:${config.port}`);
});
