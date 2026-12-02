-- Bản Đồ Luồng · Runtime (StarRocks)
-- journey_id = UUID thường. journey_dt = ngày bắt đầu hành trình (Asia/Saigon), sinh ở bước đầu,
-- truyền qua header x-journey: journey_id;journey_dt;flow_code;step_code
-- → mọi event của 1 hành trình chung 1 partition. Mọi tra cứu bắt buộc kèm khoảng ngày.
--
-- Event KHÔNG mang version. API chọn version lúc xem theo journey.started_at và catalog.flow
-- (published_at <= started_at < retired_at), nên không có cột flow_version.
--
-- Service chỉ gửi step_code của mình, KHÔNG gửi next_step. Đường đã đi ghép lúc xem từ event + catalog.step_edge:
-- mỗi bước có event nối về bước trước có event (theo cạnh). Bước rẽ nhánh xong mà chưa nhánh nào có event thì
-- chờ mọi nhánh, hạn = sla_ms lớn nhất của các nhánh; quá hạn là Đang kẹt.
--
-- 2 bảng, nạp bằng 2 Routine Load đọc thẳng JSON event từ cùng một topic Kafka.
-- Trường chỉ bảng journey cần (agentId, parentJourneyId, parentStepCode, isInit) không lưu ở bảng event.
--
-- Lời gọi phụ lưu ngay trong event của bước (cột calls): service gửi kèm, Ariadne KHÔNG đọc hệ thống tracing.
-- Mỗi lời gọi: target (component_code), purpose, ok, ms, error_code / error_message khi lỗi (đều của lần cuối).
-- Gọi lại: một phần tử, các lần thử trước nằm trong retries [{ok, ms, error_code?, error_message?}]. Lời gọi thuộc đúng
-- lần chạy (dòng event) chứa nó, nên không cần tid riêng. Team của lời gọi API tra catalog theo target.
-- "Xong một phần x/y" của bước một lần chạy có lời gọi lỗi: tính từ calls (x = bước + lời gọi ok, y = 1 + số lời gọi).
-- trace_id chỉ để team service tự tra log bên họ.

-- Mỗi bước của mỗi hành trình: 1 dòng cho mỗi TID (bước không có TID thì 1 dòng, tid = '').
-- Retry chỉ bắn kết quả cuối. Gạch nợ batch 3 hóa đơn, 3 TID → 3 dòng cùng step_code.
-- Có dòng FAILED nhưng không phải tất cả → "Xong một phần"; tất cả FAILED → "Lỗi".
-- Tra theo TID: bloom filter trên cột tid, luôn kèm khoảng ngày.
CREATE TABLE journey_step_event (
  journey_dt      DATE          NOT NULL,
  journey_id      VARCHAR(36)   NOT NULL,
  step_code       VARCHAR(64)   NOT NULL,
  tid             VARCHAR(64)   NOT NULL DEFAULT '' COMMENT 'TID do bước này sinh ra; rỗng nếu không có',
  flow_code       VARCHAR(64)   NOT NULL,
  status          VARCHAR(16)   NOT NULL COMMENT 'RUNNING (SDK gửi lúc nhận việc, event kết thúc cùng khóa ghi đè) | SUCCESS | FAILED. SUCCESS kèm error = lỗi phụ (bước vẫn xong)',
  started_at      DATETIME      NOT NULL,
  ended_at        DATETIME,
  error_code      VARCHAR(64)            COMMENT 'Mã lỗi dạng số do service trả, ví dụ -63, 4105, 51',
  error_message   VARCHAR(1024)          COMMENT 'Nội dung lỗi (error desc)',
  error_component VARCHAR(64)            COMMENT 'Service gây lỗi (component_code trong catalog)',
  extra           JSON                   COMMENT 'Service tự gửi: mã riêng, thông tin nghiệp vụ, kết quả từng hóa đơn… (≤ 4 KB, không dữ liệu cá nhân)',
  calls           JSON                   COMMENT 'Lời gọi phụ của lần chạy này: [{target, purpose, ok, ms, error_code?, error_message?, retries?: [{ok, ms, error_code?, error_message?}]}], tối đa 50',
  trace_id        VARCHAR(64)            COMMENT 'Chỉ để team service tra log bên họ; Ariadne không đọc',
  received_at     DATETIME      NOT NULL COMMENT 'Routine Load điền now()'
)
PRIMARY KEY (journey_dt, journey_id, step_code, tid)
PARTITION BY date_trunc('day', journey_dt)
DISTRIBUTED BY HASH(journey_id)
PROPERTIES (
  "partition_live_number"   = "90",
  "enable_persistent_index" = "true",
  "bloom_filter_columns"    = "tid"
);

-- Mục lục tra theo agent_id + khoảng ngày. Mỗi hành trình 1 dòng.
-- Nạp từ các event có isInit = true. UI dựng cây cha – con từ parent_journey_id.
-- started_at là mốc chọn version. Trạng thái / điểm gãy tính lúc xem.
CREATE TABLE journey (
  journey_dt        DATE         NOT NULL,
  agent_id          VARCHAR(64)  NOT NULL,
  journey_id        VARCHAR(36)  NOT NULL,
  started_at        DATETIME     NOT NULL COMMENT 'Giờ event bước đầu; dùng để chọn version trong catalog',
  flow_code         VARCHAR(64)  NOT NULL,
  parent_journey_id VARCHAR(36)            COMMENT 'Chỉ ở hành trình con',
  parent_step_code  VARCHAR(64)            COMMENT 'Bước của hành trình cha đã gọi sang'
)
PRIMARY KEY (journey_dt, agent_id, journey_id)
PARTITION BY date_trunc('day', journey_dt)
DISTRIBUTED BY HASH(agent_id)
PROPERTIES (
  "partition_live_number"   = "90",
  "enable_persistent_index" = "true"
);
