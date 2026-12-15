import { sql } from "drizzle-orm";
import { db } from "@/db";
import { ensureLab, runFixScript } from "@/lib/lab";
import { TICKET_CONTENT } from "@/lib/tickets-content";

export const dynamic = "force-dynamic";

const ACTIONS = ["start", "apply_fix", "escalate", "resolve", "reopen"] as const;
type Action = (typeof ACTIONS)[number];

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id: rawId } = await ctx.params;
  const id = parseInt(rawId, 10);
  const content = TICKET_CONTENT[id];
  if (!content) return Response.json({ error: "Ticket not found" }, { status: 404 });

  let action: Action;
  try {
    const body = (await req.json()) as { action?: string };
    if (!body.action || !(ACTIONS as readonly string[]).includes(body.action)) throw new Error();
    action = body.action as Action;
  } catch {
    return Response.json({ error: `Body must be {"action": one of ${ACTIONS.join(", ")}}` }, { status: 400 });
  }

  await ensureLab();
  try {
    switch (action) {
      case "start":
        await db.execute(sql`update tickets set status = 'IN_PROGRESS' where ticket_id = ${id} and status = 'OPEN'`);
        return Response.json({ ok: true, message: "Ticket is now In Progress." });
      case "apply_fix":
        if (!content.fix.sql) return Response.json({ error: "This ticket has no SQL fix." }, { status: 400 });
        await runFixScript(content.fix.sql);
        await db.execute(sql`update tickets set status = 'IN_PROGRESS' where ticket_id = ${id} and status = 'OPEN'`);
        return Response.json({ ok: true, message: "Fix applied. Now run the verification queries." });
      case "escalate":
        await db.execute(
          sql`update tickets set status = 'ESCALATED_L2', escalated_to_l2 = true, assigned_to = 'L2 Support' where ticket_id = ${id}`,
        );
        return Response.json({ ok: true, message: "Escalated to L2." });
      case "resolve":
        await db.execute(sql`update tickets set status = 'RESOLVED', resolved_at = now() where ticket_id = ${id}`);
        return Response.json({ ok: true, message: "Ticket resolved." });
      case "reopen":
        await db.execute(
          sql`update tickets set status = 'OPEN', resolved_at = null, escalated_to_l2 = false, assigned_to = 'L1 Agent' where ticket_id = ${id}`,
        );
        return Response.json({ ok: true, message: "Ticket re-opened." });
    }
  } catch (err) {
    return Response.json({ error: err instanceof Error ? err.message : "Action failed" }, { status: 500 });
  }
}
