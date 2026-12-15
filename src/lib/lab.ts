import { readFileSync } from "node:fs";
import path from "node:path";
import { sql } from "drizzle-orm";
import { types } from "pg";
import { db, pool } from "@/db";

// Return DATE columns as plain "YYYY-MM-DD" strings (avoids timezone shifts in the UI).
types.setTypeParser(1082, (v: string) => v);

export type Priority = "P1" | "P2" | "P3";
export type TicketStatus = "OPEN" | "IN_PROGRESS" | "ESCALATED_L2" | "RESOLVED";

export type TicketRow = {
  ticket_id: number;
  title: string;
  priority: Priority;
  status: TicketStatus;
  category: string;
  reported_by: string;
  assigned_to: string;
  opened_at: Date;
  resolved_at: Date | null;
  escalated_to_l2: boolean;
};

const LOCK_ID = 424242;
let booting: Promise<void> | null = null;

async function isSeeded(): Promise<boolean> {
  try {
    const t = await pool.query("select count(*)::int as n from tickets");
    const p = await pool.query("select count(*)::int as n from patients");
    return t.rows[0].n > 0 && p.rows[0].n > 1000;
  } catch {
    return false;
  }
}

/** (Re)creates the lab database from schema.sql + seed_data.sql. */
export async function resetLab(opts: { force?: boolean } = {}): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query("select pg_advisory_lock($1)", [LOCK_ID]);
    if (!opts.force && (await isSeeded())) return;
    const root = process.cwd();
    const schemaSql = readFileSync(path.join(root, "schema.sql"), "utf8");
    const seedSql = readFileSync(path.join(root, "seed_data.sql"), "utf8");
    await client.query(schemaSql);
    await client.query(seedSql);
  } finally {
    await client.query("select pg_advisory_unlock($1)", [LOCK_ID]).catch(() => undefined);
    client.release();
  }
}

/** Makes sure the lab database exists and is seeded (first request bootstraps it). */
export function ensureLab(): Promise<void> {
  if (!booting) {
    booting = (async () => {
      if (!(await isSeeded())) await resetLab();
    })().catch((err) => {
      booting = null;
      throw err;
    });
  }
  return booting;
}

export async function getTickets(): Promise<TicketRow[]> {
  await ensureLab();
  const res = await db.execute<TicketRow>(
    sql`select * from tickets order by (status = 'RESOLVED'), priority, opened_at`,
  );
  return res.rows;
}

export async function getTicket(id: number): Promise<TicketRow | null> {
  await ensureLab();
  const res = await db.execute<TicketRow>(sql`select * from tickets where ticket_id = ${id}`);
  return res.rows[0] ?? null;
}

export async function getTableCounts() {
  await ensureLab();
  const res = await db.execute<{ table_name: string; rows: number }>(sql`
    select 'patients' as table_name, count(*)::int as rows from patients
    union all select 'appointments', count(*)::int from appointments
    union all select 'insurance_claims', count(*)::int from insurance_claims
    union all select 'app_users', count(*)::int from app_users
    union all select 'api_logs', count(*)::int from api_logs`);
  return res.rows;
}

export async function getSchemaInfo() {
  await ensureLab();
  const cols = await db.execute<{ table_name: string; column_name: string; data_type: string }>(sql`
    select table_name, column_name, data_type
    from information_schema.columns
    where table_schema = 'public'
    order by table_name, ordinal_position`);
  const idx = await db.execute<{ tablename: string; indexname: string }>(sql`
    select tablename, indexname from pg_indexes where schemaname = 'public' order by tablename, indexname`);
  return { columns: cols.rows, indexes: idx.rows };
}

export type SqlRunResult = {
  columns: string[];
  rows: Record<string, unknown>[];
  rowCount: number;
  truncated: boolean;
  ms: number;
};

const MAX_ROWS = 200;
const FORBIDDEN =
  /\b(pg_read_\w*|pg_ls_\w*|pg_sleep\w*|pg_terminate\w*|pg_cancel\w*|lo_\w+|dblink\w*|copy|set_config|pg_reload_conf|pg_stat_file)\b/i;

/** Runs a single SELECT / WITH / EXPLAIN statement inside a READ ONLY transaction. */
export async function runReadOnly(rawQuery: string): Promise<SqlRunResult> {
  await ensureLab();
  const query = rawQuery.trim().replace(/;+\s*$/, "");
  if (!query) throw new UserSqlError("Enter a query first.");
  if (query.includes(";")) throw new UserSqlError("Only one statement at a time is allowed in the lab console.");
  if (!/^(select|with|explain|show|table|values)\b/i.test(query)) {
    throw new UserSqlError("Read-only console: only SELECT / WITH / EXPLAIN statements are allowed.");
  }
  if (FORBIDDEN.test(query)) throw new UserSqlError("That function is blocked in the lab console.");

  const client = await pool.connect();
  try {
    await client.query("BEGIN READ ONLY");
    await client.query("SET LOCAL statement_timeout = 10000");
    const t0 = performance.now();
    const res = await client.query(query);
    const ms = Math.round(performance.now() - t0);
    const columns = res.fields.map((f) => f.name);
    const rows = (res.rows as Record<string, unknown>[]).slice(0, MAX_ROWS);
    return { columns, rows, rowCount: res.rowCount ?? rows.length, truncated: res.rows.length > MAX_ROWS, ms };
  } catch (err) {
    throw new UserSqlError(err instanceof Error ? err.message : "Query failed");
  } finally {
    await client.query("ROLLBACK").catch(() => undefined);
    client.release();
  }
}

export class UserSqlError extends Error {}

/** Executes a trusted (server-defined) fix script atomically. */
export async function runFixScript(script: string): Promise<void> {
  await ensureLab();
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query(script);
    await client.query("COMMIT");
  } catch (err) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw err;
  } finally {
    client.release();
  }
}

export async function logApi(entry: {
  method: string;
  endpoint: string;
  status: number;
  username?: string | null;
  ip?: string | null;
  errorCode?: string | null;
  message?: string | null;
  latencyMs?: number;
}) {
  await db.execute(sql`
    insert into api_logs (method, endpoint, status_code, username, client_ip, error_code, message, latency_ms)
    values (${entry.method}, ${entry.endpoint}, ${entry.status}, ${entry.username ?? null}, ${entry.ip ?? null},
            ${entry.errorCode ?? null}, ${entry.message ?? null}, ${entry.latencyMs ?? null})`);
}
