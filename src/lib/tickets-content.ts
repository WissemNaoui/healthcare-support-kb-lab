/**
 * Rich, static content for each lab ticket (symptoms, triage, queries, fix, escalation).
 * Ticket *state* (status, SLA clock) lives in the `tickets` table.
 */

export type DiagQuery = { label: string; sql: string; note?: string };
export type Evidence = { title: string; body: string };
export type ApiPreset = { label: string; method: "GET" | "POST"; url: string; body?: string; hint?: string };

export type TicketContent = {
  id: number;
  userReport: string;
  impact: string;
  expectedOutcome: "Resolve at L1" | "Escalate to L2" | "Resolve at L1 + escalate defect to L2";
  triage: string[];
  diagnostics: DiagQuery[];
  evidence?: Evidence[];
  api?: ApiPreset[];
  rootCause: string;
  fix: {
    summary: string;
    steps: string[];
    /** Executed server-side when the agent clicks "Apply fix" (simulation). */
    sql?: string;
    buttonLabel?: string;
    caution?: string;
  };
  verify: DiagQuery[];
  escalation: {
    team: string;
    reason: string;
    attempted: string[];
    evidence: string[];
    ask: string;
  };
  resolution: string;
};

const DEFAULT_PW = "Lab!2025";

export const TICKET_CONTENT: Record<number, TicketContent> = {
  101: {
    id: 101,
    userReport:
      'Maria Chen (Front Desk) says: "I type my password and it keeps saying my account is locked. I have 12 patients waiting to check in." She admits she mistyped her password a few times after a recent password change.',
    impact: "1 front-desk user blocked, patient check-in delayed. Escalated to P1 because the clinic opens in minutes and it is the only desk operator on shift.",
    expectedOutcome: "Resolve at L1",
    triage: [
      "Verify the caller's identity (employee ID + callback to the number on file) BEFORE touching the account.",
      "Reproduce: try the login via the API console below and note the HTTP status – 401 means bad credentials, 403 means authenticated-but-not-allowed (locked / disabled / wrong role).",
      "Look up the user row: check is_active, is_locked, failed_login_attempts, role.",
      "Check the API log for the 401 → 403 pattern to confirm the lockout threshold (5 failed attempts) was hit.",
      "Make sure the account is NOT disabled (is_active = false). Disabled = leaver / security hold → never unlock, escalate to Security/IAM.",
    ],
    diagnostics: [
      {
        label: "1 · Account state (lock / role / active flags)",
        sql: "SELECT user_id, username, role, is_active, is_locked, failed_login_attempts, locked_at, last_login_at\nFROM app_users\nWHERE username = 'mchen.frontdesk';",
        note: "is_locked = true and failed_login_attempts = 5 → lockout policy triggered. is_active = true → safe to unlock after identity check.",
      },
      {
        label: "2 · HTTP 401 / 403 trail for this user",
        sql: "SELECT logged_at, method, endpoint, status_code, error_code, message\nFROM api_logs\nWHERE username = 'mchen.frontdesk' AND endpoint = '/api/auth/login'\nORDER BY logged_at DESC\nLIMIT 10;",
        note: "Five 401s (INVALID_CREDENTIALS) followed by 403s (ACCOUNT_LOCKED).",
      },
      {
        label: "3 · 401 vs 403 across the system",
        sql: "SELECT status_code, error_code, COUNT(*) AS hits\nFROM api_logs\nWHERE status_code IN (401, 403)\nGROUP BY status_code, error_code\nORDER BY hits DESC;",
        note: "Not every 403 is a lock: FORBIDDEN_ROLE = permissions problem, ACCOUNT_DISABLED = security hold.",
      },
      {
        label: "4 · Other locked / disabled accounts (do NOT touch these)",
        sql: "SELECT username, role, is_active, is_locked, locked_at\nFROM app_users\nWHERE is_locked OR NOT is_active;",
        note: "rlopez.billing is inactive (leaver). Unlocking it would be a security incident.",
      },
    ],
    api: [
      {
        label: "Login as mchen.frontdesk (correct password)",
        method: "POST",
        url: "/api/lab/login",
        body: JSON.stringify({ username: "mchen.frontdesk", password: DEFAULT_PW }, null, 2),
        hint: "Before the fix → 403 ACCOUNT_LOCKED. After the fix → 200.",
      },
      {
        label: "Login as kwright.readonly (works)",
        method: "POST",
        url: "/api/lab/login",
        body: JSON.stringify({ username: "kwright.readonly", password: DEFAULT_PW }, null, 2),
        hint: "Control test – proves the login service itself is healthy.",
      },
      {
        label: "Login as rlopez.billing (disabled)",
        method: "POST",
        url: "/api/lab/login",
        body: JSON.stringify({ username: "rlopez.billing", password: DEFAULT_PW }, null, 2),
        hint: "403 ACCOUNT_DISABLED – a different 403 root cause.",
      },
      {
        label: "Wrong password (401)",
        method: "POST",
        url: "/api/lab/login",
        body: JSON.stringify({ username: "tnguyen.frontdesk", password: "wrong-password" }, null, 2),
        hint: "Each wrong attempt increments failed_login_attempts; 5 locks the account.",
      },
    ],
    rootCause:
      "User exceeded the 5-failed-attempt lockout threshold after a recent password change. The account is active and has the correct role (FRONT_DESK); only the lock flag is set.",
    fix: {
      summary: "Unlock the account and reset the failed-attempt counter (after identity verification). Then ask the user to log in and reset her password.",
      steps: [
        "Confirm identity (done per SOP KB-001).",
        "Run the UPDATE below – scoped by username AND is_active = true, one row only.",
        "Ask the user to log in with a temporary password / self-service reset.",
        "Record the unlock in the ticket (who, when, how identity was verified).",
      ],
      sql: "UPDATE app_users\nSET is_locked = false, failed_login_attempts = 0, locked_at = NULL\nWHERE username = 'mchen.frontdesk' AND is_active = true;",
      buttonLabel: "Apply fix: unlock mchen.frontdesk",
      caution: "Never run an UPDATE without a WHERE clause. Check 'rows affected = 1'.",
    },
    verify: [
      {
        label: "Account is unlocked",
        sql: "SELECT username, is_active, is_locked, failed_login_attempts FROM app_users WHERE username = 'mchen.frontdesk';",
      },
    ],
    escalation: {
      team: "L2 – Identity & Access (IAM)",
      reason: "Account is disabled (is_active = false) or keeps re-locking",
      attempted: ["Verified identity", "Checked is_locked / is_active / role flags", "Reproduced 403 via API"],
      evidence: ["api_logs 401→403 pattern", "app_users row (screenshot or query output)"],
      ask: "Please investigate why the account re-locks / confirm whether the disabled account may be re-enabled.",
    },
    resolution:
      "Account unlocked after identity verification; counter reset; user logged in successfully. No role change was needed. KB-001 followed.",
  },

  102: {
    id: 102,
    userReport:
      'Jay Patel (Billing): "Our nightly claim submission keeps failing for a handful of claims. The error says DUPLICATE_CLAIM or APPOINTMENT_NOT_FOUND and the batch stops."',
    impact: "Claims are not reaching the insurer → delayed reimbursement. No patient-facing impact. Workaround: skip the bad rows manually.",
    expectedOutcome: "Resolve at L1 + escalate defect to L2",
    triage: [
      "Read the exact API error codes in api_logs (409 DUPLICATE_CLAIM / 422 APPOINTMENT_NOT_FOUND).",
      "Write a diagnostic query to isolate the bad rows – never eyeball a table with 800 rows.",
      "Duplicates: GROUP BY the business key and HAVING COUNT(*) > 1.",
      "Orphans: LEFT JOIN to the parent table and keep rows where the parent is NULL.",
      "Decide the safe action: a clear exact duplicate can be VOIDed (never DELETEd). Orphans need data owner / L2 to re-link.",
    ],
    diagnostics: [
      {
        label: "1 · Error trail from the submission API",
        sql: "SELECT logged_at, status_code, error_code, message\nFROM api_logs\nWHERE endpoint = '/api/claims/submit'\nORDER BY logged_at DESC;",
      },
      {
        label: "2 · Duplicate claims (GROUP BY … HAVING COUNT(*) > 1)",
        sql: "SELECT claim_number, patient_id, appointment_id,\n       COUNT(*)       AS copies,\n       MIN(claim_id)  AS keep_claim_id,\n       MAX(claim_id)  AS duplicate_claim_id\nFROM insurance_claims\nWHERE status <> 'VOID'\nGROUP BY claim_number, patient_id, appointment_id\nHAVING COUNT(*) > 1;",
        note: "Keep the oldest row; the newest copy is the one to void.",
      },
      {
        label: "3 · Duplicate rows side by side (JOIN to patients)",
        sql: "SELECT c.claim_id, c.claim_number, p.mrn, p.last_name, c.amount_billed, c.status, c.created_at\nFROM insurance_claims c\nJOIN patients p ON p.patient_id = c.patient_id\nWHERE c.claim_number = 'CLM-HC-0004'\nORDER BY c.claim_id;",
      },
      {
        label: "4 · Orphan claims (LEFT JOIN … IS NULL)",
        sql: "SELECT c.claim_id, c.claim_number, c.patient_id, c.appointment_id, c.status, c.denial_reason\nFROM insurance_claims c\nLEFT JOIN appointments a ON a.appointment_id = c.appointment_id\nWHERE a.appointment_id IS NULL;",
        note: "appointment_id = 99999 (does not exist) and NULL (never linked). There is no FK on this column – that's the underlying defect.",
      },
    ],
    rootCause:
      "(a) CLM-HC-0004 was inserted twice 3 minutes apart (double-click / retry – no UNIQUE constraint on claim_number). (b) Two claims reference a missing/NULL appointment because insurance_claims.appointment_id has no foreign key.",
    fix: {
      summary: "VOID the duplicate (newest copy) so the batch can proceed. Do NOT delete rows. Orphans are handed to L2 with the query output.",
      steps: [
        "Confirm both rows are identical (amount, patient, appointment) – query 3.",
        "Void only the higher claim_id and record the reason in denial_reason.",
        "Re-run the duplicate query – it must return 0 rows.",
        "Escalate the orphan claims + missing UNIQUE/FK constraints to L2 (see template).",
      ],
      sql: "UPDATE insurance_claims\nSET status = 'VOID', denial_reason = 'Duplicate of claim_id ' || (\n      SELECT MIN(claim_id) FROM insurance_claims WHERE claim_number = 'CLM-HC-0004')\nWHERE claim_id = (SELECT MAX(claim_id) FROM insurance_claims WHERE claim_number = 'CLM-HC-0004')\n  AND status = 'SUBMITTED';",
      buttonLabel: "Apply fix: void duplicate CLM-HC-0004",
      caution: "Soft-void keeps the audit trail. Hard deletes of financial records are not an L1 action.",
    },
    verify: [
      {
        label: "No duplicates remain",
        sql: "SELECT claim_number, COUNT(*) AS copies\nFROM insurance_claims\nWHERE status <> 'VOID'\nGROUP BY claim_number\nHAVING COUNT(*) > 1;",
        note: "Expect 0 rows.",
      },
      {
        label: "Voided row",
        sql: "SELECT claim_id, claim_number, status, denial_reason FROM insurance_claims WHERE claim_number = 'CLM-HC-0004' ORDER BY claim_id;",
      },
    ],
    escalation: {
      team: "L2 – Application / Database Support",
      reason: "Orphan claims need re-linking by someone with data-owner approval; schema constraints are missing",
      attempted: ["Isolated duplicates with GROUP BY/HAVING", "Isolated orphans with LEFT JOIN", "Voided the exact duplicate (claim_id MAX)"],
      evidence: ["Output of orphan query (2 rows: claim_id for CLM-HC-0005, CLM-HC-0009)", "api_logs 409/422 entries"],
      ask: "Re-link the 2 orphan claims to the correct appointments, and add UNIQUE(claim_number) + FOREIGN KEY(appointment_id) so this cannot recur.",
    },
    resolution:
      "Duplicate CLM-HC-0004 voided (soft). Orphans CLM-HC-0005 and CLM-HC-0009 documented and handed to L2 with SQL evidence. Billing batch re-run succeeded for all valid claims.",
  },

  103: {
    id: 103,
    userReport:
      'Thanh Nguyen (Front Desk): "Searching a patient by last name + date of birth just spins and then shows a gateway timeout. Colleagues see the same thing."',
    impact: "Check-in is slow for all front-desk users; workaround = search by MRN (fast).",
    expectedOutcome: "Escalate to L2",
    triage: [
      "Reproduce: confirm the search endpoint is slow, not just one user's laptop (check api_logs for 504 + high latency_ms from several users).",
      "Check basic health first: other endpoints fast? Then it's query-specific, not a platform outage.",
      "Capture the SQL the screen runs (last_name + date_of_birth filter).",
      "Run EXPLAIN ANALYZE – look for 'Seq Scan' and 'Rows Removed by Filter'.",
      "List the table's indexes. No index on the filter columns → missing-index root cause.",
      "L1 does NOT create indexes on production – escalate to DBA/L2 with the plan output.",
    ],
    diagnostics: [
      {
        label: "1 · Latency / timeout evidence",
        sql: "SELECT logged_at, status_code, username, latency_ms, error_code\nFROM api_logs\nWHERE endpoint = '/api/patients/search'\nORDER BY logged_at DESC\nLIMIT 10;",
        note: "Multiple users, 8-30 s latency, 504 gateway timeouts → systemic, not a single client.",
      },
      {
        label: "2 · The slow query",
        sql: "SELECT patient_id, mrn, first_name, last_name, date_of_birth\nFROM patients\nWHERE last_name = 'Okafor' AND date_of_birth = DATE '1984-03-12';",
      },
      {
        label: "3 · Execution plan (before)",
        sql: "EXPLAIN (ANALYZE, BUFFERS)\nSELECT patient_id, mrn, first_name, last_name, date_of_birth\nFROM patients\nWHERE last_name = 'Okafor' AND date_of_birth = DATE '1984-03-12';",
        note: "Look for 'Seq Scan on patients' and a large 'Rows Removed by Filter' – every row of the table is read for each search.",
      },
      {
        label: "4 · Existing indexes on patients",
        sql: "SELECT indexname, indexdef FROM pg_indexes WHERE tablename = 'patients';",
        note: "Only the primary key and the MRN unique index exist. Nothing on last_name / date_of_birth.",
      },
    ],
    rootCause:
      "patients has ~200k rows (millions in production) and no index covering (last_name, date_of_birth), so every search is a full sequential scan.",
    fix: {
      summary: "DBA/L2 adds a composite B-tree index. The lab button simulates that change so you can compare before/after plans.",
      steps: [
        "Escalate to L2/DBA with the EXPLAIN ANALYZE output (L1 does not run DDL on production).",
        "L2 runs CREATE INDEX (CONCURRENTLY in production, off-peak or with approval) and ANALYZE.",
        "L1 re-runs the EXPLAIN and the user's search to verify.",
        "Close with the before/after timings in the ticket.",
      ],
      sql: "CREATE INDEX idx_patients_last_name_dob ON patients (last_name, date_of_birth);\nANALYZE patients;",
      buttonLabel: "Simulate L2/DBA fix: create index",
      caution: "Production note: use CREATE INDEX CONCURRENTLY to avoid blocking writes. Use 'Reset lab' on the dashboard to undo the index.",
    },
    verify: [
      {
        label: "Execution plan (after) – expect Index Scan",
        sql: "EXPLAIN (ANALYZE, BUFFERS)\nSELECT patient_id, mrn, first_name, last_name, date_of_birth\nFROM patients\nWHERE last_name = 'Okafor' AND date_of_birth = DATE '1984-03-12';",
        note: "'Index Scan using idx_patients_last_name_dob' and execution time drops from tens of ms to < 1 ms.",
      },
    ],
    escalation: {
      team: "L2 – Database / Platform",
      reason: "Performance defect requiring a schema change (DDL) on a production table",
      attempted: ["Confirmed multi-user impact via api_logs", "Captured query + EXPLAIN ANALYZE (Seq Scan)", "Verified no index on (last_name, date_of_birth)", "Confirmed workaround: search by MRN"],
      evidence: ["EXPLAIN (ANALYZE, BUFFERS) output", "pg_indexes listing for patients", "api_logs latency/504 rows"],
      ask: "Please add a composite index on patients(last_name, date_of_birth) (CONCURRENTLY) and confirm search latency < 500 ms.",
    },
    resolution:
      "Missing composite index identified via EXPLAIN ANALYZE (Seq Scan, ~200k rows filtered). Escalated to L2/DBA; index created; search now uses Index Scan (< 1 ms). Workaround (MRN search) communicated meanwhile.",
  },

  104: {
    id: 104,
    userReport:
      'Service Desk: "Multiple clinics report the BrightCare portal shows \'502 Bad Gateway\'. Some users saw \'500 Internal Server Error\' just before."',
    impact: "Portal fully unavailable for all sites. Patient scheduling and billing stopped. Highest severity.",
    expectedOutcome: "Escalate to L2",
    triage: [
      "Confirm scope: is it everyone or one site? (Check from your own machine + ask 2 users.)",
      "Layer 1 – DNS: nslookup the portal hostname. Does it resolve to the expected IP?",
      "Layer 2 – Network/port: is the port listening and reachable? (ss -tlnp, curl -I, docker port)",
      "Layer 3 – Containers: docker ps -a. Is the reverse proxy up? Is the API container Up, Restarting or Exited?",
      "Layer 4 – Logs: docker logs for the failing container; nginx error log for 502 reason.",
      "SOP allows ONE safe container restart. If it crash-loops again → stop, page L2 on-call immediately (P1).",
    ],
    diagnostics: [
      {
        label: "1 · 5xx errors from the application log",
        sql: "SELECT logged_at, endpoint, status_code, error_code, message\nFROM api_logs\nWHERE status_code IN (500, 502)\nORDER BY logged_at DESC;",
        note: "A 500 mentioning ECONNREFUSED hc-db:5432 appears first, then 502s once the API container is gone.",
      },
      {
        label: "2 · 5xx volume (impact sizing)",
        sql: "SELECT status_code, COUNT(*) AS hits, MIN(logged_at) AS first_seen, MAX(logged_at) AS last_seen\nFROM api_logs\nWHERE status_code >= 500\nGROUP BY status_code\nORDER BY status_code;",
      },
    ],
    evidence: [
      {
        title: "Step 1 – DNS resolution (is the name correct?)",
        body: `$ nslookup portal.brightcare.example
Server:         10.20.0.2
Address:        10.20.0.2#53

Name:   portal.brightcare.example
Address: 10.20.1.10        <-- expected load balancer IP  ✔  DNS is fine`,
      },
      {
        title: "Step 2 – HTTP check from the client side",
        body: `$ curl -I https://portal.brightcare.example/portal
HTTP/1.1 502 Bad Gateway
Server: nginx/1.25.3
Content-Type: text/html
Connection: keep-alive

→ Reverse proxy (nginx) is answering, so DNS + network + port 443 are OK.
→ The failure is BEHIND nginx (upstream).`,
      },
      {
        title: "Step 3 – Port binding on the host",
        body: `$ ss -tlnp | grep -E ':80 |:443 |:3000 '
LISTEN 0 511  0.0.0.0:80    0.0.0.0:*  users:(("docker-proxy",pid=2211,fd=4))
LISTEN 0 511  0.0.0.0:443   0.0.0.0:*  users:(("docker-proxy",pid=2230,fd=4))
                                         ^ nothing listening on :3000 on the host (api is internal-only)

$ docker port hc-nginx
80/tcp  -> 0.0.0.0:80
443/tcp -> 0.0.0.0:443`,
      },
      {
        title: "Step 4 – Container status",
        body: `$ docker ps -a --format "table {{.Names}}\\t{{.Status}}\\t{{.Ports}}"
NAMES      STATUS                         PORTS
hc-nginx   Up 3 hours                     0.0.0.0:80->80/tcp, 0.0.0.0:443->443/tcp
hc-api     Restarting (1) 9 seconds ago
hc-db      Up 3 hours (healthy)           5432/tcp

→ hc-api is crash-looping. That is the 502 source.`,
      },
      {
        title: "Step 5 – Logs (root cause)",
        body: `$ docker logs --tail 6 hc-api
> hc-api@2.4.1 start
> node server.js
Error: connect ECONNREFUSED 127.0.0.1:5432
    at TCPConnectWrapper.afterConnect (node:net:1595:16)
DATABASE_URL=postgres://app:****@localhost:5432/brightcare   <-- host should be 'hc-db'

$ docker logs --tail 3 hc-nginx
2025/03/14 08:41:07 [error] 29#29: *418 connect() failed (111: Connection refused)
  while connecting to upstream, upstream: "http://172.19.0.3:3000/portal"
2025/03/14 08:41:09 [error] 29#29: *419 connect() failed (111: Connection refused) ...`,
      },
      {
        title: "Step 6 – Container-to-container DNS (inside the network)",
        body: `$ docker exec hc-nginx nslookup hc-db
Name:   hc-db
Address: 172.19.0.2        ✔ service name resolves

$ docker exec hc-nginx nslookup localhost
Address: 127.0.0.1         ✖ 'localhost' inside hc-api is the API container itself, not the DB`,
      },
      {
        title: "Step 7 – Allowed L1 action (one restart) and result",
        body: `$ docker restart hc-api
hc-api
$ docker ps --filter name=hc-api --format "{{.Status}}"
Restarting (1) 4 seconds ago     <-- still failing: configuration problem, not a transient crash

→ STOP. Do not edit compose files / secrets on production at L1.
→ Escalate P1 to L2 on-call with the evidence above.`,
      },
    ],
    rootCause:
      "A config change set the API's DATABASE_URL host to 'localhost' instead of the Docker service name 'hc-db'. The API container crash-loops (ECONNREFUSED), so nginx cannot reach the upstream and returns 502.",
    fix: {
      summary: "L2 corrects DATABASE_URL (host = hc-db) and recreates the API container. L1 verifies recovery and communicates to users.",
      steps: [
        "L1: post a status update to affected sites (portal down – investigating, ETA to follow).",
        "L1: escalate to L2 on-call with timeline, commands run and log excerpts (template below).",
        "L2: fix env var → docker compose up -d --force-recreate hc-api.",
        "L1: verify – curl -I returns 200, docker ps shows Up (healthy), api_logs shows 200s again.",
        "L1: send 'service restored' notice, document RCA, close the ticket.",
      ],
      caution: "No SQL fix here – infrastructure incident. Use the 'Escalate to L2' action in the sidebar.",
    },
    verify: [
      {
        label: "Recovery check – traffic should show 2xx again after the fix",
        sql: "SELECT date_trunc('hour', logged_at) AS hour, COUNT(*) FILTER (WHERE status_code < 400) AS ok, COUNT(*) FILTER (WHERE status_code >= 500) AS errors_5xx\nFROM api_logs\nGROUP BY 1\nORDER BY 1 DESC\nLIMIT 6;",
      },
    ],
    escalation: {
      team: "L2 – Platform / DevOps (on-call)",
      reason: "P1 outage; container crash-loop caused by configuration, beyond L1 permissions",
      attempted: [
        "nslookup portal host → resolves correctly",
        "curl -I → 502 from nginx (proxy is up)",
        "docker ps -a → hc-api Restarting (1)",
        "docker logs hc-api → ECONNREFUSED 127.0.0.1:5432 (DATABASE_URL host = localhost)",
        "One safe restart of hc-api → still crash-looping",
      ],
      evidence: ["docker ps -a output", "docker logs hc-api (last 20 lines)", "nginx error log lines", "api_logs 500/502 timeline"],
      ask: "Please correct DATABASE_URL to use host hc-db, recreate hc-api and confirm health. Page the on-call if not acknowledged within 15 minutes (P1 response SLA).",
    },
    resolution:
      "Escalated to L2 within SLA. L2 corrected DATABASE_URL host (localhost → hc-db) and recreated hc-api. Portal returned HTTP 200, api_logs shows 2xx traffic. RCA + KB-004 updated.",
  },

  105: {
    id: 105,
    userReport:
      'Thanh Nguyen (Front Desk): "When I book a follow-up for 03/14/2025 09:30 the system says Bad Request (400). I can\'t create the appointment."',
    impact: "One user, workaround exists (use the ISO format / date picker). Low urgency but it will happen again to other users.",
    expectedOutcome: "Resolve at L1 + escalate defect to L2",
    triage: [
      "Get the exact request: endpoint, JSON payload, timestamp, username (ask for the browser Network tab / HAR or reproduce with Postman).",
      "Reproduce with cURL or the API console below. Read the error body – it names the field and the expected format.",
      "Compare: valid ISO 8601 payload succeeds, locale-format payload fails → data validation, not an outage.",
      "Check api_logs for the same error code to see how many users are affected.",
      "Give the user the workaround, then escalate the UX/validation defect to L2/Dev with logs.",
    ],
    diagnostics: [
      {
        label: "1 · How often does INVALID_DATE_FORMAT occur?",
        sql: "SELECT error_code, username, COUNT(*) AS hits, MAX(logged_at) AS last_seen\nFROM api_logs\nWHERE status_code = 400\nGROUP BY error_code, username\nORDER BY hits DESC;",
      },
      {
        label: "2 · Full 400 messages",
        sql: "SELECT logged_at, endpoint, username, message\nFROM api_logs\nWHERE status_code = 400\nORDER BY logged_at DESC;",
      },
    ],
    api: [
      {
        label: "❌ Bad date format (reproduces the 400)",
        method: "POST",
        url: "/api/lab/appointments",
        body: JSON.stringify(
          { patient_id: 3, provider_name: "Dr. Hassan", scheduled_at: "03/14/2025 09:30", reason: "Follow-up" },
          null,
          2,
        ),
        hint: "Expect HTTP 400 INVALID_DATE_FORMAT.",
      },
      {
        label: "✅ Same request with ISO 8601 date",
        method: "POST",
        url: "/api/lab/appointments",
        body: JSON.stringify(
          { patient_id: 3, provider_name: "Dr. Hassan", scheduled_at: "2025-03-14T09:30:00Z", reason: "Follow-up" },
          null,
          2,
        ),
        hint: "Expect HTTP 200 (validated, not persisted in the lab).",
      },
      {
        label: "❌ Malformed JSON (trailing comma)",
        method: "POST",
        url: "/api/lab/appointments",
        body: '{ "patient_id": 3, "provider_name": "Dr. Hassan", "scheduled_at": "2025-03-14T09:30:00Z", }',
        hint: "Expect HTTP 400 INVALID_JSON – a different 400.",
      },
      {
        label: "❌ Unknown patient (404)",
        method: "POST",
        url: "/api/lab/appointments",
        body: JSON.stringify(
          { patient_id: 987654321, provider_name: "Dr. Hassan", scheduled_at: "2025-03-14T09:30:00Z" },
          null,
          2,
        ),
        hint: "Expect HTTP 404 PATIENT_NOT_FOUND – validation passes, business rule fails.",
      },
    ],
    evidence: [
      {
        title: "cURL reproduction (copy into a terminal)",
        body: `$ curl -i -X POST http://localhost:3000/api/lab/appointments \\
    -H "Content-Type: application/json" \\
    -d '{"patient_id":3,"provider_name":"Dr. Hassan","scheduled_at":"03/14/2025 09:30","reason":"Follow-up"}'

HTTP/1.1 400 Bad Request
content-type: application/json

{
  "error": "INVALID_DATE_FORMAT",
  "field": "scheduled_at",
  "message": "scheduled_at must be ISO 8601 (YYYY-MM-DDTHH:mm:ssZ)",
  "received": "03/14/2025 09:30",
  "correlation_id": "..."
}`,
      },
    ],
    rootCause:
      "The scheduling form (older browser locale setting) posts the date as MM/DD/YYYY HH:mm, but the API contract requires ISO 8601. The API is behaving correctly; the front-end should format/validate the date before sending.",
    fix: {
      summary: "Immediate workaround for the user: use the date picker (sends ISO 8601). Product defect is escalated to L2/Dev with the payload and logs.",
      steps: [
        "Ask the user to select the date via the calendar widget instead of typing it.",
        "Re-test with the ISO payload – confirm 200.",
        "Raise a defect for L2/Dev: client must send ISO 8601 and display a friendly error.",
        "Link the defect to this ticket and add the KB article to the user comms.",
      ],
      caution: "No data change is needed – nothing to fix in the database.",
    },
    verify: [
      {
        label: "Check no new 400s after the workaround (re-run after user retries)",
        sql: "SELECT COUNT(*) AS bad_requests_last_24h FROM api_logs WHERE status_code = 400 AND logged_at > now() - interval '24 hours';",
      },
    ],
    escalation: {
      team: "L2 – Application Support / Development",
      reason: "Front-end sends non-ISO dates; API error is correct but user-unfriendly (functional defect)",
      attempted: [
        "Reproduced with cURL / API console (HTTP 400 INVALID_DATE_FORMAT)",
        "Confirmed ISO 8601 payload returns 200",
        "Gave user the date-picker workaround",
      ],
      evidence: ["Request payload + response body (above)", "api_logs rows with error_code = INVALID_DATE_FORMAT", "Browser + OS + app version of the user"],
      ask: "Please fix the scheduling form to serialise dates as ISO 8601 and surface a friendly validation message. Severity: low (workaround available).",
    },
    resolution:
      "Reproduced HTTP 400 – date sent as MM/DD/YYYY. Workaround provided (date picker), appointment created. Defect logged with payload, response and logs and escalated to L2/Dev. KB-005 referenced.",
  },

  106: {
    id: 106,
    userReport:
      'Dr. Hassan: "My schedule shows two patients at 17:00 tomorrow. Which one is correct? I can\'t see both at once."',
    impact: "Clinical scheduling conflict: one patient will wait or be turned away. Needs same-day resolution.",
    expectedOutcome: "Resolve at L1",
    triage: [
      "Ask for the provider name + date/time so you can isolate the exact slot.",
      "Find all (provider, slot) pairs with more than one SCHEDULED appointment.",
      "Identify who booked each and when (created_by / created_at) – first booking usually wins.",
      "Do not cancel any patient yourself – the front desk / provider decides who moves.",
      "Move the later booking only after the front desk confirms with the patient.",
    ],
    diagnostics: [
      {
        label: "1 · All double-booked slots",
        sql: "SELECT provider_name, scheduled_at, COUNT(*) AS bookings,\n       string_agg(appointment_id::text, ', ' ORDER BY appointment_id) AS appointment_ids\nFROM appointments\nWHERE status = 'SCHEDULED'\nGROUP BY provider_name, scheduled_at\nHAVING COUNT(*) > 1;",
      },
      {
        label: "2 · Who is in the conflicting slot?",
        sql: "SELECT a.appointment_id, p.mrn, p.first_name, p.last_name, a.provider_name, a.scheduled_at, a.reason, u.username AS booked_by, a.created_at\nFROM appointments a\nJOIN patients p ON p.patient_id = a.patient_id\nLEFT JOIN app_users u ON u.user_id = a.created_by\nWHERE a.provider_name = 'Dr. Hassan' AND a.status = 'SCHEDULED'\n  AND a.scheduled_at = (SELECT scheduled_at FROM appointments WHERE appointment_id = 12)\nORDER BY a.created_at, a.appointment_id;",
      },
      {
        label: "3 · Dr. Hassan's free slots around that time",
        sql: "SELECT scheduled_at, status\nFROM appointments\nWHERE provider_name = 'Dr. Hassan'\n  AND scheduled_at::date = (SELECT scheduled_at::date FROM appointments WHERE appointment_id = 12)\nORDER BY scheduled_at;",
        note: "Only the double-booked slot is occupied – 17:30 is free.",
      },
    ],
    rootCause:
      "Two front-desk users booked the same provider/time within seconds of each other. There is no unique constraint on (provider_name, scheduled_at) for active appointments, so both inserts succeeded.",
    fix: {
      summary: "After the front desk confirms with the patient, move the later booking to the next free slot (+30 min). Recommend a partial UNIQUE index to L2 to prevent a repeat.",
      steps: [
        "Call the front desk and agree which patient moves (default: the later booking).",
        "Run the scoped UPDATE (one row, by appointment_id).",
        "Notify the patient via the standard reschedule template.",
        "Log a prevention suggestion: UNIQUE (provider_name, scheduled_at) WHERE status = 'SCHEDULED'.",
      ],
      sql: "UPDATE appointments\nSET scheduled_at = scheduled_at + interval '30 minutes'\nWHERE appointment_id = 13 AND status = 'SCHEDULED';",
      buttonLabel: "Apply fix: move appointment 13 by +30 min",
      caution: "Only after the front desk has confirmed with the patient. Never cancel clinical appointments without approval.",
    },
    verify: [
      {
        label: "No double bookings remain",
        sql: "SELECT provider_name, scheduled_at, COUNT(*)\nFROM appointments\nWHERE status = 'SCHEDULED'\nGROUP BY provider_name, scheduled_at\nHAVING COUNT(*) > 1;",
        note: "Expect 0 rows.",
      },
    ],
    escalation: {
      team: "L2 – Application Support",
      reason: "Recurring double bookings → missing concurrency constraint",
      attempted: ["Isolated conflicting slot with GROUP BY/HAVING", "Confirmed with front desk", "Moved the later booking"],
      evidence: ["Query output of double-booked slots", "created_at timestamps (seconds apart)"],
      ask: "Please add a partial UNIQUE index on appointments(provider_name, scheduled_at) WHERE status = 'SCHEDULED' and a friendly 409 in the booking UI.",
    },
    resolution:
      "Double booking (appointments 12 & 13) isolated with GROUP BY/HAVING; later booking moved +30 min after front-desk confirmation; verification query returns 0 rows. Prevention suggestion raised to L2.",
  },

  107: {
    id: 107,
    userReport:
      'Jay Patel (Billing manager): "Can you give me a list of every claim that has been PENDING for over 30 days? Finance is asking."',
    impact: "No outage. Reporting request that also uncovers claims never submitted (cash-flow risk).",
    expectedOutcome: "Resolve at L1",
    triage: [
      "Clarify the definition with the requester: status = PENDING and age > 30 days since created_at.",
      "Write the aging query with a JOIN to patients (MRN/last name only – minimum necessary PHI).",
      "Share the report through the approved channel only (never paste patient data in chat or email).",
      "Ask whether the manager wants the claims re-queued; bulk re-queue needs their written approval.",
    ],
    diagnostics: [
      {
        label: "1 · Aging report – PENDING > 30 days",
        sql: "SELECT c.claim_number, p.mrn, p.last_name, c.amount_billed,\n       c.created_at::date AS created,\n       CURRENT_DATE - c.created_at::date AS age_days\nFROM insurance_claims c\nJOIN patients p ON p.patient_id = c.patient_id\nWHERE c.status = 'PENDING'\n  AND c.created_at < now() - interval '30 days'\nORDER BY age_days DESC;",
      },
      {
        label: "2 · Claim status summary (for the manager)",
        sql: "SELECT status, COUNT(*) AS claims, SUM(amount_billed) AS total_billed\nFROM insurance_claims\nGROUP BY status\nORDER BY claims DESC;",
      },
      {
        label: "3 · Are the pending claims linked to a completed visit?",
        sql: "SELECT c.claim_number, a.status AS appointment_status, a.scheduled_at\nFROM insurance_claims c\nLEFT JOIN appointments a ON a.appointment_id = c.appointment_id\nWHERE c.status = 'PENDING'\nORDER BY a.scheduled_at;",
        note: "All three old claims belong to COMPLETED visits, so they are safe to re-queue.",
      },
    ],
    rootCause:
      "The nightly submission job skipped these claims (they never moved from PENDING to SUBMITTED). Likely caused by the earlier batch failure – see Ticket #102.",
    fix: {
      summary: "Provide the report. With the billing manager's approval, re-queue the 3 aged claims (set to SUBMITTED) so the next batch sends them.",
      steps: [
        "Export the aging report and send via the approved secure channel.",
        "Get the manager's approval to re-queue.",
        "Run the scoped UPDATE (only PENDING, > 30 days, completed visits).",
        "Re-run the aging report: only the < 30-day claim should remain.",
      ],
      sql: "UPDATE insurance_claims\nSET status = 'SUBMITTED', submitted_at = now()\nWHERE status = 'PENDING'\n  AND created_at < now() - interval '30 days'\n  AND appointment_id IN (SELECT appointment_id FROM appointments WHERE status = 'COMPLETED');",
      buttonLabel: "Apply fix: re-queue aged pending claims",
      caution: "Bulk updates need written approval from the data owner. Always run the matching SELECT first.",
    },
    verify: [
      {
        label: "Aging report after re-queue (expect 0 rows)",
        sql: "SELECT claim_number, status, created_at FROM insurance_claims WHERE status = 'PENDING' AND created_at < now() - interval '30 days';",
      },
    ],
    escalation: {
      team: "L2 – Billing Application Support",
      reason: "Claims keep returning to PENDING / nightly job is not submitting them",
      attempted: ["Produced aging report", "Re-queued with approval", "Checked related duplicate/orphan issues (#102)"],
      evidence: ["Aging report output", "Approval email reference"],
      ask: "Please check the nightly claim-submission job logs for skipped claims and fix the underlying cause.",
    },
    resolution:
      "Aging report delivered via secure channel. Billing manager approved re-queue; 3 claims set to SUBMITTED. Related root cause (failed batch, #102) noted.",
  },
};

export function buildEscalationTemplate(
  t: { ticket_id: number; title: string; priority: string; reported_by: string },
  c: TicketContent,
): string {
  return `ESCALATION TO ${c.escalation.team.toUpperCase()}
================================================
Ticket   : #${t.ticket_id}  [${t.priority}]
Title    : ${t.title}
Reporter : ${t.reported_by}

WHY ESCALATING
${c.escalation.reason}

IMPACT
${c.impact}

STEPS ALREADY PERFORMED BY L1
${c.escalation.attempted.map((s, i) => `${i + 1}. ${s}`).join("\n")}

ATTACHED EVIDENCE
${c.escalation.evidence.map((s) => `- ${s}`).join("\n")}

ROOT CAUSE (L1 hypothesis)
${c.rootCause}

REQUEST TO L2
${c.escalation.ask}

WORKAROUND GIVEN TO USER
See ticket notes.`;
}
