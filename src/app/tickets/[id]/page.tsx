import Link from "next/link";
import { notFound } from "next/navigation";
import ApiConsole from "@/components/ApiConsole";
import { PriorityBadge, StatusBadge } from "@/components/Badges";
import CopyBlock from "@/components/CopyBlock";
import QueryRunner from "@/components/QueryRunner";
import TicketActions from "@/components/TicketActions";
import { kbForTicket } from "@/lib/kb";
import { getTicket } from "@/lib/lab";
import { SLA_POLICY, fmtDuration, slaState } from "@/lib/sla";
import { TICKET_CONTENT, buildEscalationTemplate } from "@/lib/tickets-content";

export const dynamic = "force-dynamic";

function Section({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="mb-3 flex items-center gap-2.5 text-base font-bold text-slate-900">
        <span className="grid h-6 w-6 place-items-center rounded-full bg-teal-600 text-xs font-bold text-white">{n}</span>
        {title}
      </h2>
      {children}
    </section>
  );
}

export default async function TicketPage({ params }: { params: Promise<{ id: string }> }) {
  const { id: rawId } = await params;
  const id = parseInt(rawId, 10);
  const content = TICKET_CONTENT[id];
  if (!content) notFound();
  const ticket = await getTicket(id);
  if (!ticket) notFound();

  const sla = slaState(ticket.priority, new Date(ticket.opened_at), ticket.resolved_at ? new Date(ticket.resolved_at) : null);
  const policy = SLA_POLICY[ticket.priority];
  const kb = kbForTicket(id);
  const template = buildEscalationTemplate(ticket, content);
  let n = 0;

  return (
    <main className="mx-auto max-w-6xl px-5 py-8">
      <Link href="/" className="text-sm font-medium text-teal-700 hover:underline">
        ← Back to queue
      </Link>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <span className="font-mono text-lg font-bold text-slate-400">#{ticket.ticket_id}</span>
        <PriorityBadge priority={ticket.priority} />
        <StatusBadge status={ticket.status} />
      </div>
      <h1 className="mt-2 text-2xl font-bold text-slate-900">{ticket.title}</h1>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_300px]">
        <div className="min-w-0 space-y-5">
          <Section n={++n} title="User report &amp; impact">
            <blockquote className="rounded-lg border-l-4 border-teal-500 bg-teal-50 p-3 text-sm italic text-slate-700">{content.userReport}</blockquote>
            <p className="mt-3 text-sm text-slate-700">
              <span className="font-semibold">Impact:</span> {content.impact}
            </p>
          </Section>

          <Section n={++n} title="L1 triage checklist">
            <ol className="list-decimal space-y-1.5 pl-5 text-sm text-slate-700">
              {content.triage.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ol>
          </Section>

          {content.api && (
            <Section n={++n} title="Reproduce via API console (Postman / cURL equivalent)">
              <ApiConsole presets={content.api} />
            </Section>
          )}

          <Section n={++n} title="Diagnostic SQL (read-only – edit and re-run)">
            <div className="space-y-4">
              {content.diagnostics.map((q) => (
                <QueryRunner key={q.label} label={q.label} note={q.note} initialSql={q.sql} rows={Math.min(12, q.sql.split("\n").length + 1)} />
              ))}
            </div>
          </Section>

          {content.evidence && (
            <Section n={++n} title="Terminal evidence (commands &amp; output)">
              <div className="space-y-4">
                {content.evidence.map((e) => (
                  <div key={e.title}>
                    <h4 className="mb-1.5 text-sm font-semibold text-slate-800">{e.title}</h4>
                    <CopyBlock text={e.body} />
                  </div>
                ))}
              </div>
            </Section>
          )}

          <Section n={++n} title="Root cause">
            <p className="text-sm text-slate-700">{content.rootCause}</p>
          </Section>

          <Section n={++n} title="Fix">
            <p className="text-sm font-medium text-slate-800">{content.fix.summary}</p>
            <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-sm text-slate-700">
              {content.fix.steps.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ol>
            {content.fix.sql && (
              <div className="mt-4">
                <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">SQL applied by the fix button</p>
                <CopyBlock text={content.fix.sql} />
              </div>
            )}
            {content.fix.caution && (
              <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">⚠ {content.fix.caution}</p>
            )}
          </Section>

          <Section n={++n} title="Verify the fix">
            <div className="space-y-4">
              {content.verify.map((q) => (
                <QueryRunner key={q.label} label={q.label} note={q.note} initialSql={q.sql} rows={Math.min(10, q.sql.split("\n").length + 1)} />
              ))}
            </div>
          </Section>

          <Section n={++n} title={`L2 escalation hand-off → ${content.escalation.team}`}>
            <p className="mb-3 text-xs text-slate-500">
              Escalate when: <span className="font-medium text-slate-700">{content.escalation.reason}</span>. Copy this into the ticket / email.
            </p>
            <CopyBlock text={template} label="Copy template" />
          </Section>

          <Section n={++n} title="Resolution note (for ticket closure)">
            <p className="text-sm text-slate-700">{content.resolution}</p>
          </Section>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-20 lg:self-start">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <h3 className="text-sm font-bold text-slate-900">SLA · {policy.label}</h3>
            <p className={`mt-2 text-xl font-bold ${sla.met === true ? "text-emerald-600" : sla.breached ? "text-red-600" : sla.atRisk ? "text-amber-600" : "text-slate-900"}`}>
              {sla.label}
            </p>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">
              <div className={`h-full ${sla.breached ? "bg-red-500" : sla.atRisk ? "bg-amber-500" : "bg-teal-500"}`} style={{ width: `${sla.pctUsed}%` }} />
            </div>
            <dl className="mt-3 space-y-1 text-xs text-slate-600">
              <div className="flex justify-between"><dt>First response</dt><dd className="font-medium">{fmtDuration(policy.respondMins)}</dd></div>
              <div className="flex justify-between"><dt>Resolution target</dt><dd className="font-medium">{fmtDuration(policy.resolveMins)}</dd></div>
              <div className="flex justify-between"><dt>Due</dt><dd className="font-medium">{sla.dueAt.toLocaleString("en-GB", { dateStyle: "short", timeStyle: "short", timeZone: "UTC" })} UTC</dd></div>
            </dl>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <h3 className="mb-3 text-sm font-bold text-slate-900">Actions</h3>
            <TicketActions ticketId={id} status={ticket.status} fixLabel={content.fix.sql ? content.fix.buttonLabel : undefined} />
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 text-xs text-slate-600 shadow-sm">
            <h3 className="mb-2 text-sm font-bold text-slate-900">Details</h3>
            <dl className="space-y-1.5">
              <div><dt className="text-slate-400">Category</dt><dd className="font-medium text-slate-800">{ticket.category}</dd></div>
              <div><dt className="text-slate-400">Reported by</dt><dd className="font-medium text-slate-800">{ticket.reported_by}</dd></div>
              <div><dt className="text-slate-400">Assigned to</dt><dd className="font-medium text-slate-800">{ticket.assigned_to}</dd></div>
              <div><dt className="text-slate-400">Expected outcome</dt><dd className="font-medium text-slate-800">{content.expectedOutcome}</dd></div>
            </dl>
          </div>

          {kb.length > 0 && (
            <div className="rounded-2xl border border-teal-200 bg-teal-50 p-4 shadow-sm">
              <h3 className="mb-2 text-sm font-bold text-teal-900">Runbooks</h3>
              <ul className="space-y-1.5 text-sm">
                {kb.map((k) => (
                  <li key={k.slug}>
                    <Link href={`/kb/${k.slug}`} className="font-medium text-teal-800 hover:underline">
                      📘 {k.id}: {k.title}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </aside>
      </div>
    </main>
  );
}
