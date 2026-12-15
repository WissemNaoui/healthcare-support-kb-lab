"use client";

import { useState } from "react";

type SqlResult = {
  columns: string[];
  rows: Record<string, unknown>[];
  rowCount: number;
  truncated: boolean;
  ms: number;
};

function fmt(v: unknown): string {
  if (v === null || v === undefined) return "NULL";
  if (typeof v === "object") return JSON.stringify(v);
  return String(v);
}

export function ResultTable({ result }: { result: SqlResult }) {
  const isPlan = result.columns.length === 1 && result.columns[0] === "QUERY PLAN";
  return (
    <div className="mt-3">
      <div className="mb-2 flex flex-wrap items-center gap-3 text-xs text-slate-500">
        <span className="rounded bg-emerald-50 px-2 py-0.5 font-medium text-emerald-700">
          {result.rowCount} row{result.rowCount === 1 ? "" : "s"}
        </span>
        <span>{result.ms} ms</span>
        {result.truncated && <span className="text-amber-600">showing first {result.rows.length} rows</span>}
      </div>
      {isPlan ? (
        <pre className="max-h-96 overflow-auto rounded-lg bg-slate-900 p-4 text-xs leading-relaxed text-emerald-200">
          {result.rows.map((r) => fmt(r["QUERY PLAN"])).join("\n")}
        </pre>
      ) : result.rows.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-4 text-sm text-slate-500">
          0 rows returned.
        </div>
      ) : (
        <div className="max-h-96 overflow-auto rounded-lg border border-slate-200">
          <table className="min-w-full text-left text-xs">
            <thead className="sticky top-0 bg-slate-100 text-slate-600">
              <tr>
                {result.columns.map((c) => (
                  <th key={c} className="whitespace-nowrap px-3 py-2 font-semibold">
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white font-mono">
              {result.rows.map((r, i) => (
                <tr key={i} className="hover:bg-teal-50/40">
                  {result.columns.map((c) => (
                    <td key={c} className={`whitespace-nowrap px-3 py-1.5 ${r[c] === null ? "text-slate-400 italic" : "text-slate-800"}`}>
                      {fmt(r[c])}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default function QueryRunner({
  label,
  note,
  initialSql,
  rows = 5,
}: {
  label?: string;
  note?: string;
  initialSql: string;
  rows?: number;
}) {
  const [query, setQuery] = useState(initialSql);
  const [result, setResult] = useState<SqlResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function run() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/sql", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query }),
      });
      const data = await res.json();
      if (!res.ok) {
        setResult(null);
        setError(data.error ?? "Query failed");
      } else {
        setResult(data as SqlResult);
      }
    } catch {
      setError("Network error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      {label && <h4 className="mb-1 text-sm font-semibold text-slate-800">{label}</h4>}
      {note && <p className="mb-2 text-xs text-slate-500">{note}</p>}
      <textarea
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        rows={rows}
        spellCheck={false}
        onKeyDown={(e) => {
          if ((e.metaKey || e.ctrlKey) && e.key === "Enter") run();
        }}
        className="w-full resize-y rounded-lg border border-slate-300 bg-slate-950 p-3 font-mono text-xs leading-relaxed text-sky-100 outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-200"
      />
      <div className="mt-2 flex items-center gap-3">
        <button
          onClick={run}
          disabled={loading}
          className="rounded-lg bg-teal-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-teal-700 disabled:opacity-60"
        >
          {loading ? "Running…" : "▶ Run query"}
        </button>
        <span className="text-[11px] text-slate-400">Read-only · Ctrl/⌘ + Enter</span>
      </div>
      {error && (
        <div className="mt-3 rounded-lg border border-red-200 bg-red-50 p-3 font-mono text-xs text-red-700">{error}</div>
      )}
      {result && <ResultTable result={result} />}
    </div>
  );
}
