"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export default function ResetButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function reset() {
    if (!window.confirm("Re-create the lab database from schema.sql + seed_data.sql? All ticket progress and fixes will be reset.")) return;
    setBusy(true);
    try {
      await fetch("/api/lab/reset", { method: "POST" });
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      onClick={reset}
      disabled={busy}
      className="rounded-lg border border-white/30 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white backdrop-blur transition hover:bg-white/20 disabled:opacity-60"
    >
      {busy ? "Re-seeding… (≈3 s)" : "↺ Reset lab data"}
    </button>
  );
}
