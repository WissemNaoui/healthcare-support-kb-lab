import Link from "next/link";
import { listKb } from "@/lib/kb";

export const dynamic = "force-dynamic";

export default function KbIndexPage() {
  const articles = listKb();
  return (
    <main className="mx-auto max-w-6xl px-5 py-8">
      <h1 className="text-2xl font-bold text-slate-900">Knowledge base &amp; SOPs</h1>
      <p className="mt-1 max-w-2xl text-sm text-slate-600">
        Step-by-step runbooks for L1 agents: how to verify the issue, fix it safely, and when to escalate to L2. Source files live in{" "}
        <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">/kb-articles</code>.
      </p>
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        {articles.map((a) => (
          <Link key={a.slug} href={`/kb/${a.slug}`} className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-teal-400 hover:shadow-md">
            <div className="flex items-center justify-between">
              <span className="rounded-md bg-teal-100 px-2 py-0.5 font-mono text-xs font-bold text-teal-800">{a.id}</span>
              <span className="text-xs text-slate-400">{a.category}</span>
            </div>
            <h2 className="mt-3 text-base font-bold text-slate-900 group-hover:text-teal-700">{a.title}</h2>
            <p className="mt-1.5 text-sm text-slate-600">{a.summary}</p>
            {a.tickets.length > 0 && (
              <p className="mt-3 text-xs text-slate-500">
                Related tickets: {a.tickets.map((t) => `#${t}`).join(", ")}
              </p>
            )}
          </Link>
        ))}
      </div>
    </main>
  );
}
