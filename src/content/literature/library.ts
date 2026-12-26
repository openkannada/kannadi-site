// The library's shelves, its pages and their words, built from the texts in data/literature.

import kumaravyasa from "../../../data/literature/kumaravyasa.json" with { type: "json" };
import poem from "../../../data/literature/poem.json" with { type: "json" };
import proverb from "../../../data/literature/proverb.json" with { type: "json" };
import song from "../../../data/literature/song.json" with { type: "json" };
import vachana from "../../../data/literature/vachana.json" with { type: "json" };
import { AUTHORS, authorById, type Author } from "./authors.ts";
import { HUB, SHELVES, type Shelf } from "./shelves.ts";
import type { Kind, Text } from "./types.ts";

export { HUB, INDEXED, SHELVES, isLibraryPath, isUnlisted, type Shelf } from "./shelves.ts";

/** Texts on 1 list page. */
export const PER_PAGE = 100;

export const TEXTS: Text[] = [...vachana, ...song, ...kumaravyasa, ...poem, ...proverb] as Text[];

const NAMES: Partial<Record<Kind, string>> = { tripadi: "tripadi", pada: "song", tatvapada: "tatvapada", vachana: "vachana", sandhi: "sandhi", proverb: "proverb", poem: "poem" };

export function shelfOf(text: Text): Shelf {
  const id = text.id.slice(0, text.id.indexOf("/"));
  const shelf = SHELVES.find((s) => s.id === id);
  if (!shelf) throw new Error(`${text.id} is on no shelf`);
  return shelf;
}

export function authorOf(text: Text): Author | undefined {
  return text.author ? authorById(text.author) : undefined;
}

/** The texts on a shelf, in their data order. */
export function onShelf(shelf: Shelf, texts: Text[] = TEXTS): Text[] {
  return texts.filter((t) => t.id.startsWith(`${shelf.id}/`));
}

/** The authors with texts on a shelf, most texts first, each with their count. */
export function authorsOn(shelf: Shelf, texts: Text[] = TEXTS): { author: Author; count: number }[] {
  const counts = new Map<string, number>();
  for (const t of onShelf(shelf, texts)) if (t.author) counts.set(t.author, (counts.get(t.author) ?? 0) + 1);
  return AUTHORS.filter((a) => counts.has(a.id))
    .map((author) => ({ author, count: counts.get(author.id)! }))
    .sort((a, b) => b.count - a.count);
}

/** The heading a text is listed under: its first line, numbered when another text starts the same way. */
export function heading(text: Text): string {
  const repeat = text.id.match(/-(\d+)$/)?.[1];
  return repeat && !text.id.startsWith("kumaravyasa-bharata/") ? `${text.title} (${repeat})` : text.title;
}

const SEGMENTER = new Intl.Segmenter("kn", { granularity: "grapheme" });
const graphemes = (s: string) => [...SEGMENTER.segment(s)].map((g) => g.segment);

/** Text cut at a word boundary to at most `max` graphemes, with an ellipsis when cut. */
export function clip(text: string, max: number): string {
  const g = graphemes(text);
  if (g.length <= max) return text;
  const cut = g.slice(0, max - 1).join("");
  const space = cut.lastIndexOf(" ");
  return `${(space > cut.length / 2 ? cut.slice(0, space) : cut).replace(/[\s,.;:]+$/, "")}…`;
}

/** What 1 text is, in English, for its title and byline: "Basavanna's vachana". */
export function kindName(text: Text): string {
  const name = NAMES[text.kind] ?? "text";
  const author = authorOf(text);
  return author ? `${author.en}'s ${name}` : `Kannada ${name}`;
}

/** The whole text as lines, stanzas apart by a blank line, verses numbered. */
export function plainText(text: Text): string {
  const stanzas = text.stanzas.map((s) => s.join("\n"));
  const verses = (text.verses ?? []).map((v) => `${v.lines.join("\n")} ${v.n}`);
  return [...stanzas, ...verses].join("\n\n");
}

/** Whether a text keeps the square brackets its printed edition's editors put around what they added. */
export const hasEditorsBrackets = (text: Text) => [...text.stanzas.flat(), ...(text.verses ?? []).flatMap((v) => v.lines)].some((l) => l.includes("["));

export const SHARE_MAX = 1000;

/** What a share link carries: a short text whole, a long one clipped, and a sandhi by its name. */
export function shareText(text: Text): string {
  if (text.verses) return `${heading(text)}\n${kindName(text)}`;
  return clip([text.music, plainText(text)].filter(Boolean).join("\n\n"), SHARE_MAX);
}

export interface Meta {
  title: string;
  description: string;
}

/** A text page's title and meta description, which seo-smoke holds to 70 to 160 characters. */
export function textMeta(text: Text): Meta {
  const title = `${heading(text)} | ${kindName(text)}`;
  const body = plainText(text).replace(/\s+/g, " ");
  const repeat = heading(text).match(/ \((\d+)\)$/)?.[0] ?? "";
  const tail = text.kind === "proverb" ? ` A Kannada proverb${repeat} to read, copy and share.` : ` ${kindName(text)}${repeat}, to read, copy and share.`;
  const description = `${clip(body, 160 - graphemes(tail).length)}${tail}`;
  return { title, description: graphemes(description).length < 70 ? `${description} From the Open Kannada library.` : description };
}

/** The path of a list page: page 1 is the shelf or author path itself. */
export function listPath(base: string, page: number): string {
  return page === 1 ? `/${base}/` : `/${base}/${page}/`;
}

export type Route =
  | { type: "shelf"; shelf: Shelf; page: number; pages: number; items: Text[] }
  | { type: "author"; shelf: Shelf; author: Author; page: number; pages: number; items: Text[] }
  | { type: "text"; shelf: Shelf; text: Text; prev?: Text | undefined; next?: Text | undefined };

function pages(base: string, list: Text[], make: (page: number, pages: number, items: Text[]) => Route): { path: string; route: Route }[] {
  const count = Math.max(1, Math.ceil(list.length / PER_PAGE));
  return Array.from({ length: count }, (_, i) => ({ path: listPath(base, i + 1), route: make(i + 1, count, list.slice(i * PER_PAGE, (i + 1) * PER_PAGE)) }));
}

/** Every page on a shelf, by path: the shelf, its authors, and 1 page per text with its neighbors. */
export function shelfRoutes(shelf: Shelf, texts: Text[] = TEXTS): { path: string; route: Route }[] {
  const all = onShelf(shelf, texts);
  const out = shelf.byAuthor
    ? [{ path: `/${shelf.id}/`, route: { type: "shelf", shelf, page: 1, pages: 1, items: [] } as Route }]
    : pages(shelf.id, all, (page, count, items) => ({ type: "shelf", shelf, page, pages: count, items }));
  const groups = shelf.byAuthor ? authorsOn(shelf, texts).map(({ author }) => all.filter((t) => t.author === author.id)) : [all];
  for (const list of groups) {
    const author = authorOf(list[0]!);
    if (shelf.byAuthor && author) out.push(...pages(`${shelf.id}/${author.id}`, list, (page, count, items) => ({ type: "author", shelf, author, page, pages: count, items })));
    list.forEach((text, i) => out.push({ path: `/${text.id}/`, route: { type: "text", shelf, text, prev: list[i - 1], next: list[i + 1] } }));
  }
  return out;
}


const GENRE_WORD: Record<Author["genre"], string> = { vachana: "vachana", tripadi: "tripadi", pada: "song", tatvapada: "tatvapada", kavya: "sandhi", poem: "poem" };

/** "1 vachana", "12 vachanas". */
export function count(n: number, one: string): string {
  return `${n.toLocaleString("en-US")} ${one}${n === 1 ? "" : "s"}`;
}

/** What an author's texts are called: "vachana", "tripadi", "song". */
export function authorWord(author: Author): string {
  return GENRE_WORD[author.genre];
}

export interface PageWords extends Meta {
  h1: string;
  /** The Kannada name beside the heading. */
  h1Kn?: string;
  /** The line under the heading. */
  lead: string;
}

/** The title, description, heading and lead of a library page. */
export function routeMeta(route: Route): PageWords {
  const page = route.type === "text" ? 1 : route.page;
  const onPage = page > 1 ? `, page ${page}` : "";
  const pagePrefix = page > 1 ? `Page ${page}. ` : "";
  if (route.type === "text") return { ...textMeta(route.text), h1: heading(route.text), lead: "" };
  const { shelf } = route;
  if (route.type === "author") {
    const { author } = route;
    const n = onShelf(shelf).filter((t) => t.author === author.id).length;
    const word = authorWord(author);
    return {
      title: `${author.en} ${word}s in Kannada (${author.kn})${onPage}`,
      description: clip(`${pagePrefix}Read ${count(n, word)} by ${author.en} (${author.kn}), ${author.lived}, in Kannada script. ${n === 1 ? "Copy it, or share it on WhatsApp." : "Copy any of them, or share one on WhatsApp."}`, 160),
      h1: `${author.en}'s ${word}s`,
      h1Kn: author.kn,
      lead: `${count(n, word)} by ${author.en}, ${author.lived}.`,
    };
  }
  const n = onShelf(shelf).length;
  return {
    title: `${shelf.en} in Kannada (${shelf.kn})${onPage}`,
    description: clip(`${pagePrefix}${shelf.short ?? shelf.intro} ${count(n, shelf.one)} in Kannada script, each to read, copy and share.`, 160),
    h1: shelf.en,
    h1Kn: shelf.kn,
    lead: `${shelf.intro} ${count(n, shelf.one)}.`,
  };
}

/** A shelf's pages as Astro static paths, for src/pages/<shelf>/[...path].astro. */
export function libraryPaths(id: string): { params: { path: string | undefined }; props: { path: string; route: Route } }[] {
  const shelf = SHELVES.find((s) => s.id === id);
  if (!shelf) throw new Error(`no shelf ${id}`);
  return shelfRoutes(shelf).map(({ path, route }) => ({ params: { path: path.split("/").slice(2, -1).join("/") || undefined }, props: { path, route } }));
}

function maxBy<T>(list: T[], f: (x: T) => number): T | undefined {
  return list.reduce<T | undefined>((a, b) => (a === undefined || f(b) > f(a) ? b : a), undefined);
}

/**
 * The library pages scripts/layout-check.ts measures, since every page shares 1 template: the hub, each shelf's
 * first and last list page, the first and last page of its longest author list, the first page of its longest
 * author name, and per shelf its longest text, its longest heading, and a text with a raga line, verses or a number.
 */
export function layoutSample(texts: Text[] = TEXTS): string[] {
  const out = new Set<string>([HUB]);
  for (const shelf of SHELVES) {
    const routes = shelfRoutes(shelf, texts);
    const lists = routes.flatMap(({ path, route }) => (route.type === "text" ? [] : [{ path, route }]));
    const authors = lists.flatMap(({ route }) => (route.type === "author" ? [route] : []));
    const most = maxBy(authors, (r) => r.pages)?.author;
    const named = maxBy(authors, (r) => r.author.en.length + r.author.kn.length)?.author;
    for (const { path, route } of lists) {
      const ends = route.page === 1 || route.page === route.pages;
      if (route.type === "shelf" ? ends : (route.author === most && ends) || (route.author === named && route.page === 1)) out.add(path);
    }
    const on = onShelf(shelf, texts);
    if (!on.length) continue;
    out.add(`/${maxBy(on, (t) => plainText(t).length)!.id}/`);
    out.add(`/${maxBy(on, (t) => heading(t).length)!.id}/`);
    for (const t of [on.find((x) => x.music), on.find((x) => x.verses), on.find((x) => x.n)]) if (t) out.add(`/${t.id}/`);
  }
  return [...out];
}
