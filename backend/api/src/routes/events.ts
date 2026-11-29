/*
 * Nhận event của service. Bản thật: service gửi Kafka, 2 Routine Load nạp thẳng vào StarRocks
 * (xem db/starrocks/001_runtime.sql). Route này để bắn thử ở local khi chưa có Kafka.
 */
import { route, todo } from "../http.js";

/** Một event hoặc mảng event `ariadne.step.v1` -> journey_step_event (+ journey nếu isInit) */
route("POST", "/api/events", todo("kiểm chuẩn và ghi event vào StarRocks"));
