import Link from "next/link";
import { notFound } from "next/navigation";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { getKb, listKb } from "@/lib/kb";

export const dynamic = "force-dynamic";

export default async function KbArticlePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const article = getKb(slug);
  if (!article) notFound();
  const others = listKb().filter((k) => k.slug !== slug);

  return (
    <main className="mx-auto max-w-6xl px-5 py-8">
      <Link href="/kb" className="text-sm font-medium text-teal-700 hover:underline">
        ← All articles
      </Link>
      <div className="mt-4 grid gap-6 lg:grid-cols-[1fr_260px]">
        <article className="rounded-2xl border border-slate-200 bg-white p-7 shadow-sm">
          <div className="mb-4 flex flex-wrap items-center gap-2 text-xs">
            <span className="rounded-md bg-teal-100 px-2 py-0.5 font-mono font-bold text-teal-800">{article.id}</span>
            <span className="rounded-md bg-slate-100 px-2 py-0.5 text-slate-600">{article.category}</span>
            <span className="text-slate-400">Audience: {article.audience}</span>
          </div>
          <div className="kb-prose">
            <Markdown remarkPlugins={[remarkGfm]}>{article.body}</Markdown>
          </div>
        </article>
        <aside className="space-y-4 lg:sticky lg:top-20 lg:self-start">
          {article.tickets.length > 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <h3 className="mb-2 text-sm font-bold text-slate-900">Related tickets</h3>
              <ul className="space-y-1 text-sm">
                {article.tickets.map((t) => (
                  <li key={t}>
                    <Link href={`/tickets/${t}`} className="font-medium text-teal-700 hover:underline">
                      Ticket #{t}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <h3 className="mb-2 text-sm font-bold text-slate-900">More runbooks</h3>
            <ul className="space-y-1.5 text-sm">
              {others.map((k) => (
                <li key={k.slug}>
                  <Link href={`/kb/${k.slug}`} className="text-slate-700 hover:text-teal-700">
                    <span className="font-mono text-xs text-slate-400">{k.id}</span> {k.title}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </div>
    </main>
  );
}
