import { route } from "../http.js";
import { pgPool } from "../db/postgres.js";
import { srPool } from "../db/starrocks.js";

/** GET /health: kiểm tra kết nối Postgres và StarRocks */
route("GET", "/health", async () => {
  const [pgOk, srOk] = await Promise.all([
    pgPool.query("SELECT 1").then(() => true, () => false),
    srPool.query("SELECT 1").then(() => true, () => false),
  ]);
  return { ok: pgOk && srOk, postgres: pgOk, starrocks: srOk };
});
