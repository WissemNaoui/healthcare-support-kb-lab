-- =====================================================================
--  Healthcare Support KB Lab  |  schema.sql  (PostgreSQL 14+)
--  Simulated appointment & billing system used for L1 support practice.
--
--  Core tables : patients, appointments, insurance_claims, app_users
--  Support     : api_logs (HTTP request log), tickets (L1 ticket queue)
--
--  NOTE (intentional gaps, they are the root causes of the lab tickets):
--   * patients has NO index on last_name / date_of_birth      -> Ticket #103
--   * insurance_claims.claim_number is NOT unique              -> Ticket #102
--   * insurance_claims.appointment_id has NO foreign key       -> Ticket #102 (orphans)
--   * appointments has no unique (provider, slot) constraint   -> Ticket #106
--
--  Run:  psql "$DATABASE_URL" -f schema.sql -f seed_data.sql
--  All data is FICTIONAL. No real patient information is used.
-- =====================================================================

DROP TABLE IF EXISTS api_logs, tickets, insurance_claims, appointments, app_users, patients CASCADE;

CREATE TABLE patients (
    patient_id          SERIAL PRIMARY KEY,
    mrn                 VARCHAR(20)  NOT NULL,
    first_name          VARCHAR(60)  NOT NULL,
    last_name           VARCHAR(60)  NOT NULL,
    date_of_birth       DATE         NOT NULL,
    phone               VARCHAR(20),
    email               VARCHAR(120),
    insurance_provider  VARCHAR(80),
    insurance_member_id VARCHAR(30),
    created_at          TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT patients_mrn_unique UNIQUE (mrn)
);

CREATE TABLE app_users (
    user_id               SERIAL PRIMARY KEY,
    username              VARCHAR(50)  NOT NULL,
    full_name             VARCHAR(100) NOT NULL,
    email                 VARCHAR(120),
    role                  VARCHAR(20)  NOT NULL,  -- ADMIN | FRONT_DESK | BILLING | CLINICIAN | READONLY
    is_active             BOOLEAN      NOT NULL DEFAULT true,
    is_locked             BOOLEAN      NOT NULL DEFAULT false,
    failed_login_attempts INTEGER      NOT NULL DEFAULT 0,
    locked_at             TIMESTAMPTZ,
    last_login_at         TIMESTAMPTZ,
    password_hash         VARCHAR(64)  NOT NULL,  -- sha256 hex (lab only; use bcrypt/argon2 in real systems)
    CONSTRAINT app_users_username_unique UNIQUE (username)
);

CREATE TABLE appointments (
    appointment_id SERIAL PRIMARY KEY,
    patient_id     INTEGER      NOT NULL,
    provider_name  VARCHAR(80)  NOT NULL,
    department     VARCHAR(50)  NOT NULL,
    scheduled_at   TIMESTAMPTZ  NOT NULL,
    status         VARCHAR(20)  NOT NULL DEFAULT 'SCHEDULED', -- SCHEDULED | COMPLETED | CANCELLED | NO_SHOW
    reason         VARCHAR(200),
    created_by     INTEGER,
    created_at     TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT appointments_patient_id_patients_patient_id_fk
        FOREIGN KEY (patient_id) REFERENCES patients (patient_id),
    CONSTRAINT appointments_created_by_app_users_user_id_fk
        FOREIGN KEY (created_by) REFERENCES app_users (user_id)
);
CREATE INDEX idx_appointments_patient_id ON appointments (patient_id);

CREATE TABLE insurance_claims (
    claim_id        SERIAL PRIMARY KEY,
    claim_number    VARCHAR(30)   NOT NULL,           -- (not unique on purpose)
    patient_id      INTEGER       NOT NULL,
    appointment_id  INTEGER,                          -- (no FK on purpose: legacy import)
    amount_billed   NUMERIC(10,2) NOT NULL,
    amount_approved NUMERIC(10,2),
    status          VARCHAR(20)   NOT NULL DEFAULT 'PENDING', -- PENDING | SUBMITTED | APPROVED | DENIED | REJECTED | VOID
    submitted_at    TIMESTAMPTZ,
    denial_reason   VARCHAR(200),
    created_at      TIMESTAMPTZ   NOT NULL DEFAULT now(),
    CONSTRAINT insurance_claims_patient_id_patients_patient_id_fk
        FOREIGN KEY (patient_id) REFERENCES patients (patient_id)
);
CREATE INDEX idx_claims_patient_id ON insurance_claims (patient_id);

CREATE TABLE api_logs (
    log_id      SERIAL PRIMARY KEY,
    logged_at   TIMESTAMPTZ  NOT NULL DEFAULT now(),
    method      VARCHAR(10)  NOT NULL,
    endpoint    VARCHAR(120) NOT NULL,
    status_code INTEGER      NOT NULL,
    username    VARCHAR(50),
    client_ip   VARCHAR(45),
    error_code  VARCHAR(40),
    message     VARCHAR(300),
    latency_ms  INTEGER
);
CREATE INDEX idx_api_logs_logged_at ON api_logs (logged_at);

CREATE TABLE tickets (
    ticket_id       INTEGER      PRIMARY KEY,
    title           VARCHAR(200) NOT NULL,
    priority        VARCHAR(2)   NOT NULL,            -- P1 | P2 | P3
    status          VARCHAR(20)  NOT NULL DEFAULT 'OPEN', -- OPEN | IN_PROGRESS | ESCALATED_L2 | RESOLVED
    category        VARCHAR(40)  NOT NULL,
    reported_by     VARCHAR(100) NOT NULL,
    assigned_to     VARCHAR(100) NOT NULL DEFAULT 'L1 Agent',
    opened_at       TIMESTAMPTZ  NOT NULL DEFAULT now(),
    resolved_at     TIMESTAMPTZ,
    escalated_to_l2 BOOLEAN      NOT NULL DEFAULT false
);
