import Link from "next/link";

const links = [
  { href: "/", label: "Ticket queue" },
  { href: "/kb", label: "Knowledge base" },
  { href: "/sql-lab", label: "SQL lab" },
];

export default function NavBar() {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-3">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-teal-600 text-lg text-white">✚</span>
          <span className="leading-tight">
            <span className="block text-sm font-bold text-slate-900">BrightCare L1 Support Lab</span>
            <span className="block text-[11px] text-slate-500">Healthcare app support · SQL · KB</span>
          </span>
        </Link>
        <nav className="flex gap-1 text-sm font-medium">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className="rounded-lg px-3 py-1.5 text-slate-600 transition hover:bg-slate-100 hover:text-slate-900">
              {l.label}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}
