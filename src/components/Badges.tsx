const PRIORITY_STYLES: Record<string, string> = {
  P1: "bg-red-100 text-red-700 ring-red-200",
  P2: "bg-amber-100 text-amber-800 ring-amber-200",
  P3: "bg-sky-100 text-sky-700 ring-sky-200",
};

const STATUS_STYLES: Record<string, { cls: string; label: string }> = {
  OPEN: { cls: "bg-slate-100 text-slate-700 ring-slate-200", label: "Open" },
  IN_PROGRESS: { cls: "bg-blue-100 text-blue-700 ring-blue-200", label: "In progress" },
  ESCALATED_L2: { cls: "bg-violet-100 text-violet-700 ring-violet-200", label: "Escalated L2" },
  RESOLVED: { cls: "bg-emerald-100 text-emerald-700 ring-emerald-200", label: "Resolved" },
};

export function PriorityBadge({ priority }: { priority: string }) {
  return (
    <span className={`inline-flex rounded-md px-2 py-0.5 text-xs font-bold ring-1 ring-inset ${PRIORITY_STYLES[priority] ?? ""}`}>
      {priority}
    </span>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const s = STATUS_STYLES[status] ?? STATUS_STYLES.OPEN;
  return <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${s.cls}`}>{s.label}</span>;
}
