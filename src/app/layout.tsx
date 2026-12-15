import type { Metadata } from "next";
import type { ReactNode } from "react";
import NavBar from "@/components/NavBar";
import "./globals.css";

export const metadata: Metadata = {
  title: "Healthcare Support KB Lab",
  description:
    "L1 application-support lab for a healthcare appointment & billing system: SLA tickets, SQL diagnostics, API troubleshooting and knowledge-base runbooks.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">
        <NavBar />
        {children}
        <footer className="mx-auto max-w-6xl px-5 py-10 text-center text-xs text-slate-400">
          Fictional data only · Healthcare Support KB Lab · PostgreSQL · Next.js · Docker-ready
        </footer>
      </body>
    </html>
  );
}
