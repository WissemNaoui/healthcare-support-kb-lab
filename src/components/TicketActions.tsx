"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

type Action = "start" | "apply_fix" | "escalate" | "resolve" | "reopen";

export default function TicketActions({
  ticketId,
  status,
  fixLabel,
}: {
  ticketId: number;
  status: string;
  fixLabel?: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<Action | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function act(action: Action) {
    setBusy(action);
    setMsg(null);
    try {
      const res = await fetch(`/api/tickets/${ticketId}/action`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = await res.json();
      setMsg({ ok: res.ok, text: data.message ?? data.error ?? "Done" });
      router.refresh();
    } catch {
      setMsg({ ok: false, text: "Network error" });
    } finally {
      setBusy(null);
    }
  }

  const resolved = status === "RESOLVED";
  const btn = "w-full rounded-lg px-3 py-2 text-sm font-semibold transition disabled:opacity-50";

  return (
    <div className="space-y-2">
      {fixLabel && !resolved && (
        <button onClick={() => act("apply_fix")} disabled={busy !== null} className={`${btn} bg-teal-600 text-white hover:bg-teal-700`}>
          {busy === "apply_fix" ? "Applying…" : `🛠 ${fixLabel}`}
        </button>
      )}
      {status === "OPEN" && (
        <button onClick={() => act("start")} disabled={busy !== null} className={`${btn} border border-slate-300 bg-white text-slate-700 hover:bg-slate-50`}>
          ▶ Start working
        </button>
      )}
      {!resolved && status !== "ESCALATED_L2" && (
        <button onClick={() => act("escalate")} disabled={busy !== null} className={`${btn} border border-violet-300 bg-violet-50 text-violet-800 hover:bg-violet-100`}>
          ⬆ Escalate to L2
        </button>
      )}
      {!resolved && (
        <button onClick={() => act("resolve")} disabled={busy !== null} className={`${btn} bg-emerald-600 text-white hover:bg-emerald-700`}>
          ✔ Mark resolved
        </button>
      )}
      {(resolved || status === "ESCALATED_L2") && (
        <button onClick={() => act("reopen")} disabled={busy !== null} className={`${btn} border border-slate-300 bg-white text-slate-700 hover:bg-slate-50`}>
          ↺ Re-open ticket
        </button>
      )}
      {msg && (
        <p className={`rounded-lg px-3 py-2 text-xs ${msg.ok ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"}`}>{msg.text}</p>
      )}
    </div>
  );
}
