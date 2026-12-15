import { resetLab } from "@/lib/lab";

export const dynamic = "force-dynamic";

export async function POST() {
  try {
    await resetLab({ force: true });
    return Response.json({ ok: true });
  } catch (err) {
    return Response.json({ ok: false, error: err instanceof Error ? err.message : "Reset failed" }, { status: 500 });
  }
}
