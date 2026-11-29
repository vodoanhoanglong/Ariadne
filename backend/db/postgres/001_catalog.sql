-- Bản Đồ Luồng · Catalog (PostgreSQL)
-- Khóa tự nhiên (flow_code, version, step_code) dùng chung với event.
--
-- Version của hành trình chỉ theo thời gian (không lấy từ event):
--   hành trình thuộc version có  published_at <= started_at < coalesce(retired_at, 'infinity').
--   Mỗi luồng tối đa một version PUBLISHED. Publish version mới thì trong cùng transaction:
--   version đang chạy -> RETIRED, retired_at = now(); version mới -> PUBLISHED, published_at = now().
-- Quy tắc publish (team tự tuân): chỉ sửa thì lúc nào cũng được; thêm bước thì publish SAU khi deploy xong;
--   bỏ bước thì publish TRƯỚC khi deploy; vừa thêm vừa bỏ thì tách làm hai version.
-- So với bản trước (bước mới / sửa / bỏ): lấy version lớn nhất nhỏ hơn version đang xem, không cần cột riêng.
CREATE SCHEMA IF NOT EXISTS catalog;
SET search_path = catalog;

CREATE TYPE layer_t       AS ENUM ('APP', 'BE');
CREATE TYPE flow_status_t AS ENUM ('DRAFT', 'PUBLISHED', 'RETIRED');

CREATE TABLE team (
  team_code       text PRIMARY KEY,
  name            text NOT NULL,
  description     text,                          -- một câu: team lo mảng gì
  contact_channel text NOT NULL,                 -- ví dụ #billpay-oncall
  contact_url     text,                          -- link mở thẳng kênh trực (Slack, Teams…)
  oncall_ref      text,
  pic_default     text,
  active          boolean     NOT NULL DEFAULT true,
  updated_at      timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE component (
  component_code text PRIMARY KEY,
  layer          layer_t NOT NULL,
  name           text    NOT NULL,
  description    text,                           -- một câu: nó làm gì trong giao dịch
  team_code      text    REFERENCES team,        -- NULL: bên ngoài MoMo (ngân hàng, đối tác)
  external       text,                           -- mô tả đối tác khi team_code NULL, hoặc connector ra ngoài
  repo_url       text,
  active         boolean     NOT NULL DEFAULT false,   -- đã dùng SDK
  updated_at     timestamptz NOT NULL DEFAULT now(),
  CHECK (team_code IS NOT NULL OR external IS NOT NULL)
);

CREATE TABLE flow (
  flow_code    text NOT NULL,
  version      int  NOT NULL CHECK (version > 0),
  status       flow_status_t NOT NULL DEFAULT 'DRAFT',
  name         text NOT NULL,
  description  text,
  owner_team   text NOT NULL REFERENCES team,
  change_note  text,
  created_by   text NOT NULL,
  created_at   timestamptz NOT NULL DEFAULT now(),
  published_by text,
  published_at timestamptz,                      -- hiệu lực từ (bằng giờ publish)
  retired_at   timestamptz,                      -- hiệu lực đến (bằng giờ publish version kế tiếp, tự điền)
  PRIMARY KEY (flow_code, version),
  CHECK (status <> 'DRAFT'     OR (published_at IS NULL AND retired_at IS NULL)),
  CHECK (status <> 'PUBLISHED' OR (published_at IS NOT NULL AND retired_at IS NULL)),
  CHECK (status <> 'RETIRED'   OR (published_at IS NOT NULL AND retired_at IS NOT NULL AND retired_at >= published_at))
);
-- Mỗi luồng tối đa một version PUBLISHED
CREATE UNIQUE INDEX flow_one_published ON flow (flow_code) WHERE status = 'PUBLISHED';
-- Tìm version theo giờ bắt đầu hành trình
CREATE INDEX flow_effective ON flow (flow_code, published_at) WHERE status <> 'DRAFT';

CREATE TABLE flow_step (
  flow_code      text NOT NULL,
  version        int  NOT NULL,
  step_code      text NOT NULL,
  seq            int  NOT NULL,
  component_code text NOT NULL REFERENCES component,
  team_override  text REFERENCES team,
  title          text NOT NULL,
  sla_ms         int  NOT NULL CHECK (sla_ms > 0),   -- bắt buộc: dùng để tính Đang chạy / Đang kẹt
  PRIMARY KEY (flow_code, version, step_code),
  UNIQUE (flow_code, version, seq),
  FOREIGN KEY (flow_code, version) REFERENCES flow ON DELETE CASCADE
);

CREATE TABLE step_edge (
  flow_code text NOT NULL,
  version   int  NOT NULL,
  from_step text NOT NULL,
  to_step   text NOT NULL,
  PRIMARY KEY (flow_code, version, from_step, to_step),
  FOREIGN KEY (flow_code, version, from_step) REFERENCES flow_step ON DELETE CASCADE,
  FOREIGN KEY (flow_code, version, to_step)   REFERENCES flow_step ON DELETE CASCADE,
  CHECK (from_step <> to_step)
);

-- Ví dụ publish (một transaction):
--   UPDATE flow SET status = 'RETIRED', retired_at = now() WHERE flow_code = $1 AND status = 'PUBLISHED';
--   UPDATE flow SET status = 'PUBLISHED', published_at = now(), published_by = $3 WHERE flow_code = $1 AND version = $2 AND status = 'DRAFT';
-- Ví dụ tìm version của hành trình:
--   SELECT version FROM flow WHERE flow_code = $1 AND status <> 'DRAFT'
--     AND published_at <= $2 AND ($2 < retired_at OR retired_at IS NULL);
