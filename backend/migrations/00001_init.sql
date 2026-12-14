-- +goose Up
-- Setiap tabel milik tepat satu concept. Kolom yang menunjuk concept lain
-- (mis. user_id, category_id) sengaja TANPA foreign key ("reference by ID").

-- concept: accounts (autentikasi)
CREATE TABLE users (
  id              text PRIMARY KEY,
  name            varchar(80)  NOT NULL,
  email           varchar(191) NOT NULL UNIQUE CHECK (email = lower(email)),
  password_hash   text         NOT NULL,
  role            text         NOT NULL DEFAULT 'USER' CHECK (role IN ('USER','ADMIN')),
  status          text         NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE','SUSPENDED')),
  auto_save_scans boolean      NOT NULL DEFAULT false,
  created_at      timestamptz  NOT NULL DEFAULT now(),
  updated_at      timestamptz  NOT NULL DEFAULT now()
);

-- concept: categories
CREATE TABLE scam_categories (
  id          text PRIMARY KEY,
  slug        varchar(80)  NOT NULL UNIQUE,
  name        varchar(100) NOT NULL,
  description varchar(300),
  is_active   boolean      NOT NULL DEFAULT true,
  created_at  timestamptz  NOT NULL DEFAULT now()
);

-- concept: scanning
CREATE TABLE detection_rules (
  id          text PRIMARY KEY,
  name        varchar(120) NOT NULL UNIQUE,
  category    text    NOT NULL CHECK (category IN ('URGENCY','FINANCIAL_REQUEST','CREDENTIAL_THEFT','OTP_REQUEST','SUSPICIOUS_LINK','IMPERSONATION','PRIZE_GIVEAWAY','SUSPICIOUS_EMPLOYMENT')),
  type        text    NOT NULL CHECK (type IN ('KEYWORD','REGEX')),
  pattern     text    NOT NULL,
  severity    text    NOT NULL CHECK (severity IN ('LOW','MEDIUM','HIGH')),
  weight      integer NOT NULL CHECK (weight BETWEEN 1 AND 40),
  explanation text    NOT NULL,
  is_active   boolean NOT NULL DEFAULT true,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE scans (
  id               text PRIMARY KEY,
  user_id          text    NOT NULL,
  title            varchar(120),
  risk_score       integer NOT NULL CHECK (risk_score BETWEEN 0 AND 100),
  risk_level       text    NOT NULL CHECK (risk_level IN ('LOW','MEDIUM','HIGH')),
  text_length      integer NOT NULL,
  original_text    text,
  raw_text_consent boolean NOT NULL DEFAULT false,
  xp_awarded       integer NOT NULL DEFAULT 0,
  created_at       timestamptz NOT NULL DEFAULT now(),
  CHECK (original_text IS NULL OR raw_text_consent)
);
CREATE INDEX scans_user_created ON scans (user_id, created_at);

CREATE TABLE scan_indicators (
  id          text PRIMARY KEY,
  scan_id     text NOT NULL REFERENCES scans (id) ON DELETE CASCADE,
  rule_id     text REFERENCES detection_rules (id) ON DELETE SET NULL,
  name        varchar(120) NOT NULL,
  category    text    NOT NULL,
  severity    text    NOT NULL,
  weight      integer NOT NULL,
  explanation text    NOT NULL
);
CREATE INDEX scan_indicators_scan ON scan_indicators (scan_id);

-- concept: practice
CREATE TABLE scenarios (
  id          text PRIMARY KEY,
  title       varchar(150) NOT NULL,
  description text NOT NULL,
  category_id text NOT NULL,
  difficulty  text NOT NULL CHECK (difficulty IN ('EASY','MEDIUM','HARD')),
  explanation text NOT NULL,
  is_active   boolean NOT NULL DEFAULT true,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE scenario_options (
  id          text PRIMARY KEY,
  scenario_id text NOT NULL REFERENCES scenarios (id) ON DELETE CASCADE,
  text        text NOT NULL,
  is_correct  boolean NOT NULL DEFAULT false,
  feedback    text,
  position    integer NOT NULL DEFAULT 0
);

CREATE TABLE attempts (
  id          text PRIMARY KEY,
  user_id     text NOT NULL,
  scenario_id text NOT NULL REFERENCES scenarios (id) ON DELETE CASCADE,
  option_id   text REFERENCES scenario_options (id) ON DELETE SET NULL,
  is_correct  boolean NOT NULL,
  xp_awarded  integer NOT NULL DEFAULT 0,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX attempts_user_scenario ON attempts (user_id, scenario_id);

-- concept: reporting
CREATE TABLE reports (
  id             text PRIMARY KEY,
  user_id        text NOT NULL,
  category_id    text NOT NULL,
  title          varchar(150) NOT NULL,
  description    text NOT NULL,
  incident_date  date NOT NULL,
  status         text NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','UNDER_REVIEW','VERIFIED','REJECTED','CLOSED')),
  admin_note     text,
  reviewed_by_id text,
  reviewed_at    timestamptz,
  evidence_path  varchar(200),
  evidence_name  varchar(200),
  evidence_mime  varchar(100),
  evidence_size  integer,
  xp_awarded     integer NOT NULL DEFAULT 0,
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX reports_user_created ON reports (user_id, created_at);

-- concept: rewards
CREATE TABLE progress (
  user_id    text PRIMARY KEY,
  xp         integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE achievements (
  user_id     text        NOT NULL,
  key         varchar(60) NOT NULL,
  unlocked_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, key)
);

-- concept: guides
CREATE TABLE guide_checks (
  user_id    text NOT NULL,
  guide_id   text NOT NULL,
  item_id    text NOT NULL,
  checked_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, guide_id, item_id)
);

CREATE TABLE guide_claims (
  user_id    text NOT NULL,
  guide_id   text NOT NULL,
  claimed_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, guide_id)
);

-- concept: audit
CREATE TABLE admin_logs (
  id          text PRIMARY KEY,
  admin_id    text NOT NULL,
  action      varchar(60) NOT NULL,
  target_type varchar(40) NOT NULL,
  target_id   varchar(191),
  details     jsonb,
  ip_address  varchar(64),
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX admin_logs_created ON admin_logs (created_at);

-- +goose Down
DROP TABLE admin_logs, guide_claims, guide_checks, achievements, progress, reports,
  attempts, scenario_options, scenarios, scan_indicators, scans, detection_rules,
  scam_categories, users;
