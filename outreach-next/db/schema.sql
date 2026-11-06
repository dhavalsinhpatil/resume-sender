-- Outreach multi-tenant schema (MySQL 5.7+ / MariaDB 10.3+)
-- Run in phpMyAdmin -> select your database -> SQL tab -> paste -> Go.
-- Safe to re-run (IF NOT EXISTS).

SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS users (
  id              INT UNSIGNED NOT NULL AUTO_INCREMENT,
  username        VARCHAR(40)  NOT NULL,
  email           VARCHAR(190) NOT NULL,
  full_name       VARCHAR(120) NOT NULL DEFAULT '',
  password_hash   VARCHAR(100) NOT NULL,
  role            ENUM('superadmin','user') NOT NULL DEFAULT 'user',
  status          ENUM('pending','approved','rejected','suspended') NOT NULL DEFAULT 'pending',
  -- per-user send limits; NULL = unlimited for that period
  daily_limit     INT UNSIGNED NULL,
  monthly_limit   INT UNSIGNED NULL,
  lifetime_limit  INT UNSIGNED NULL,
  token_version   INT UNSIGNED NOT NULL DEFAULT 0,   -- bump to kill all sessions
  last_login_at   DATETIME NULL,
  approved_at     DATETIME NULL,
  approved_by     INT UNSIGNED NULL,
  created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_username (username),
  UNIQUE KEY uq_users_email (email),
  KEY ix_users_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS login_attempts (
  id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  ident       VARCHAR(190) NOT NULL,          -- ip|username
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY ix_login_ident (ident, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS sender_accounts (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id       INT UNSIGNED NOT NULL,
  email         VARCHAR(190) NOT NULL,
  display_name  VARCHAR(120) NOT NULL DEFAULT '',
  app_password  TEXT NOT NULL,                -- AES-256-GCM encrypted
  is_active     TINYINT(1) NOT NULL DEFAULT 1,
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_sender (user_id, email),
  CONSTRAINT fk_sender_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS templates (
  id              INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id         INT UNSIGNED NOT NULL,
  name            VARCHAR(120) NOT NULL,
  subject         VARCHAR(300) NOT NULL,
  body            MEDIUMTEXT NOT NULL,
  followup1_body  MEDIUMTEXT NULL,
  followup2_body  MEDIUMTEXT NULL,
  is_active       TINYINT(1) NOT NULL DEFAULT 0,
  min_delay_sec   SMALLINT UNSIGNED NOT NULL DEFAULT 5,
  max_delay_sec   SMALLINT UNSIGNED NOT NULL DEFAULT 15,
  daily_cap       INT UNSIGNED NOT NULL DEFAULT 150,
  followup1_days  SMALLINT UNSIGNED NOT NULL DEFAULT 4,
  followup2_days  SMALLINT UNSIGNED NOT NULL DEFAULT 8,
  window_start    TINYINT UNSIGNED NOT NULL DEFAULT 0,
  window_end      TINYINT UNSIGNED NOT NULL DEFAULT 24,
  attach_resume   TINYINT(1) NOT NULL DEFAULT 1,
  skip_personal   TINYINT(1) NOT NULL DEFAULT 1,
  dry_run         TINYINT(1) NOT NULL DEFAULT 0,
  stop_after_failures SMALLINT UNSIGNED NOT NULL DEFAULT 5,
  created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY ix_tpl_user (user_id),
  CONSTRAINT fk_tpl_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS resumes (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id     INT UNSIGNED NOT NULL,
  template_id INT UNSIGNED NULL,              -- each template has its own resume
  filename    VARCHAR(190) NOT NULL,
  size_bytes  INT UNSIGNED NOT NULL,
  data        MEDIUMBLOB NOT NULL,            -- PDF, max ~3 MB enforced by app
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_resume_tpl (template_id),
  KEY ix_resume_user (user_id),
  CONSTRAINT fk_resume_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS campaigns (
  id               INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id          INT UNSIGNED NOT NULL,
  name             VARCHAR(160) NOT NULL,
  status           ENUM('draft','running','paused','completed','stopped') NOT NULL DEFAULT 'draft',
  pause_reason     VARCHAR(255) NULL,
  subject          VARCHAR(300) NOT NULL,
  body             MEDIUMTEXT NOT NULL,
  followup1_body   MEDIUMTEXT NULL,
  followup2_body   MEDIUMTEXT NULL,
  followup1_days   SMALLINT UNSIGNED NOT NULL DEFAULT 4,
  followup2_days   SMALLINT UNSIGNED NOT NULL DEFAULT 8,
  attach_resume    TINYINT(1) NOT NULL DEFAULT 1,
  min_delay_sec    SMALLINT UNSIGNED NOT NULL DEFAULT 30,
  max_delay_sec    SMALLINT UNSIGNED NOT NULL DEFAULT 90,
  daily_cap        INT UNSIGNED NOT NULL DEFAULT 100,   -- per-campaign cap (user limit still applies)
  window_start     TINYINT UNSIGNED NOT NULL DEFAULT 9,  -- send only between these hours (server TZ)
  window_end       TINYINT UNSIGNED NOT NULL DEFAULT 20,
  start_at         DATETIME NULL,                        -- scheduled start
  next_send_at     DATETIME NULL,
  total_count      INT UNSIGNED NOT NULL DEFAULT 0,
  dry_run          TINYINT(1) NOT NULL DEFAULT 0,
  stop_after_failures SMALLINT UNSIGNED NOT NULL DEFAULT 5,
  meta             MEDIUMTEXT NULL,                      -- staged upload summary (JSON)
  template_id      INT UNSIGNED NULL,
  created_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  completed_at     DATETIME NULL,
  PRIMARY KEY (id),
  KEY ix_camp_user (user_id),
  KEY ix_camp_run (status, next_send_at),
  CONSTRAINT fk_camp_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS email_jobs (
  id            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id       INT UNSIGNED NOT NULL,
  campaign_id   INT UNSIGNED NOT NULL,
  to_email      VARCHAR(190) NOT NULL,
  kind          ENUM('initial','followup1','followup2') NOT NULL DEFAULT 'initial',
  status        ENUM('queued','sending','sent','failed','skipped') NOT NULL DEFAULT 'queued',
  due_at        DATETIME NULL,                 -- follow-ups only send after this
  subject       VARCHAR(300) NULL,             -- final rendered copy, kept for admin view
  body          MEDIUMTEXT NULL,
  sender_email  VARCHAR(190) NULL,
  message_id    VARCHAR(255) NULL,
  error         VARCHAR(500) NULL,
  attempts      TINYINT UNSIGNED NOT NULL DEFAULT 0,
  sent_at       DATETIME NULL,
  replied_at    DATETIME NULL,
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_job (campaign_id, to_email, kind),
  KEY ix_job_pick (campaign_id, status, kind, due_at),
  KEY ix_job_user_sent (user_id, sent_at),
  KEY ix_job_sent (sent_at),
  KEY ix_job_reply (user_id, status, replied_at),
  KEY ix_job_user_email (user_id, to_email),
  CONSTRAINT fk_job_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_job_camp FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS blocklist (
  id         INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id    INT UNSIGNED NOT NULL,
  value      VARCHAR(190) NOT NULL,            -- email or domain
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_block (user_id, value),
  CONSTRAINT fk_block_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS audit_log (
  id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  actor_id    INT UNSIGNED NULL,
  action      VARCHAR(60) NOT NULL,
  target      VARCHAR(190) NULL,
  detail      VARCHAR(500) NULL,
  ip          VARCHAR(64) NULL,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY ix_audit_time (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- single-row lock so only one worker tick runs at a time
CREATE TABLE IF NOT EXISTS locks (
  name        VARCHAR(40) NOT NULL,
  locked_until DATETIME NOT NULL,
  PRIMARY KEY (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- The superadmin account is created automatically by the app on first start.

-- runtime settings (secrets auto-generated by the app, editable from Admin -> Settings)
CREATE TABLE IF NOT EXISTS settings (
  k          VARCHAR(60) NOT NULL,
  v          TEXT NOT NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (k)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
