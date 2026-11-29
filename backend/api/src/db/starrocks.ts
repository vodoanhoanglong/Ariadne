/**
 * Runtime (StarRocks, giao thức MySQL): journey, journey_step_event.
 * Mọi truy vấn bắt buộc kèm khoảng ngày (journey_dt) để chỉ quét đúng partition.
 */
import mysql from "mysql2/promise";
import { config } from "../config.js";

export const srPool = mysql.createPool({ ...config.sr, connectionLimit: 10 });
