import { runReadOnly, UserSqlError } from "@/lib/lab";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  let body: { query?: unknown };
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  if (typeof body.query !== "string") {
    return Response.json({ error: "Field 'query' (string) is required" }, { status: 400 });
  }
  try {
    const result = await runReadOnly(body.query);
    return Response.json(result);
  } catch (err) {
    if (err instanceof UserSqlError) {
      return Response.json({ error: err.message }, { status: 400 });
    }
    return Response.json({ error: "Unexpected server error" }, { status: 500 });
  }
}
