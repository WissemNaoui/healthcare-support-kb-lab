---
id: KB-003
title: Patient search timing out – slow queries & missing indexes
category: Performance / Database
related_tickets: 103
audience: L1 Support Agent
summary: Confirm a performance incident, read an EXPLAIN plan, spot a missing index and hand it to the DBA with evidence.
---

# KB-003 · Patient search timing out – slow queries & missing indexes

**Symptoms:** search screen spins, then HTTP `504 Gateway Timeout`; `latency_ms` in the logs is in the tens of seconds.

## 1. Verify – is it systemic or just one user?

```sql
SELECT logged_at, status_code, username, latency_ms
FROM api_logs
WHERE endpoint = '/api/patients/search'
ORDER BY logged_at DESC LIMIT 10;
```

- Several users + high latency → **server/database side**.
- One user only → check their network/browser first (see KB-004).
- Other endpoints fast? Then it is **one query**, not an outage.

## 2. Diagnose – read the execution plan

```sql
EXPLAIN (ANALYZE, BUFFERS)
SELECT patient_id, mrn, last_name, date_of_birth
FROM patients
WHERE last_name = 'Okafor' AND date_of_birth = DATE '1984-03-12';
```

| What you see | Meaning |
|---|---|
| `Seq Scan on patients` | Reads **every row** – no usable index |
| `Rows Removed by Filter: 199,9xx` | Almost all rows are read and thrown away |
| `Index Scan using …` / `Index Only Scan` | Good – index is used |
| `Execution Time` | Compare before/after the fix |

Then list the existing indexes:

```sql
SELECT indexname, indexdef FROM pg_indexes WHERE tablename = 'patients';
```

If no index starts with the filtered column(s) → **missing index**.

## 3. Fix

**L1 does not run DDL on production.** Escalate to L2 / DBA. They will typically run:

```sql
CREATE INDEX CONCURRENTLY idx_patients_last_name_dob ON patients (last_name, date_of_birth);
ANALYZE patients;
```

(`CONCURRENTLY` avoids locking writes; it cannot run inside a transaction.)

**Workaround for users meanwhile:** search by MRN (`patients_mrn_unique` index) – it is instant.

## 4. Verify after the fix

- Re-run `EXPLAIN (ANALYZE)` → expect `Index Scan using idx_patients_last_name_dob`, execution time < 1 ms in the lab.
- Ask the user to repeat the search; check `api_logs` latency.
- Put **before/after timings** in the closure note.

## 5. Escalation checklist (send to L2/DBA)

- [ ] Query text and filter values
- [ ] `EXPLAIN (ANALYZE, BUFFERS)` output
- [ ] `pg_indexes` listing
- [ ] Number of affected users and start time
- [ ] Workaround communicated to users

## 6. Other causes to rule out

- Leading wildcard `LIKE '%smith'` or functions on the column (`LOWER(last_name)`) – an ordinary B-tree index cannot be used.
- Outdated statistics (`ANALYZE` not run).
- Locks / long-running transactions (`SELECT * FROM pg_stat_activity WHERE state <> 'idle';`).
