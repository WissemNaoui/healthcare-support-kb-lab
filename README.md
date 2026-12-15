# Healthcare Support & KB Lab

Hands-on L1 Application Support portfolio lab simulating a healthcare appointment & billing system (200k patients, 3k appointments, 800 claims). All data is fictional; no real patient information (PHI) is used.

## Screenshots

### Ticket Queue & Live SLA Tracking
![Ticket Queue](docs/screenshots/ticket-queue.png)

### SQL Diagnostics Console
![SQL Lab](docs/screenshots/sql-lab.png)

### Ticket Triage & API Console
![Ticket Detail](docs/screenshots/ticket-detail.png)

---

## Quick Start

### Option A: Run the Interactive Web App (Next.js + PostgreSQL)

This repo contains a Next.js (`src/`) + PostgreSQL interactive lab simulating the healthcare support environment, including:
- **Ticket queue (`#101`–`#107`)** with live SLA clocks and escalation workflows
- **SQL Diagnostics** console (`/sql-lab`, read-only) with preloaded ticket queries
- **API & Log Console** inside ticket views (`/tickets/[id]`) to inspect HTTP statuses (`400/401/403/500/502/504`) and reproduce failures
- **KB Viewer** (`/kb`) for runbooks `KB-001` through `KB-005`
- **Reset lab data** button to restore the initial broken/seeded state

```bash
npm install
cp .env.example .env
docker compose up -d
npx drizzle-kit push
npm run dev
```

Then open [http://localhost:3000](http://localhost:3000) (if using your own local Postgres on port `5432` instead of Docker, update `DATABASE_URL` in `.env` before running `npx drizzle-kit push`).

### Option B: SQL-Only Lab (Docker PostgreSQL)

If you only want to run the database and diagnostic SQL queries directly:

```bash
docker compose up -d
# Wait ~5-10 seconds on first start for schema.sql and seed_data.sql to finish loading
psql postgresql://postgres:postgres@localhost:5433/healthcare_lab -f diagnostic_queries.sql
```

---

## Simulated Tickets (`#101`–`#107`)

| Ticket | Title | Priority | Category | Outcome | What You Do |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **#101** | User cannot log in - "Account locked" at front desk | **P1** | Access / Authentication | Resolved L1 | Check user status & audit logs; unlock after verification (`KB-001`) |
| **#102** | Claim submission failing - duplicate / orphan claims | **P2** | Billing / Data | Escalated to DBA / Billing Eng | SQL `GROUP BY ... HAVING` + `LEFT JOIN ... IS NULL` (`KB-002`) |
| **#103** | Patient record search timing out (HTTP 504) | **P2** | Performance / Database | Escalated to DBA | `EXPLAIN ANALYZE` shows `Seq Scan` on 200k patients; missing index (`KB-003`) |
| **#104** | Healthcare portal unreachable (HTTP 502 / 500) | **P1** | Infrastructure / Network | Escalated to L2 on-call | Health check, Docker/Nginx/DNS triage, structured log evidence (`KB-004`) |
| **#105** | Appointment creation rejected - HTTP 400 date format | **P3** | API / Data Validation | Resolved L1 | Reproduce via API console / `curl`, guide user to ISO-8601 (`KB-005`) |
| **#106** | Provider double-booked - two patients at the same slot | **P2** | Scheduling / Data | Resolved L1 + Bug logged | SQL overlap check; escalate data-integrity bug (`KB-005`) |
| **#107** | Billing manager: claims stuck in PENDING > 30 days | **P3** | Reporting / Billing | Resolved L1 | SQL aging report + PHI-minimal summary (`KB-002`) |

---

## SLA Policy

| Priority | Definition | First Response | Resolution |
| :--- | :--- | :--- | :--- |
| **P1** | System down, no one can work, patient safety risk | 15m | 4h |
| **P2** | Major feature broken, workaround exists / group of users | 1h | 8h |
| **P3** | Single user, cosmetic, how-to or reporting request | 4h | 3 days |

---

## Knowledge Base Articles

- [`kb-articles/KB-001-account-lockout.md`](kb-articles/KB-001-account-lockout.md) — Account Lockout & Authentication Troubleshooting
- [`kb-articles/KB-002-claims-reconciliation.md`](kb-articles/KB-002-claims-reconciliation.md) — Claims Reconciliation & Stuck Pending Claims
- [`kb-articles/KB-003-patient-search-timeout.md`](kb-articles/KB-003-patient-search-timeout.md) — Patient Search Timeout (HTTP 504) & Missing Index Triage
- [`kb-articles/KB-004-portal-unreachable-502.md`](kb-articles/KB-004-portal-unreachable-502.md) — Portal Unreachable (HTTP 502 / 500) & L2 Escalation Runbook
- [`kb-articles/KB-005-appointment-api-400.md`](kb-articles/KB-005-appointment-api-400.md) — Appointment Scheduling API Errors (HTTP 400) & Double-Booking Checks

---

## API Troubleshooting Examples

```bash
# 1. Health check (Ticket #104)
curl -s http://localhost:3000/api/health

# 2. Reproduce HTTP 400 Bad Request on invalid date format (Ticket #105)
curl -i -X POST http://localhost:3000/api/lab/appointments \
  -H "Content-Type: application/json" \
  -d '{"patientId":1,"providerId":1,"scheduledAt":"12/31/2026 09:00"}'

# 3. Reproduce slow patient search (Ticket #103)
curl -i "http://localhost:3000/api/lab/patients/search?lastName=Smith"
```

---

## Project Structure

```text
healthcare-support-kb-lab/
├── docs/screenshots/       # UI screenshots shown in README
├── kb-articles/            # L1 Knowledge Base / SOP runbooks (KB-001 – KB-005)
├── src/                    # Next.js App Router lab (/tickets/[id], /sql-lab, /kb)
├── schema.sql              # PostgreSQL schema (patients, providers, appointments, claims, audit_logs, tickets)
├── seed_data.sql           # Synthetic healthcare dataset (200k patients, 3k appointments, 800 claims)
├── diagnostic_queries.sql  # Ready-to-run SQL triage queries for Tickets #101–#107
├── docker-compose.yml      # Standalone PostgreSQL 16 container on port 5433
└── .env.example            # Sample environment configuration
```
