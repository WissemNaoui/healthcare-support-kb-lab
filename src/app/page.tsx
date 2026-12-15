import Link from "next/link";
import { PriorityBadge, StatusBadge } from "@/components/Badges";
import ResetButton from "@/components/ResetButton";
import { getTableCounts, getTickets } from "@/lib/lab";
import { SLA_POLICY, fmtDuration, slaState } from "@/lib/sla";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [tickets, counts] = await Promise.all([getTickets(), getTableCounts()]);
  const now = new Date();
  const rows = tickets.map((t) => ({ t, sla: slaState(t.priority, new Date(t.opened_at), t.resolved_at ? new Date(t.resolved_at) : null, now) }));

  const open = rows.filter((r) => r.t.status !== "RESOLVED");
  const kpis = [
    { label: "Open tickets", value: open.length, tone: "text-slate-900" },
    { label: "P1 critical open", value: open.filter((r) => r.t.priority === "P1").length, tone: "text-red-600" },
    { label: "SLA breached", value: open.filter((r) => r.sla.breached).length, tone: "text-amber-600" },
    { label: "Escalated to L2", value: rows.filter((r) => r.t.status === "ESCALATED_L2").length, tone: "text-violet-600" },
    { label: "Resolved", value: rows.filter((r) => r.t.status === "RESOLVED").length, tone: "text-emerald-600" },
  ];

  return (
    <main className="mx-auto max-w-6xl px-5 py-8">
      <section className="overflow-hidden rounded-3xl bg-gradient-to-br from-teal-700 via-teal-600 to-cyan-600 p-8 text-white shadow-lg">
        <p className="text-xs font-semibold uppercase tracking-widest text-teal-100">L1 application support · healthcare IT</p>
        <h1 className="mt-2 max-w-3xl text-3xl font-bold leading-tight sm:text-4xl">
          Triage real incidents in a simulated appointment &amp; billing system
        </h1>
        <p className="mt-3 max-w-2xl text-sm text-teal-50">
          Seven SLA-driven tickets, a live PostgreSQL database, a read-only SQL console, an API console and step-by-step KB runbooks. Reproduce the issue,
          diagnose with SQL, fix safely, or escalate to L2 with evidence.
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <Link href="/tickets/101" className="rounded-lg bg-white px-4 py-2 text-sm font-semibold text-teal-800 shadow hover:bg-teal-50">
            Start with Ticket #101 →
          </Link>
          <Link href="/kb" className="rounded-lg border border-white/30 bg-white/10 px-4 py-2 text-sm font-semibold hover:bg-white/20">
            Read the runbooks
          </Link>
          <ResetButton />
        </div>
      </section>

      <section className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-5">
        {kpis.map((k) => (
          <div key={k.label} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <p className="text-xs font-medium text-slate-500">{k.label}</p>
            <p className={`mt-1 text-3xl font-bold ${k.tone}`}>{k.value}</p>
          </div>
        ))}
      </section>

      <section className="mt-8">
        <h2 className="mb-3 text-lg font-bold text-slate-900">Ticket queue</h2>
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">#</th>
                  <th className="px-4 py-3">Priority</th>
                  <th className="px-4 py-3">Issue</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Resolve SLA</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map(({ t, sla }) => (
                  <tr key={t.ticket_id} className="transition hover:bg-teal-50/40">
                    <td className="px-4 py-3 font-mono font-semibold text-slate-700">
                      <Link href={`/tickets/${t.ticket_id}`}>#{t.ticket_id}</Link>
                    </td>
                    <td className="px-4 py-3">
                      <PriorityBadge priority={t.priority} />
                    </td>
                    <td className="px-4 py-3">
                      <Link href={`/tickets/${t.ticket_id}`} className="font-medium text-slate-900 hover:text-teal-700">
                        {t.title}
                      </Link>
                      <p className="text-xs text-slate-500">
                        {t.category} · {t.reported_by}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={t.status} />
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`text-xs font-semibold ${
                          sla.met === true ? "text-emerald-600" : sla.breached ? "text-red-600" : sla.atRisk ? "text-amber-600" : "text-slate-600"
                        }`}
                      >
                        {sla.label}
                      </span>
                      <div className="mt-1 h-1.5 w-28 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className={`h-full ${sla.breached ? "bg-red-500" : sla.atRisk ? "bg-amber-500" : "bg-teal-500"}`}
                          style={{ width: `${sla.pctUsed}%` }}
                        />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section className="mt-8 grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-base font-bold text-slate-900">SLA policy</h2>
          <table className="mt-3 w-full text-left text-sm">
            <thead className="text-xs uppercase text-slate-500">
              <tr>
                <th className="py-2">Priority</th>
                <th>First response</th>
                <th>Resolution</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(Object.keys(SLA_POLICY) as (keyof typeof SLA_POLICY)[]).map((p) => (
                <tr key={p}>
                  <td className="py-2.5">
                    <PriorityBadge priority={p} />
                    <p className="mt-1 max-w-[16rem] text-[11px] text-slate-500">{SLA_POLICY[p].example}</p>
                  </td>
                  <td className="font-medium">{fmtDuration(SLA_POLICY[p].respondMins)}</td>
                  <td className="font-medium">{fmtDuration(SLA_POLICY[p].resolveMins)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-base font-bold text-slate-900">Lab database (PostgreSQL)</h2>
          <p className="mt-1 text-xs text-slate-500">Seeded from schema.sql + seed_data.sql – fictional data.</p>
          <ul className="mt-3 divide-y divide-slate-100 text-sm">
            {counts.map((c) => (
              <li key={c.table_name} className="flex items-center justify-between py-2">
                <code className="rounded bg-slate-100 px-2 py-0.5 text-xs text-slate-700">{c.table_name}</code>
                <span className="font-semibold tabular-nums">{Number(c.rows).toLocaleString("en-US")} rows</span>
              </li>
            ))}
          </ul>
          <Link href="/sql-lab" className="mt-4 inline-block text-sm font-semibold text-teal-700 hover:underline">
            Open the SQL lab →
          </Link>
        </div>
      </section>
    </main>
  );
}
