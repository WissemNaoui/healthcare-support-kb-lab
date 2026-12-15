---
id: KB-002
title: Claim submission failing – duplicate & orphan claims
category: Billing / Data
related_tickets: 102, 107
audience: L1 Support Agent
summary: Isolate duplicate and orphan insurance claims with GROUP BY / HAVING and LEFT JOIN, void safely, and escalate what L1 must not change.
---

# KB-002 · Claim submission failing – duplicate & orphan claims

**Symptoms:** nightly claim batch stops; API returns `409 DUPLICATE_CLAIM` or `422 APPOINTMENT_NOT_FOUND / APPOINTMENT_REQUIRED`.

## 1. Understand the data model

```
patients 1───* appointments
patients 1───* insurance_claims *───0..1 appointments   (appointment_id has NO foreign key → orphans possible)
```

A claim must belong to **one patient** and **one existing appointment**, and `claim_number` should be unique (but is not enforced by the database).

## 2. Verify – isolate the bad rows

**Read the error first**

```sql
SELECT logged_at, status_code, error_code, message
FROM api_logs WHERE endpoint = '/api/claims/submit' ORDER BY logged_at DESC;
```

**Duplicates – GROUP BY … HAVING COUNT(\*) > 1**

```sql
SELECT claim_number, patient_id, appointment_id,
       COUNT(*) AS copies, MIN(claim_id) AS keep_claim_id, MAX(claim_id) AS duplicate_claim_id
FROM insurance_claims
WHERE status <> 'VOID'
GROUP BY claim_number, patient_id, appointment_id
HAVING COUNT(*) > 1;
```

**Orphans – LEFT JOIN … IS NULL**

```sql
SELECT c.claim_id, c.claim_number, c.appointment_id, c.status
FROM insurance_claims c
LEFT JOIN appointments a ON a.appointment_id = c.appointment_id
WHERE a.appointment_id IS NULL;
```

Compare duplicate rows side by side (`JOIN patients`) and confirm **amount, patient and appointment are identical** before acting.

## 3. Fix (what L1 may do)

| Situation | L1 action |
|---|---|
| Exact duplicate (same number, patient, appointment, amount) | **Void** the newest copy (soft-void) |
| Orphan (missing / non-existent appointment) | **Do not edit** – hand over to L2 with the query output |
| Duplicate with *different* amounts | Do not touch – billing manager decision |

```sql
UPDATE insurance_claims
SET status = 'VOID', denial_reason = 'Duplicate of claim_id <keep_id>'
WHERE claim_id = <duplicate_claim_id> AND status = 'SUBMITTED';   -- expect: UPDATE 1
```

Rules: **never `DELETE` financial records**, always change by primary key, always take the `SELECT` output as evidence first.

## 4. Verify the fix

- Re-run the duplicates query → **0 rows**.
- Ask billing to re-run the batch → no `409` in `api_logs`.

## 5. Escalate to L2 (Application / DB Support) when

- Any orphan claims exist (L2 re-links using data-owner approval).
- Duplicates reappear (missing `UNIQUE(claim_number)`; likely double-submit bug).
- More than ~20 rows are affected or amounts differ.

Ask L2 to: add `UNIQUE (claim_number)` and `FOREIGN KEY (appointment_id)`, and re-link orphans.

## 6. Related: claims stuck in PENDING (aging report)

```sql
SELECT c.claim_number, p.mrn, c.amount_billed, CURRENT_DATE - c.created_at::date AS age_days
FROM insurance_claims c JOIN patients p ON p.patient_id = c.patient_id
WHERE c.status = 'PENDING' AND c.created_at < now() - interval '30 days'
ORDER BY age_days DESC;
```

Share reports through approved channels only and expose the minimum patient data (MRN, not full names/DOB) – **PHI handling rule**.
