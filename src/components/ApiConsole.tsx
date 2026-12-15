"use client";

import { useEffect, useState } from "react";

export type ApiPreset = { label: string; method: "GET" | "POST"; url: string; body?: string; hint?: string };

type Resp = { status: number; statusText: string; ms: number; body: string };

export default function ApiConsole({ presets }: { presets: ApiPreset[] }) {
  const [active, setActive] = useState(0);
  const [method, setMethod] = useState<"GET" | "POST">(presets[0].method);
  const [url, setUrl] = useState(presets[0].url);
  const [body, setBody] = useState(presets[0].body ?? "");
  const [resp, setResp] = useState<Resp | null>(null);
  const [loading, setLoading] = useState(false);
  const [origin, setOrigin] = useState("http://localhost:3000");

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  function choose(i: number) {
    const p = presets[i];
    setActive(i);
    setMethod(p.method);
    setUrl(p.url);
    setBody(p.body ?? "");
    setResp(null);
  }

  async function send() {
    setLoading(true);
    const t0 = performance.now();
    try {
      const res = await fetch(url, {
        method,
        headers: method === "POST" ? { "Content-Type": "application/json" } : undefined,
        body: method === "POST" ? body : undefined,
      });
      const text = await res.text();
      let pretty = text;
      try {
        pretty = JSON.stringify(JSON.parse(text), null, 2);
      } catch {
        /* not json */
      }
      setResp({ status: res.status, statusText: res.statusText, ms: Math.round(performance.now() - t0), body: pretty });
    } catch {
      setResp({ status: 0, statusText: "Network error", ms: 0, body: "Request failed" });
    } finally {
      setLoading(false);
    }
  }

  const curl =
    method === "GET"
      ? `curl -i ${origin}${url}`
      : `curl -i -X POST ${origin}${url} \\\n  -H "Content-Type: application/json" \\\n  -d '${body.replace(/\s*\n\s*/g, " ")}'`;

  const color = !resp
    ? ""
    : resp.status >= 500
      ? "bg-red-600"
      : resp.status >= 400
        ? "bg-amber-500"
        : resp.status >= 200
          ? "bg-emerald-600"
          : "bg-slate-500";

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="mb-3 flex flex-wrap gap-2">
        {presets.map((p, i) => (
          <button
            key={p.label}
            onClick={() => choose(i)}
            className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
              i === active ? "border-teal-600 bg-teal-600 text-white" : "border-slate-300 bg-white text-slate-700 hover:border-teal-500"
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>
      {presets[active].hint && <p className="mb-3 text-xs text-slate-500">💡 {presets[active].hint}</p>}
      <div className="flex gap-2">
        <select
          value={method}
          onChange={(e) => setMethod(e.target.value as "GET" | "POST")}
          className="rounded-lg border border-slate-300 bg-slate-50 px-2 text-xs font-semibold"
        >
          <option>GET</option>
          <option>POST</option>
        </select>
        <input
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          className="flex-1 rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs outline-none focus:border-teal-500"
        />
        <button
          onClick={send}
          disabled={loading}
          className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-700 disabled:opacity-60"
        >
          {loading ? "Sending…" : "Send"}
        </button>
      </div>
      {method === "POST" && (
        <textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          rows={Math.min(10, Math.max(4, body.split("\n").length))}
          spellCheck={false}
          className="mt-3 w-full rounded-lg border border-slate-300 bg-slate-950 p-3 font-mono text-xs text-amber-100 outline-none focus:border-teal-500"
        />
      )}
      <details className="mt-3">
        <summary className="cursor-pointer text-xs font-medium text-slate-500">Equivalent cURL</summary>
        <pre className="mt-2 overflow-auto rounded-lg bg-slate-100 p-3 text-[11px] text-slate-700">{curl}</pre>
      </details>
      {resp && (
        <div className="mt-3">
          <div className="mb-2 flex items-center gap-3 text-xs">
            <span className={`rounded px-2 py-0.5 font-bold text-white ${color}`}>
              HTTP {resp.status} {resp.statusText}
            </span>
            <span className="text-slate-500">{resp.ms} ms</span>
          </div>
          <pre className="max-h-72 overflow-auto rounded-lg bg-slate-900 p-3 text-xs text-emerald-200">{resp.body}</pre>
        </div>
      )}
    </div>
  );
}
