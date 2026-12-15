import { createHash, randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { ensureLab, logApi } from "@/lib/lab";

export const dynamic = "force-dynamic";

const MAX_ATTEMPTS = 5;

type UserRow = {
  user_id: number;
  username: string;
  role: string;
  is_active: boolean;
  is_locked: boolean;
  failed_login_attempts: number;
  password_hash: string;
};

/** Simulated login endpoint: 200 OK / 401 bad credentials / 403 locked, disabled. Every call is written to api_logs. */
export async function POST(req: Request) {
  const started = performance.now();
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "127.0.0.1";
  const correlationId = randomUUID();
  const done = async (status: number, payload: Record<string, unknown>, username: string | null, code: string | null, message: string) => {
    await logApi({
      method: "POST",
      endpoint: "/api/auth/login",
      status,
      username,
      ip,
      errorCode: code,
      message,
      latencyMs: Math.round(performance.now() - started),
    });
    return Response.json({ ...payload, correlation_id: correlationId }, { status });
  };

  await ensureLab();
  let body: { username?: unknown; password?: unknown };
  try {
    body = await req.json();
  } catch {
    return done(400, { error: "INVALID_JSON", message: "Request body is not valid JSON" }, null, "INVALID_JSON", "Malformed JSON body");
  }
  if (typeof body.username !== "string" || typeof body.password !== "string") {
    return done(400, { error: "MISSING_FIELDS", message: "username and password are required" }, null, "MISSING_FIELDS", "username/password missing");
  }
  const username = body.username;

  const res = await db.execute<UserRow>(sql`select user_id, username, role, is_active, is_locked, failed_login_attempts, password_hash from app_users where username = ${username}`);
  const user = res.rows[0];
  if (!user) {
    return done(401, { error: "INVALID_CREDENTIALS", message: "Invalid username or password" }, username, "INVALID_CREDENTIALS", "Unknown user");
  }
  if (!user.is_active) {
    return done(403, { error: "ACCOUNT_DISABLED", message: "Account is disabled. Contact IAM / Security." }, username, "ACCOUNT_DISABLED", "Account is disabled");
  }
  if (user.is_locked) {
    return done(403, { error: "ACCOUNT_LOCKED", message: "Account locked after 5 failed login attempts. Contact the service desk." }, username, "ACCOUNT_LOCKED", "Account locked after 5 failed login attempts");
  }

  const hash = createHash("sha256").update(body.password).digest("hex");
  if (hash !== user.password_hash) {
    const attempts = user.failed_login_attempts + 1;
    const lock = attempts >= MAX_ATTEMPTS;
    await db.execute(
      sql`update app_users set failed_login_attempts = ${attempts}, is_locked = ${lock}, locked_at = ${lock ? sql`now()` : sql`locked_at`} where user_id = ${user.user_id}`,
    );
    return done(
      401,
      { error: "INVALID_CREDENTIALS", message: "Invalid username or password", attempts_remaining: Math.max(0, MAX_ATTEMPTS - attempts) },
      username,
      "INVALID_CREDENTIALS",
      `Invalid username or password (attempt ${attempts} of ${MAX_ATTEMPTS})`,
    );
  }

  await db.execute(sql`update app_users set failed_login_attempts = 0, last_login_at = now() where user_id = ${user.user_id}`);
  return done(200, { ok: true, username: user.username, role: user.role, token: "lab-demo-token" }, username, null, "OK");
}
