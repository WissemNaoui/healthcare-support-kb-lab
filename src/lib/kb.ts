import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

export type KbMeta = {
  slug: string;
  id: string;
  title: string;
  category: string;
  tickets: number[];
  audience: string;
  summary: string;
};

export type KbArticle = KbMeta & { body: string };

const KB_DIR = path.join(process.cwd(), "kb-articles");

function parse(slug: string, raw: string): KbArticle {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  const meta: Record<string, string> = {};
  let body = raw;
  if (match) {
    for (const line of match[1].split(/\r?\n/)) {
      const i = line.indexOf(":");
      if (i > 0) meta[line.slice(0, i).trim()] = line.slice(i + 1).trim();
    }
    body = match[2];
  }
  return {
    slug,
    id: meta.id ?? slug,
    title: meta.title ?? slug,
    category: meta.category ?? "General",
    tickets: (meta.related_tickets ?? "")
      .split(",")
      .map((s) => parseInt(s.trim(), 10))
      .filter((n) => !Number.isNaN(n)),
    audience: meta.audience ?? "L1 Support Agent",
    summary: meta.summary ?? "",
    body,
  };
}

export function listKb(): KbMeta[] {
  return readdirSync(KB_DIR)
    .filter((f) => f.endsWith(".md"))
    .sort()
    .map((f) => {
      const { body: _body, ...meta } = parse(f.replace(/\.md$/, ""), readFileSync(path.join(KB_DIR, f), "utf8"));
      void _body;
      return meta;
    });
}

export function getKb(slug: string): KbArticle | null {
  if (!/^[a-z0-9-]+$/i.test(slug)) return null;
  try {
    return parse(slug, readFileSync(path.join(KB_DIR, `${slug}.md`), "utf8"));
  } catch {
    return null;
  }
}

export function kbForTicket(ticketId: number): KbMeta[] {
  return listKb().filter((k) => k.tickets.includes(ticketId));
}
