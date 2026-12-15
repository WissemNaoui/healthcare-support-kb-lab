---
id: KB-005
title: API 400 errors, date-format validation & how to escalate to L2
category: API / Data Validation
related_tickets: 105, 106
audience: L1 Support Agent
summary: Reproduce HTTP 400 errors with cURL/Postman, diagnose JSON & date-format problems, and write a clean L2 escalation.
---

# KB-005 · API 400 errors, date-format validation & how to escalate to L2

## 1. HTTP status cheat sheet

| Code | Meaning | Typical lab error |
|---|---|---|
| **400** | Request is malformed / fails validation | `INVALID_JSON`, `INVALID_DATE_FORMAT`, `MISSING_FIELDS` |
| 401 | Not authenticated | `INVALID_CREDENTIALS` |
| 403 | Authenticated but not allowed | `ACCOUNT_LOCKED`, `FORBIDDEN_ROLE` |
| 404 | Resource does not exist | `PATIENT_NOT_FOUND` |
| 409 | Conflict with current state | `SLOT_CONFLICT`, `DUPLICATE_CLAIM` |
| 422 | Valid syntax but business rule failed | `APPOINTMENT_NOT_FOUND` |
| 500 | Server bug / dependency down | `INTERNAL_ERROR` |
| 502 / 504 | Proxy cannot reach / wait for upstream | see KB-004 / KB-003 |

## 2. Reproduce the request (Postman or cURL)

```bash
curl -i -X POST http://localhost:3000/api/lab/appointments \
  -H "Content-Type: application/json" \
  -d '{"patient_id":3,"provider_name":"Dr. Hassan","scheduled_at":"03/14/2025 09:30"}'
```

Always capture: **URL, method, headers, JSON body, response status + body, timestamp, username, correlation_id.**

## 3. Diagnose

1. **Is the JSON valid?** Trailing commas, single quotes, missing braces → `INVALID_JSON`. Paste into a JSON validator.
2. **Read the error body** – it names the `field` and what was `received`.
3. **Dates must be ISO 8601:** `2025-03-14T09:30:00Z` (not `03/14/2025 09:30` and not `14.03.2025`).
4. **Compare a good vs a bad request** – change one thing at a time.
5. **Count the impact** in the logs:

```sql
SELECT error_code, username, COUNT(*) AS hits, MAX(logged_at) AS last_seen
FROM api_logs
WHERE status_code = 400
GROUP BY error_code, username ORDER BY hits DESC;
```

## 4. Fix at L1

- Give the user the **workaround** (date picker, correct format) and confirm the request succeeds (HTTP 200).
- Do **not** edit database rows to "make it work".
- If the **API is correct but the UI sends the wrong format**, that is a product defect → escalate (even if the user is unblocked).

## 5. Double bookings (409 / data conflicts)

```sql
SELECT provider_name, scheduled_at, COUNT(*)
FROM appointments WHERE status = 'SCHEDULED'
GROUP BY provider_name, scheduled_at HAVING COUNT(*) > 1;
```

Move the **later** booking only after the front desk confirms with the patient; never cancel clinical appointments yourself.

## 6. L2 escalation template

```
ESCALATION TO L2 – <team>
Ticket   : #<id> [P<n>]            Reporter: <name>
Summary  : <one sentence>
Impact   : <who / how many / workaround?>
Reproduce: <cURL command or Postman collection link>
Expected : <what should happen>        Actual: <HTTP code + body>
Evidence : <log lines, api_logs rows, screenshots, correlation_id>
L1 done  : 1) … 2) … 3) …
Hypothesis: <short root-cause guess>
Request  : <exact ask: fix, hotfix, config change, data correction>
Severity : <priority + why>
```

**Good escalations** are reproducible, evidence-backed, scoped and say exactly what is being asked.
**Bad escalations** say "it doesn't work".

## 7. When to escalate

| Situation | Escalate? |
|---|---|
| User error, fixed with guidance | No – close with KB link |
| Reproducible defect in UI/API | **Yes – L2/Dev** |
| Needs DDL, config, code, or data-owner approval | **Yes** |
| P1/P2 and L1 steps exhausted or SLA at risk (> 75 % used) | **Yes** |
