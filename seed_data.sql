-- =====================================================================
--  Healthcare Support KB Lab  |  seed_data.sql
--  Load AFTER schema.sql. All data is fictional.
--  Timestamps are relative to now() so SLA clocks always look "live".
-- =====================================================================

SELECT setseed(0.42);

-- ---------------------------------------------------------------------
-- app_users  (every account uses the lab password:  Lab!2025 )
-- ---------------------------------------------------------------------
INSERT INTO app_users (username, full_name, email, role, is_active, is_locked, failed_login_attempts, locked_at, last_login_at, password_hash) VALUES
('admin.sarah',      'Sarah Whitfield', 'sarah.whitfield@brightcare.example', 'ADMIN',      true,  false, 0, NULL,                          now() - interval '2 hours',  encode(sha256('Lab!2025'::bytea), 'hex')),
('mchen.frontdesk',  'Maria Chen',      'maria.chen@brightcare.example',      'FRONT_DESK', true,  true,  5, now() - interval '66 minutes', now() - interval '1 day',    encode(sha256('Lab!2025'::bytea), 'hex')),
('jpatel.billing',   'Jay Patel',       'jay.patel@brightcare.example',       'BILLING',    true,  false, 0, NULL,                          now() - interval '3 hours',  encode(sha256('Lab!2025'::bytea), 'hex')),
('dr.okonkwo',       'Dr. Ifeanyi Okonkwo', 'i.okonkwo@brightcare.example',   'CLINICIAN',  true,  false, 0, NULL,                          now() - interval '40 minutes', encode(sha256('Lab!2025'::bytea), 'hex')),
('tnguyen.frontdesk','Thanh Nguyen',    'thanh.nguyen@brightcare.example',    'FRONT_DESK', true,  false, 0, NULL,                          now() - interval '25 minutes', encode(sha256('Lab!2025'::bytea), 'hex')),
('rlopez.billing',   'Rosa Lopez',      'rosa.lopez@brightcare.example',      'BILLING',    false, true,  3, now() - interval '90 days',    now() - interval '95 days',  encode(sha256('Lab!2025'::bytea), 'hex')),
('kwright.readonly', 'Kim Wright',      'kim.wright@brightcare.example',      'READONLY',   true,  false, 0, NULL,                          now() - interval '5 hours',  encode(sha256('Lab!2025'::bytea), 'hex')),
('dr.hassan',        'Dr. Layla Hassan','l.hassan@brightcare.example',        'CLINICIAN',  true,  false, 0, NULL,                          now() - interval '1 hour',   encode(sha256('Lab!2025'::bytea), 'hex'));

-- ---------------------------------------------------------------------
-- patients: 12 hand-written rows (ids 1-12) + 200,000 generated rows
-- (the large table is what makes the missing index in Ticket #103 visible)
-- ---------------------------------------------------------------------
INSERT INTO patients (mrn, first_name, last_name, date_of_birth, phone, email, insurance_provider, insurance_member_id) VALUES
('MRN-100001', 'Amara',    'Okafor',   '1984-03-12', '+1-555-0101', 'amara.okafor@mail.example',   'BlueShield Plus',  'MBR00010001'),
('MRN-100002', 'Liam',     'Johnson',  '1991-07-30', '+1-555-0102', 'liam.johnson@mail.example',   'Aetna Health',     'MBR00010002'),
('MRN-100003', 'Sofia',    'Martinez', '1975-11-02', '+1-555-0103', 'sofia.martinez@mail.example', 'UnitedCare',       'MBR00010003'),
('MRN-100004', 'Noah',     'Williams', '2001-01-19', '+1-555-0104', 'noah.williams@mail.example',  'BlueShield Plus',  'MBR00010004'),
('MRN-100005', 'Emma',     'Brown',    '1968-05-25', '+1-555-0105', 'emma.brown@mail.example',     'Cigna Select',     'MBR00010005'),
('MRN-100006', 'Oliver',   'Davis',    '1959-09-14', '+1-555-0106', 'oliver.davis@mail.example',   'Medicare Part B',  'MBR00010006'),
('MRN-100007', 'Ava',      'Wilson',   '1997-12-08', '+1-555-0107', 'ava.wilson@mail.example',     'Aetna Health',     'MBR00010007'),
('MRN-100008', 'Elijah',   'Moore',    '1949-04-03', '+1-555-0108', 'elijah.moore@mail.example',   'Medicare Part B',  'MBR00010008'),
('MRN-100009', 'Isabella', 'Taylor',   '1988-08-21', '+1-555-0109', 'isabella.taylor@mail.example','UnitedCare',       'MBR00010009'),
('MRN-100010', 'James',    'Anderson', '1979-02-27', '+1-555-0110', 'james.anderson@mail.example', 'Cigna Select',     'MBR00010010'),
('MRN-100011', 'Mia',      'Thomas',   '2010-06-16', '+1-555-0111', 'mia.thomas@mail.example',     'Self-Pay',         NULL),
('MRN-100012', 'Lucas',    'Jackson',  '1993-10-05', '+1-555-0112', 'lucas.jackson@mail.example',  'BlueShield Plus',  'MBR00010012');

INSERT INTO patients (mrn, first_name, last_name, date_of_birth, phone, email, insurance_provider, insurance_member_id)
SELECT
    'MRN-' || (100012 + n),
    (ARRAY['Olivia','Ethan','Chloe','Daniel','Grace','Samuel','Hannah','Joseph','Zoe','David',
           'Aisha','Mateo','Priya','Wei','Fatima','Carlos','Yuki','Omar','Ingrid','Tariq'])[1 + floor(random() * 20)::int],
    (ARRAY['Smith','Okafor','Garcia','Kim','Nguyen','Patel','Rossi','Silva','Haddad','Ivanov',
           'Cohen','Murphy','Schmidt','Tanaka','Mensah','Dubois','Novak','Larsen','Khan','Reyes',
           'Santos','Walker','Hughes','Bennett','Foster','Ahmed','Romero','Clarke','Sullivan','Ortiz'])[1 + floor(random() * 30)::int],
    DATE '1930-01-01' + floor(random() * 30000)::int,
    '+1-555-' || lpad(floor(random() * 10000)::int::text, 4, '0'),
    'patient' || n || '@mail.example',
    (ARRAY['BlueShield Plus','Aetna Health','UnitedCare','Cigna Select','Medicare Part B','Self-Pay'])[1 + floor(random() * 6)::int],
    'MBR' || lpad(n::text, 8, '0')
FROM generate_series(1, 200000) AS n;

-- ---------------------------------------------------------------------
-- appointments
-- ids 1-11  : completed visits for patients 1-11 (hand-written)
-- ids 12-13 : DOUBLE BOOKING - Dr. Hassan, tomorrow 17:00      (Ticket #106)
-- ids 14+   : 3,000 generated appointments, each (provider, slot) unique
-- ---------------------------------------------------------------------
INSERT INTO appointments (patient_id, provider_name, department, scheduled_at, status, reason, created_by) VALUES
(1,  'Dr. Hassan',    'Cardiology',     now() - interval '30 days', 'COMPLETED', 'Follow-up ECG',            (SELECT user_id FROM app_users WHERE username = 'tnguyen.frontdesk')),
(2,  'Dr. Okonkwo',   'Primary Care',   now() - interval '28 days', 'COMPLETED', 'Annual physical',          (SELECT user_id FROM app_users WHERE username = 'mchen.frontdesk')),
(3,  'Dr. Lindqvist', 'Dermatology',    now() - interval '27 days', 'COMPLETED', 'Skin rash evaluation',     (SELECT user_id FROM app_users WHERE username = 'tnguyen.frontdesk')),
(4,  'Dr. Rivera',    'Orthopedics',    now() - interval '26 days', 'COMPLETED', 'Knee pain consultation',   (SELECT user_id FROM app_users WHERE username = 'mchen.frontdesk')),
(5,  'Dr. Abara',     'Pediatrics',     now() - interval '25 days', 'COMPLETED', 'Vaccination',              (SELECT user_id FROM app_users WHERE username = 'tnguyen.frontdesk')),
(6,  'Dr. Fischer',   'Endocrinology',  now() - interval '50 days', 'COMPLETED', 'Diabetes review',          (SELECT user_id FROM app_users WHERE username = 'mchen.frontdesk')),
(7,  'Dr. Okonkwo',   'Primary Care',   now() - interval '22 days', 'COMPLETED', 'Blood pressure check',     (SELECT user_id FROM app_users WHERE username = 'tnguyen.frontdesk')),
(8,  'Dr. Hassan',    'Cardiology',     now() - interval '44 days', 'COMPLETED', 'Stress test',              (SELECT user_id FROM app_users WHERE username = 'mchen.frontdesk')),
(9,  'Dr. Lindqvist', 'Dermatology',    now() - interval '20 days', 'CANCELLED', 'Mole check (cancelled)',   (SELECT user_id FROM app_users WHERE username = 'tnguyen.frontdesk')),
(10, 'Dr. Rivera',    'Orthopedics',    now() - interval '39 days', 'COMPLETED', 'Post-op physiotherapy',    (SELECT user_id FROM app_users WHERE username = 'mchen.frontdesk')),
(11, 'Dr. Abara',     'Pediatrics',     now() - interval '18 days', 'COMPLETED', 'Asthma review',            (SELECT user_id FROM app_users WHERE username = 'tnguyen.frontdesk')),
(3,  'Dr. Hassan',    'Cardiology',     date_trunc('day', now()) + interval '1 day 17 hours', 'SCHEDULED', 'Echocardiogram',   (SELECT user_id FROM app_users WHERE username = 'tnguyen.frontdesk')),
(7,  'Dr. Hassan',    'Cardiology',     date_trunc('day', now()) + interval '1 day 17 hours', 'SCHEDULED', 'Chest pain review', (SELECT user_id FROM app_users WHERE username = 'mchen.frontdesk'));

INSERT INTO appointments (patient_id, provider_name, department, scheduled_at, status, reason)
SELECT
    13 + (s.n * 7919) % 200000,
    (ARRAY['Dr. Okonkwo','Dr. Hassan','Dr. Lindqvist','Dr. Rivera','Dr. Abara','Dr. Fischer'])[1 + s.n % 6],
    (ARRAY['Primary Care','Cardiology','Dermatology','Orthopedics','Pediatrics','Endocrinology'])[1 + s.n % 6],
    s.slot_time,
    CASE
        WHEN s.slot_time > now() THEN 'SCHEDULED'
        WHEN s.n % 11 = 0 THEN 'CANCELLED'
        WHEN s.n % 9  = 0 THEN 'NO_SHOW'
        ELSE 'COMPLETED'
    END,
    (ARRAY['Routine check-up','Follow-up visit','Lab results review','New symptoms','Medication review'])[1 + s.n % 5]
FROM (
    SELECT n,
           date_trunc('day', now())
             + (((n / 6) % 120) - 60) * interval '1 day'
             + interval '8 hours'
             + (((n / 6) / 120) % 36) * interval '15 minutes' AS slot_time
    FROM generate_series(1, 3000) AS n
) AS s;

-- ---------------------------------------------------------------------
-- insurance_claims
-- ---------------------------------------------------------------------
INSERT INTO insurance_claims (claim_number, patient_id, appointment_id, amount_billed, amount_approved, status, submitted_at, denial_reason, created_at) VALUES
-- healthy claims
('CLM-HC-0001', 1, 1, 180.00, 150.00, 'APPROVED',  now() - interval '29 days', NULL, now() - interval '29 days'),
('CLM-HC-0002', 2, 2, 120.00, 120.00, 'APPROVED',  now() - interval '27 days', NULL, now() - interval '27 days'),
('CLM-HC-0003', 3, 3, 210.00, NULL,   'SUBMITTED', now() - interval '26 days', NULL, now() - interval '26 days'),
-- DUPLICATE: same claim_number / patient / appointment entered twice 3 minutes apart (Ticket #102)
('CLM-HC-0004', 4, 4, 240.00, NULL,   'SUBMITTED', now() - interval '25 days',                       NULL, now() - interval '25 days'),
('CLM-HC-0004', 4, 4, 240.00, NULL,   'SUBMITTED', now() - interval '25 days' + interval '3 minutes', NULL, now() - interval '25 days' + interval '3 minutes'),
-- ORPHANS: appointment reference does not exist / is missing (Ticket #102)
('CLM-HC-0005', 5, 99999, 95.00,  NULL, 'REJECTED', now() - interval '24 days', 'Appointment reference not found', now() - interval '24 days'),
('CLM-HC-0009', 9, NULL,  310.00, NULL, 'REJECTED', now() - interval '19 days', 'Missing appointment reference',   now() - interval '19 days'),
-- STUCK IN PENDING for > 30 days (Ticket #107)
('CLM-HC-0006', 6,  6,  420.00, NULL, 'PENDING', NULL, NULL, now() - interval '45 days'),
('CLM-HC-0008', 8,  8,  560.00, NULL, 'PENDING', NULL, NULL, now() - interval '38 days'),
('CLM-HC-0010', 10, 10, 175.00, NULL, 'PENDING', NULL, NULL, now() - interval '33 days'),
('CLM-HC-0011', 11, 11,  85.00, NULL, 'PENDING', NULL, NULL, now() - interval '12 days');

INSERT INTO insurance_claims (claim_number, patient_id, appointment_id, amount_billed, amount_approved, status, submitted_at, denial_reason, created_at)
SELECT
    'CLM-B-' || lpad(a.appointment_id::text, 6, '0'),
    a.patient_id,
    a.appointment_id,
    80 + (a.appointment_id % 40) * 12.5,
    CASE WHEN a.appointment_id % 5 IN (2, 3, 4) THEN round((80 + (a.appointment_id % 40) * 12.5) * 0.8, 2) END,
    CASE a.appointment_id % 5 WHEN 0 THEN 'DENIED' WHEN 1 THEN 'SUBMITTED' ELSE 'APPROVED' END,
    a.scheduled_at + interval '2 days',
    CASE WHEN a.appointment_id % 5 = 0 THEN 'Service not covered by plan' END,
    a.scheduled_at + interval '1 day'
FROM appointments a
WHERE a.appointment_id > 13
  AND a.status = 'COMPLETED'
  AND a.appointment_id % 3 <> 0;

-- ---------------------------------------------------------------------
-- api_logs: scenario rows (one story per ticket) + 3,000 background rows
-- ---------------------------------------------------------------------
INSERT INTO api_logs (logged_at, method, endpoint, status_code, username, client_ip, error_code, message, latency_ms) VALUES
-- Ticket #101: 5x 401 then locked -> 403
(now() - interval '80 minutes',            'POST', '/api/auth/login', 401, 'mchen.frontdesk', '10.20.4.31', 'INVALID_CREDENTIALS', 'Invalid username or password (attempt 1 of 5)', 42),
(now() - interval '79 minutes 30 seconds', 'POST', '/api/auth/login', 401, 'mchen.frontdesk', '10.20.4.31', 'INVALID_CREDENTIALS', 'Invalid username or password (attempt 2 of 5)', 39),
(now() - interval '79 minutes',            'POST', '/api/auth/login', 401, 'mchen.frontdesk', '10.20.4.31', 'INVALID_CREDENTIALS', 'Invalid username or password (attempt 3 of 5)', 41),
(now() - interval '78 minutes 30 seconds', 'POST', '/api/auth/login', 401, 'mchen.frontdesk', '10.20.4.31', 'INVALID_CREDENTIALS', 'Invalid username or password (attempt 4 of 5)', 40),
(now() - interval '78 minutes',            'POST', '/api/auth/login', 401, 'mchen.frontdesk', '10.20.4.31', 'INVALID_CREDENTIALS', 'Invalid username or password (attempt 5 of 5)', 44),
(now() - interval '77 minutes',            'POST', '/api/auth/login', 403, 'mchen.frontdesk', '10.20.4.31', 'ACCOUNT_LOCKED',      'Account locked after 5 failed login attempts',  18),
(now() - interval '66 minutes',            'POST', '/api/auth/login', 403, 'mchen.frontdesk', '10.20.4.31', 'ACCOUNT_LOCKED',      'Account locked after 5 failed login attempts',  17),
(now() - interval '12 minutes',            'POST', '/api/auth/login', 403, 'mchen.frontdesk', '10.20.4.31', 'ACCOUNT_LOCKED',      'Account locked after 5 failed login attempts',  19),
-- Ticket #101 decoy: a 403 that is a ROLE problem, not a lock
(now() - interval '3 hours',               'POST', '/api/appointments', 403, 'kwright.readonly', '10.20.4.77', 'FORBIDDEN_ROLE', 'Role READONLY is not allowed to POST /api/appointments', 12),
(now() - interval '10 days',               'POST', '/api/auth/login', 403, 'rlopez.billing', '10.20.5.12', 'ACCOUNT_DISABLED', 'Account is disabled', 15),
-- Ticket #102: billing failures
(now() - interval '5 hours',               'POST', '/api/claims/submit', 409, 'jpatel.billing', '10.20.6.8', 'DUPLICATE_CLAIM',        'Claim CLM-HC-0004 already exists for patient 4',        88),
(now() - interval '4 hours 40 minutes',    'POST', '/api/claims/submit', 422, 'jpatel.billing', '10.20.6.8', 'APPOINTMENT_NOT_FOUND', 'Appointment 99999 not found for claim CLM-HC-0005',     64),
(now() - interval '4 hours 35 minutes',    'POST', '/api/claims/submit', 422, 'jpatel.billing', '10.20.6.8', 'APPOINTMENT_REQUIRED',  'appointment_id is required for claim CLM-HC-0009',      51),
-- Ticket #103: slow patient search
(now() - interval '9 hours',               'GET',  '/api/patients/search', 200, 'tnguyen.frontdesk', '10.20.4.52', NULL,              'OK (slow response)',                           8420),
(now() - interval '8 hours 50 minutes',    'GET',  '/api/patients/search', 504, 'tnguyen.frontdesk', '10.20.4.52', 'GATEWAY_TIMEOUT', 'Upstream timed out after 30000 ms',            30001),
(now() - interval '8 hours 45 minutes',    'GET',  '/api/patients/search', 504, 'mchen.frontdesk',   '10.20.4.31', 'GATEWAY_TIMEOUT', 'Upstream timed out after 30000 ms',            30002),
(now() - interval '8 hours 30 minutes',    'GET',  '/api/patients/search', 504, 'dr.okonkwo',        '10.20.8.14', 'GATEWAY_TIMEOUT', 'Upstream timed out after 30000 ms',            30001),
-- Ticket #104: portal unreachable (nginx -> api container down)
(now() - interval '2 hours 22 minutes',    'GET',  '/api/appointments', 500, 'dr.hassan', '10.20.8.20', 'INTERNAL_ERROR', 'ECONNREFUSED hc-db:5432 / DATABASE_URL host not reachable', 2005),
(now() - interval '2 hours 21 minutes',    'GET',  '/portal', 502, NULL, '10.20.4.31', 'BAD_GATEWAY', 'connect() failed (111: Connection refused) while connecting to upstream hc-api:3000', 3),
(now() - interval '2 hours 20 minutes',    'GET',  '/portal', 502, NULL, '10.20.4.52', 'BAD_GATEWAY', 'connect() failed (111: Connection refused) while connecting to upstream hc-api:3000', 2),
(now() - interval '2 hours 18 minutes',    'GET',  '/portal', 502, NULL, '10.20.8.14', 'BAD_GATEWAY', 'connect() failed (111: Connection refused) while connecting to upstream hc-api:3000', 2),
(now() - interval '2 hours 10 minutes',    'GET',  '/portal', 502, NULL, '10.20.6.8',  'BAD_GATEWAY', 'connect() failed (111: Connection refused) while connecting to upstream hc-api:3000', 3),
-- Ticket #105: HTTP 400 date format
(now() - interval '20 hours',              'POST', '/api/appointments', 400, 'tnguyen.frontdesk', '10.20.4.52', 'INVALID_DATE_FORMAT', 'scheduled_at must be ISO 8601 (YYYY-MM-DDTHH:mm:ssZ); received "03/14/2025 09:30"', 9),
(now() - interval '19 hours 55 minutes',   'POST', '/api/appointments', 400, 'tnguyen.frontdesk', '10.20.4.52', 'INVALID_DATE_FORMAT', 'scheduled_at must be ISO 8601 (YYYY-MM-DDTHH:mm:ssZ); received "03/14/2025 10:00"', 8);

INSERT INTO api_logs (logged_at, method, endpoint, status_code, username, client_ip, error_code, message, latency_ms)
SELECT
    now() - (random() * interval '24 hours'),
    m.method,
    m.endpoint,
    m.status_code,
    (ARRAY['admin.sarah','jpatel.billing','dr.okonkwo','tnguyen.frontdesk','kwright.readonly','dr.hassan'])[1 + floor(random() * 6)::int],
    '10.20.' || (1 + floor(random() * 9)::int) || '.' || (1 + floor(random() * 90)::int),
    CASE WHEN m.status_code >= 400 THEN 'NOT_FOUND' END,
    CASE WHEN m.status_code >= 400 THEN 'Resource not found' ELSE 'OK' END,
    20 + floor(random() * 180)::int
FROM (
    SELECT
        (ARRAY['GET','GET','GET','POST'])[1 + floor(random() * 4)::int] AS method,
        (ARRAY['/api/appointments','/api/patients/42','/api/claims','/api/auth/login','/api/providers'])[1 + floor(random() * 5)::int] AS endpoint,
        (ARRAY[200,200,200,200,200,201,304,404])[1 + floor(random() * 8)::int] AS status_code
    FROM generate_series(1, 3000)
) AS m;

-- ---------------------------------------------------------------------
-- tickets  (the L1 queue; rich content lives in the app / kb-articles)
-- ---------------------------------------------------------------------
INSERT INTO tickets (ticket_id, title, priority, status, category, reported_by, assigned_to, opened_at) VALUES
(101, 'User cannot log in - "Account locked" at front desk',            'P1', 'IN_PROGRESS', 'Access / Authentication', 'Maria Chen (Front Desk)',   'L1 Agent', now() - interval '70 minutes'),
(102, 'Claim submission failing - duplicate / orphan claims',            'P2', 'OPEN',        'Billing / Data',          'Jay Patel (Billing)',       'L1 Agent', now() - interval '5 hours'),
(103, 'Patient record search timing out (HTTP 504)',                     'P2', 'OPEN',        'Performance / Database',  'Thanh Nguyen (Front Desk)', 'L1 Agent', now() - interval '9 hours'),
(104, 'Healthcare portal unreachable (HTTP 502 / 500)',                  'P1', 'OPEN',        'Infrastructure / Network','Service Desk (multiple users)', 'L1 Agent', now() - interval '2 hours 30 minutes'),
(105, 'Appointment creation rejected - HTTP 400 date format',            'P3', 'OPEN',        'API / Data Validation',   'Thanh Nguyen (Front Desk)', 'L1 Agent', now() - interval '20 hours'),
(106, 'Provider double-booked - two patients at the same slot',          'P2', 'OPEN',        'Scheduling / Data',       'Dr. Layla Hassan',          'L1 Agent', now() - interval '2 hours'),
(107, 'Billing manager: claims stuck in PENDING for more than 30 days',  'P3', 'OPEN',        'Reporting / Billing',     'Jay Patel (Billing)',       'L1 Agent', now() - interval '30 hours');

-- Refresh planner statistics (makes EXPLAIN output realistic)
ANALYZE patients;
ANALYZE appointments;
ANALYZE insurance_claims;
ANALYZE api_logs;
