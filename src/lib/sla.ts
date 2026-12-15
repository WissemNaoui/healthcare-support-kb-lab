import type { Priority } from "@/lib/lab";

export const SLA_POLICY: Record<
  Priority,
  { label: string; respondMins: number; resolveMins: number; example: string }
> = {
  P1: { label: "P1 – Critical", respondMins: 15, resolveMins: 240, example: "System down, no one can work, patient safety risk" },
  P2: { label: "P2 – High", respondMins: 60, resolveMins: 480, example: "Major feature broken, workaround exists / group of users" },
  P3: { label: "P3 – Low", respondMins: 240, resolveMins: 4320, example: "Single user, cosmetic, how-to or reporting request" },
};

export function fmtDuration(totalMins: number): string {
  const m = Math.abs(Math.round(totalMins));
  const d = Math.floor(m / 1440);
  const h = Math.floor((m % 1440) / 60);
  const mm = m % 60;
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${mm}m`;
  return `${mm}m`;
}

export type SlaState = {
  dueAt: Date;
  minsLeft: number;
  breached: boolean;
  atRisk: boolean;
  met: boolean | null;
  pctUsed: number;
  label: string;
};

export function slaState(priority: Priority, openedAt: Date, resolvedAt: Date | null, now = new Date()): SlaState {
  const policy = SLA_POLICY[priority];
  const dueAt = new Date(openedAt.getTime() + policy.resolveMins * 60_000);
  if (resolvedAt) {
    const met = resolvedAt.getTime() <= dueAt.getTime();
    return { dueAt, minsLeft: 0, breached: !met, atRisk: false, met, pctUsed: 100, label: met ? "SLA met" : "SLA missed" };
  }
  const minsLeft = (dueAt.getTime() - now.getTime()) / 60_000;
  const used = (now.getTime() - openedAt.getTime()) / 60_000;
  const pctUsed = Math.min(100, Math.max(0, (used / policy.resolveMins) * 100));
  const breached = minsLeft < 0;
  const atRisk = !breached && pctUsed >= 75;
  return {
    dueAt,
    minsLeft,
    breached,
    atRisk,
    met: null,
    pctUsed,
    label: breached ? `Breached ${fmtDuration(minsLeft)} ago` : `${fmtDuration(minsLeft)} left`,
  };
}
