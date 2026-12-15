---
id: KB-001
title: User cannot log in (401 / 403, locked account)
category: Access & Authentication
related_tickets: 101
audience: L1 Support Agent
summary: Tell 401 from 403, verify the user safely, unlock a locked account, and know when never to unlock.
---

# KB-001 · User cannot log in (401 / 403, locked account)

**Applies to:** BrightCare appointment & billing portal · **Typical priority:** P1 if a whole desk/clinic is blocked, otherwise P2/P3.

## 1. Quick decision table

| HTTP code | Meaning | Typical cause | L1 action |
|---|---|---|---|
| **401 Unauthorized** | Credentials not accepted | Wrong password, typo, expired password | Password reset (self-service / temp password) |
| **403 `ACCOUNT_LOCKED`** | Credentials OK path blocked by lockout | 5 failed attempts | **Unlock** after identity check |
| **403 `ACCOUNT_DISABLED`** | Account switched off | Leaver, security hold | **Do NOT unlock** → escalate to IAM/Security |
| **403 `FORBIDDEN_ROLE`** | Logged in but role lacks permission | Wrong role (e.g. `READONLY` trying to POST) | Access request → role owner approval |

> **Rule of thumb:** 401 = "we don't know who you are"; 403 = "we know who you are, but you may not do this".

## 2. Verify (before changing anything)

1. **Verify the caller's identity** – employee ID + call back on the number held in the HR directory. No identity check → no unlock.
2. **Reproduce** the login (API console / browser) and record the HTTP status and `error_code`.
3. **Check the account row:**

```sql
SELECT user_id, username, role, is_active, is_locked, failed_login_attempts, locked_at
FROM app_users
WHERE username = '<username>';
```

4. **Check the API log trail:**

```sql
SELECT logged_at, status_code, error_code, message
FROM api_logs
WHERE username = '<username>' AND endpoint = '/api/auth/login'
ORDER BY logged_at DESC LIMIT 10;
```

Expected for a lockout: several `401 INVALID_CREDENTIALS` followed by `403 ACCOUNT_LOCKED`.

## 3. Fix (safe unlock)

Only if `is_active = true`, `is_locked = true` and identity is verified:

```sql
UPDATE app_users
SET is_locked = false, failed_login_attempts = 0, locked_at = NULL
WHERE username = '<username>' AND is_active = true;   -- expect: UPDATE 1
```

Safety rules:

- Always include a `WHERE` on the unique `username`. **Rows affected must be exactly 1.**
- Never bulk-unlock (`WHERE is_locked = true`).
- Tell the user to reset their password – a lockout usually means they forgot it.

## 4. Verify the fix

- Re-run the account query: `is_locked = false`, `failed_login_attempts = 0`.
- Ask the user to log in; confirm `HTTP 200` in the log.
- Add a closure note: who verified, how, what was changed.

## 5. When to escalate to L2 (IAM / Security)

- `is_active = false` (leaver / disabled account) – **never unlock at L1**.
- The account re-locks within minutes (possible brute force or a bad saved password on another device).
- 403 `FORBIDDEN_ROLE` where the user needs a permission change – requires manager approval + IAM.
- Suspicious pattern: many 401s from unfamiliar IP addresses.

Include: username, timestamps, error codes, IPs, steps already taken.
