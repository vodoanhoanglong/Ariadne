/** Catalog (Postgres, schema `catalog`): team, component, flow, flow_step, step_edge */
import pg from "pg";
import { config } from "../config.js";

export const pgPool = new pg.Pool({ connectionString: config.pgUrl });
pgPool.on("connect", (c) => c.query("SET search_path = catalog"));
