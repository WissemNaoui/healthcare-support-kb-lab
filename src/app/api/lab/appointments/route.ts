import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { ensureLab, logApi } from "@/lib/lab";

export const dynamic = "force-dynamic";

const ISO_8601 = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/;

/**
 * Simulated "create appointment" endpoint (validates only – nothing is persisted).
 * 400 INVALID_JSON / INVALID_DATE_FORMAT / MISSING_FIELDS · 404 PATIENT_NOT_FOUND · 409 SLOT_CONFLICT · 200 OK
 */
export async function POST(req: Request) {
  const started = performance.now();
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "127.0.0.1";
  const correlationId = randomUUID();
  await ensureLab();

  const respond = async (status: number, payload: Record<string, unknown>, code: string | null, message: string) => {
    await logApi({
      method: "POST",
      endpoint: "/api/appointments",
      status,
      username: "api-console",
      ip,
      errorCode: code,
      message,
      latencyMs: Math.round(performance.now() - started),
    });
    return Response.json({ ...payload, correlation_id: correlationId }, { status });
  };

  let body: { patient_id?: unknown; provider_name?: unknown; scheduled_at?: unknown; reason?: unknown };
  try {
    body = await req.json();
  } catch {
    return respond(400, { error: "INVALID_JSON", message: "Request body is not valid JSON" }, "INVALID_JSON", "Malformed JSON body");
  }

  if (typeof body.patient_id !== "number" || typeof body.provider_name !== "string" || typeof body.scheduled_at !== "string") {
    return respond(
      400,
      { error: "MISSING_FIELDS", message: "patient_id (number), provider_name (string) and scheduled_at (string) are required" },
      "MISSING_FIELDS",
      "Required field missing or wrong type",
    );
  }

  if (!ISO_8601.test(body.scheduled_at) || Number.isNaN(Date.parse(body.scheduled_at))) {
    return respond(
      400,
      {
        error: "INVALID_DATE_FORMAT",
        field: "scheduled_at",
        message: "scheduled_at must be ISO 8601 (YYYY-MM-DDTHH:mm:ssZ)",
        received: body.scheduled_at,
      },
      "INVALID_DATE_FORMAT",
      `scheduled_at must be ISO 8601 (YYYY-MM-DDTHH:mm:ssZ); received "${body.scheduled_at}"`,
    );
  }

  const patient = await db.execute<{ patient_id: number }>(sql`select patient_id from patients where patient_id = ${body.patient_id}`);
  if (patient.rows.length === 0) {
    return respond(404, { error: "PATIENT_NOT_FOUND", message: `Patient ${body.patient_id} does not exist` }, "PATIENT_NOT_FOUND", `Patient ${body.patient_id} not found`);
  }

  const clash = await db.execute<{ appointment_id: number }>(
    sql`select appointment_id from appointments where provider_name = ${body.provider_name} and scheduled_at = ${body.scheduled_at}::timestamptz and status = 'SCHEDULED'`,
  );
  if (clash.rows.length > 0) {
    return respond(
      409,
      { error: "SLOT_CONFLICT", message: `${body.provider_name} already has appointment ${clash.rows[0].appointment_id} at that time` },
      "SLOT_CONFLICT",
      "Provider slot already booked",
    );
  }

  return respond(
    200,
    { status: "VALID", persisted: false, note: "Lab sandbox: request validated but not stored.", appointment: body },
    null,
    "OK (validated, not persisted)",
  );
}
