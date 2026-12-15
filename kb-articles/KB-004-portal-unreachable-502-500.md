---
id: KB-004
title: Healthcare portal unreachable – Docker, ports, DNS, HTTP 502/500
category: Infrastructure / Network
related_tickets: 104
audience: L1 Support Agent
summary: A layered checklist (DNS → network → port → container → logs) to localise a portal outage and escalate a P1 with evidence.
---

# KB-004 · Healthcare portal unreachable – Docker, ports, DNS, HTTP 502/500

**P1 outage procedure.** Response SLA 15 min, resolution 4 h. Post a status update early.

## 0. Know the stack

```
Browser ─► DNS ─► nginx (hc-nginx :80/:443) ─► API (hc-api :3000) ─► PostgreSQL (hc-db :5432)
```

| Error seen | Where it fails |
|---|---|
| Name not resolved / `NXDOMAIN` | DNS |
| Timeout / connection refused on 443 | Network, firewall, or nginx down |
| **502 Bad Gateway** | nginx is up, **upstream (API) is down/refusing** |
| **504 Gateway Timeout** | upstream alive but too slow (see KB-003) |
| **500 Internal Server Error** | API is up but the app crashed on this request (DB, code) |

## 1. Scope

Is it everyone or one site? Test from your own machine and ask two users on different sites.

## 2. Check layer by layer

**① DNS**

```bash
nslookup portal.brightcare.example
# expect the load balancer IP (10.20.1.10). Wrong/none → DNS ticket to Network team
```

**② HTTP from the client side**

```bash
curl -I https://portal.brightcare.example/portal
# 502 → proxy answers, upstream broken. Timeout → network / proxy down.
```

**③ Port binding on the host**

```bash
ss -tlnp | grep -E ':80 |:443 '
docker port hc-nginx
```

**④ Containers**

```bash
docker ps -a --format "table {{.Names}}\t{{.Status}}\t{{.Ports}}"
```

| Status | Meaning |
|---|---|
| `Up … (healthy)` | OK |
| `Exited (n)` | Crashed / stopped |
| `Restarting (1)` | **Crash loop** – read the logs |

**⑤ Logs**

```bash
docker logs --tail 50 hc-api
docker logs --tail 50 hc-nginx
```

Look for `ECONNREFUSED`, `host not found in upstream`, `out of memory`, wrong `DATABASE_URL`.

**⑥ Container DNS (inside the network)**

```bash
docker exec hc-nginx nslookup hc-api
docker exec hc-nginx nslookup hc-db
```

> Inside a container `localhost` means *that container*. A DB host of `localhost` in the API container is a classic misconfiguration – the correct value is the service name `hc-db`.

**⑦ Application log in SQL**

```sql
SELECT logged_at, endpoint, status_code, error_code, message
FROM api_logs WHERE status_code IN (500, 502) ORDER BY logged_at DESC;
```

## 3. What L1 may do

- Restart **one** container **once**: `docker restart hc-api`, then recheck `docker ps`.
- Clear a stuck browser cache / try another browser for single-user cases.
- Communicate status to users.

## 4. What L1 must NOT do

- Edit compose files, env files or secrets on production.
- Restart the database container (risk of data corruption / data loss).
- Run `docker system prune`.

## 5. Escalate to L2 (Platform / DevOps on-call) immediately when

- The container is still crash-looping after one restart.
- The root cause is config/secret/network (not a simple stop).
- Any sign of data issues in the DB container.

Send: timeline, commands run + output, last 20 lines of logs, scope/impact, and the page-out time.

## 6. After recovery

1. `curl -I` → `200`; `docker ps` → `Up (healthy)`; `api_logs` shows 2xx.
2. Notify users; close ticket with RCA (what failed, who fixed it, how to prevent).
