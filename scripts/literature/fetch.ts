// Downloads the wikitext of every page in the literature sources into .cache/literature, 1 file per source, with
// each page's revision id, so the corpus records exactly what it was built from:
// node scripts/literature/fetch.ts [source id ...]
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { SOURCES, type Source } from "../../src/content/literature/sources.ts";

export interface RawPage {
  title: string;
  pageid: number;
  revid: number;
  timestamp: string;
  wikitext: string;
  categories: string[];
}

const CACHE = ".cache/literature";
const AGENT = "openkannada-literature/1.0 (https://openkannada.org/about/)";

async function api(wiki: string, params: Record<string, string>): Promise<any> {
  const body = new URLSearchParams({ format: "json", formatversion: "2", ...params });
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(`https://${wiki}/w/api.php`, { method: "POST", body, headers: { "user-agent": AGENT } });
    if (res.ok) return res.json();
    if (attempt === 4) throw new Error(`${res.status} from ${wiki} for ${params.action} ${params.list ?? params.prop ?? ""}`);
    await new Promise((r) => setTimeout(r, 2000 * attempt));
  }
}

/** Pages in the main namespace of a category and of its subcategories, by title. */
async function categoryTitles(wiki: string, category: string, seen = new Set<string>()): Promise<string[]> {
  if (seen.has(category)) return [];
  seen.add(category);
  const titles: string[] = [];
  let cont: Record<string, string> = {};
  do {
    const d = await api(wiki, { action: "query", list: "categorymembers", cmtitle: category, cmlimit: "500", cmprop: "title|ns", ...cont });
    for (const m of d.query.categorymembers) {
      if (m.ns === 0) titles.push(m.title);
      if (m.ns === 14) titles.push(...(await categoryTitles(wiki, m.title, seen)));
    }
    cont = d.continue ?? {};
  } while (Object.keys(cont).length);
  return titles;
}

async function pages(wiki: string, titles: string[]): Promise<RawPage[]> {
  const out: RawPage[] = [];
  for (let i = 0; i < titles.length; i += 50) {
    const d = await api(wiki, {
      action: "query",
      titles: titles.slice(i, i + 50).join("|"),
      prop: "revisions|categories",
      rvprop: "content|ids|timestamp",
      rvslots: "main",
      cllimit: "max",
      redirects: "1",
    });
    for (const p of d.query.pages) {
      const rev = p.revisions?.[0];
      if (!rev) continue;
      out.push({
        title: p.title,
        pageid: p.pageid,
        revid: rev.revid,
        timestamp: rev.timestamp,
        wikitext: rev.slots.main.content,
        categories: (p.categories ?? []).map((c: { title: string }) => c.title.replace(/^[^:]+:/, "")),
      });
    }
  }
  return out;
}

async function fetchSource(source: Source): Promise<RawPage[]> {
  const titles = new Set(source.titles ?? []);
  for (const category of source.categories ?? []) for (const t of await categoryTitles(source.wiki, `Category:${category}`)) titles.add(t);
  for (const t of source.exclude ?? []) titles.delete(t);
  const got = await pages(source.wiki, [...titles].sort());
  return got.sort((a, b) => a.pageid - b.pageid);
}

if (import.meta.main) {
  mkdirSync(CACHE, { recursive: true });
  const wanted = process.argv.slice(2);
  for (const source of SOURCES.filter((s) => !wanted.length || wanted.includes(s.id))) {
    const got = await fetchSource(source);
    writeFileSync(join(CACHE, `${source.id}.json`), JSON.stringify(got));
    console.log(`${source.id}: ${got.length} pages`);
  }
}
