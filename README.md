# healthcare-support-kb-lab

**Healthcare Application Support, SQL & Knowledge Base Lab** – a realistic L1 troubleshooting environment simulating an appointment & billing system (PostgreSQL · Docker · REST APIs · Next.js).

It demonstrates the day-to-day skills of an **L1 Application Support / Healthcare IT** analyst: working tickets against **SLA priorities (P1–P3)**, diagnosing with **SQL**, reproducing **HTTP 401/403/400/502** errors, writing **KB runbooks**, and **escalating to L2** with evidence.

> All data is fictional. No real patient information is used.

## What is inside

| Path | Purpose |
|---|---|
| `schema.sql` | 4 core tables – `patients`, `appointments`, `insurance_claims`, `app_users` – plus `api_logs` and `tickets` |
| `seed_data.sql` | Seed data (200k patients, 3k appointments, 800 claims, API logs) with deliberate defects |
| `diagnostic_queries.sql` | All diagnostic SQL used in the tickets (JOIN, GROUP BY / HAVING, EXPLAIN ANALYZE) |
| `kb-articles/` | 5 KB / SOP runbooks (verify → fix → escalate) |
| `docker-compose.yml` | Stand-alone PostgreSQL for the psql-only workflow |
| `src/` | The interactive lab app: ticket queue with live SLA clocks, read-only SQL console, API console, KB viewer |

## Tickets (7)

| # | Priority | Issue | Skills shown | Outcome |
|---|---|---|---|---|
| 101 | **P1** | User cannot log in | `app_users` lock/role flags, HTTP 401 vs 403 log, safe unlock | Resolved L1 |
| 102 | **P2** | Duplicate / orphan claims break billing | `GROUP BY … HAVING COUNT(*) > 1`, `LEFT JOIN … IS NULL`, soft-void | L1 fix + L2 hand-off |
| 103 | **P2** | Patient search timing out (504) | `EXPLAIN ANALYZE`, Seq Scan → missing index | Escalated to DBA |
| 104 | **P1** | Portal unreachable (502/500) | Docker status, port binding, `nslookup`, nginx/API logs | Escalated to L2 on-call |
| 105 | **P3** | HTTP 400 – date format | cURL/Postman, JSON payload, ISO 8601 | Workaround + defect to L2/Dev |
| 106 | **P2** | Provider double-booked | `GROUP BY … HAVING`, `string_agg`, JOINs | Resolved L1 |
| 107 | **P3** | Claims PENDING > 30 days | Aging report, PHI-minimal reporting | Resolved L1 |

SLA policy: **P1** respond 15 min / resolve 4 h · **P2** 1 h / 8 h · **P3** 4 h / 3 days.

## Knowledge base

1. `KB-001` User cannot log in (401 / 403, locked account)
2. `KB-002` Duplicate & orphan claims (+ aging report)
3. `KB-003` Slow patient search – EXPLAIN & missing index
4. `KB-004` Portal unreachable – Docker, ports, DNS, 502/500
5. `KB-005` API 400 errors, date-format validation & L2 escalation template

## Run it

### Option A – the interactive app (Next.js + PostgreSQL)

```bash
npm install
# set DATABASE_URL in .env, e.g. postgresql://postgres:postgres@127.0.0.1:5432/app_db
npm run build && npm start
```

The first page load creates and seeds the lab database from `schema.sql` + `seed_data.sql`. Use **Reset lab data** on the dashboard to start over.

Useful endpoints (all logged to `api_logs`):

```bash
# 401 / 403 / 200 depending on the account state (password for all lab users: Lab!2025)
curl -i -X POST localhost:3000/api/lab/login -H "Content-Type: application/json" \
  -d '{"username":"mchen.frontdesk","password":"Lab!2025"}'

# 400 INVALID_DATE_FORMAT
curl -i -X POST localhost:3000/api/lab/appointments -H "Content-Type: application/json" \
  -d '{"patient_id":3,"provider_name":"Dr. Hassan","scheduled_at":"03/14/2025 09:30"}'
```

### Option B – just the SQL

```bash
docker compose up -d
psql postgresql://postgres:postgres@localhost:5433/healthcare_lab -f diagnostic_queries.sql
```

## Optional bonus: log the tickets in a real ITSM tool

Create the 7 tickets in **Jira Service Management (free)** or **Freshdesk (trial)**, set priority = P1/P2/P3, paste the escalation template from each ticket page, and add 1–2 screenshots here:

```
docs/screenshots/jira-queue.png
docs/screenshots/ticket-102-escalation.png
```

## CV bullets

- Built a simulated healthcare appointment and billing environment (PostgreSQL, Docker, REST APIs) to diagnose and resolve L1 functional and technical incidents within defined SLA priorities.
- Authored SQL diagnostic queries for duplicate claims, access errors, and latency issues alongside structured Knowledge Base (KB) runbooks and L2 escalation documentation.
