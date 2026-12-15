import SqlLab from "@/components/SqlLab";
import { getSchemaInfo } from "@/lib/lab";

export const dynamic = "force-dynamic";

export default async function SqlLabPage() {
  const { columns, indexes } = await getSchemaInfo();
  const tables = Array.from(new Set(columns.map((c) => c.table_name)));

  return (
    <main className="mx-auto max-w-6xl px-5 py-8">
      <h1 className="text-2xl font-bold text-slate-900">SQL lab</h1>
      <p className="mt-1 max-w-2xl text-sm text-slate-600">
        Free-form, read-only console against the lab PostgreSQL database. Only a single SELECT / WITH / EXPLAIN statement is accepted, it runs in a
        READ ONLY transaction with a 10 s timeout.
      </p>
      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_320px]">
        <SqlLab />
        <aside className="space-y-3">
          <h2 className="text-sm font-bold text-slate-900">Schema reference</h2>
          {tables.map((t) => (
            <details key={t} className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm" open={["patients", "appointments", "insurance_claims", "app_users"].includes(t)}>
              <summary className="cursor-pointer font-mono text-sm font-semibold text-teal-800">{t}</summary>
              <ul className="mt-2 space-y-0.5 text-xs">
                {columns
                  .filter((c) => c.table_name === t)
                  .map((c) => (
                    <li key={c.column_name} className="flex justify-between gap-2">
                      <span className="font-mono text-slate-800">{c.column_name}</span>
                      <span className="text-slate-400">{c.data_type}</span>
                    </li>
                  ))}
              </ul>
              <p className="mt-2 border-t border-slate-100 pt-2 text-[11px] text-slate-500">
                Indexes: {indexes.filter((i) => i.tablename === t).map((i) => i.indexname).join(", ") || "none"}
              </p>
            </details>
          ))}
        </aside>
      </div>
    </main>
  );
}
