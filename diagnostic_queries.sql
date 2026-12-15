-- =====================================================================
--  diagnostic_queries.sql  -  every L1 diagnostic query used in the lab
--  Run:  psql "$DATABASE_URL" -f diagnostic_queries.sql   (read-only SELECTs)
-- =====================================================================

-- ---------------------------------------------------------------------
-- #101 (P1)  User cannot log in  -> lock / role flags + HTTP 401/403 log
-- ---------------------------------------------------------------------
SELECT user_id, username, role, is_active, is_locked, failed_login_attempts, locked_at
FROM app_users
WHERE username = 'mchen.frontdesk';

SELECT logged_at, method, endpoint, status_code, error_code, message
FROM api_logs
WHERE username = 'mchen.frontdesk' AND endpoint = '/api/auth/login'
ORDER BY logged_at DESC LIMIT 10;

SELECT status_code, error_code, COUNT(*) AS hits
FROM api_logs WHERE status_code IN (401, 403)
GROUP BY status_code, error_code ORDER BY hits DESC;

-- Fix (L1, after identity check):
-- UPDATE app_users SET is_locked = false, failed_login_attempts = 0, locked_at = NULL
-- WHERE username = 'mchen.frontdesk' AND is_active = true;

-- ---------------------------------------------------------------------
-- #102 (P2)  Duplicate / orphan claims  -> GROUP BY HAVING + LEFT JOIN
-- ---------------------------------------------------------------------
SELECT claim_number, patient_id, appointment_id,
       COUNT(*) AS copies, MIN(claim_id) AS keep_claim_id, MAX(claim_id) AS duplicate_claim_id
FROM insurance_claims
WHERE status <> 'VOID'
GROUP BY claim_number, patient_id, appointment_id
HAVING COUNT(*) > 1;

SELECT c.claim_id, c.claim_number, c.patient_id, c.appointment_id, c.status, c.denial_reason
FROM insurance_claims c
LEFT JOIN appointments a ON a.appointment_id = c.appointment_id
WHERE a.appointment_id IS NULL;

-- Fix (L1): soft-void newest duplicate
-- UPDATE insurance_claims SET status = 'VOID', denial_reason = 'Duplicate of claim_id <keep_id>'
-- WHERE claim_id = <duplicate_claim_id> AND status = 'SUBMITTED';

-- ---------------------------------------------------------------------
-- #103 (P2)  Patient search timing out  -> EXPLAIN ANALYZE + missing index
-- ---------------------------------------------------------------------
EXPLAIN (ANALYZE, BUFFERS)
SELECT patient_id, mrn, first_name, last_name, date_of_birth
FROM patients
WHERE last_name = 'Okafor' AND date_of_birth = DATE '1984-03-12';

SELECT indexname, indexdef FROM pg_indexes WHERE tablename = 'patients';

-- Fix (L2 / DBA):
-- CREATE INDEX CONCURRENTLY idx_patients_last_name_dob ON patients (last_name, date_of_birth);
-- ANALYZE patients;

-- ---------------------------------------------------------------------
-- #104 (P1)  Portal unreachable  -> 5xx timeline from the application log
-- ---------------------------------------------------------------------
SELECT logged_at, endpoint, status_code, error_code, message
FROM api_logs WHERE status_code IN (500, 502) ORDER BY logged_at DESC;

-- ---------------------------------------------------------------------
-- #105 (P3)  HTTP 400 date format  -> impact of INVALID_DATE_FORMAT
-- ---------------------------------------------------------------------
SELECT error_code, username, COUNT(*) AS hits, MAX(logged_at) AS last_seen
FROM api_logs WHERE status_code = 400
GROUP BY error_code, username ORDER BY hits DESC;

-- ---------------------------------------------------------------------
-- #106 (P2)  Provider double-booked
-- ---------------------------------------------------------------------
SELECT provider_name, scheduled_at, COUNT(*) AS bookings,
       string_agg(appointment_id::text, ', ' ORDER BY appointment_id) AS appointment_ids
FROM appointments
WHERE status = 'SCHEDULED'
GROUP BY provider_name, scheduled_at
HAVING COUNT(*) > 1;

-- ---------------------------------------------------------------------
-- #107 (P3)  Claims PENDING > 30 days (aging report)
-- ---------------------------------------------------------------------
SELECT c.claim_number, p.mrn, p.last_name, c.amount_billed,
       c.created_at::date AS created, CURRENT_DATE - c.created_at::date AS age_days
FROM insurance_claims c
JOIN patients p ON p.patient_id = c.patient_id
WHERE c.status = 'PENDING' AND c.created_at < now() - interval '30 days'
ORDER BY age_days DESC;
