// Searching the library's index: Kannada words by their search keys, Latin spellings by how they sound, and
// author and shelf names in English or Kannada as filters. The page and the tests run it alike.

import { type Doc, type Meta, keyFile, soundFile, ungaps } from "./search-index.ts";

export interface QueryAnalyzer {
  keys(text: string): string[];
  /** The medium sound-alike key of a Kannada word. */
  sound(word: string): string;
  /** The medium sound-alike key of a word in Latin letters. */
  latinSound(word: string): string;
}

/** Reads 1 index file by name, such as "meta" or "k-0cac"; null when there is no such file. */
export type Load = (name: string) => Promise<unknown>;

export interface Hit {
  doc: Doc;
  /** How many of the query's words the text has. */
  matched: number;
}

export interface Results {
  authors: Meta["authors"];
  shelves: Meta["shelves"];
  hits: Hit[];
  total: number;
  /** Every search key the query matched, to mark them in the results. */
  keys: Set<string>;
}

/** Latin words that only say what kind of page is wanted. */
const NOISE = new Set(["kannada", "in", "of", "the", "and", "by", "a", "an", "lyrics", "text", "pdf", "with", "meaning", "all", "list", "best", "famous", "on", "about"]);
const KANNADA = /[ಀ-೿]/;

const norm = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, " ").trim();

/** The query with every author and shelf name it holds taken out, longest names first. */
export function filters(query: string, meta: Meta): { authors: Meta["authors"]; shelves: Meta["shelves"]; rest: string } {
  let rest = ` ${norm(query)} `;
  const names: { name: string; author?: Meta["authors"][number]; shelf?: Meta["shelves"][number] }[] = [
    ...meta.authors.flatMap((author) => [author.en, author.kn, ...author.aliases].map((name) => ({ name: norm(name), author }))),
    ...meta.shelves.flatMap((shelf) => [shelf.en, shelf.kn, shelf.id.replace(/-/g, " "), ...shelf.aliases].map((name) => ({ name: norm(name), shelf }))),
  ].sort((a, b) => b.name.length - a.name.length);
  const authors = new Set<Meta["authors"][number]>();
  const shelves = new Set<Meta["shelves"][number]>();
  for (const { name, author, shelf } of names) {
    if (!name || !rest.includes(` ${name} `)) continue;
    rest = rest.replace(` ${name} `, " ");
    if (author) authors.add(author);
    if (shelf) shelves.add(shelf);
  }
  return { authors: [...authors], shelves: [...shelves], rest: rest.trim() };
}

/** Words this long also match the longer words they start, as ಕೂಡಲಸಂಗಮ matches ಕೂಡಲಸಂಗಮದೇವ. */
const PREFIX = 5;
const MAX_KEYS = 60;

/**
 * The search keys 1 query word can mean: its own key, the keys of the words that sound like it, and for a long
 * word the keys it starts. A key file holds every key sharing its first 2 characters and a sound file every sound
 * sharing its first 3 letters, so prefixes cost no extra file.
 */
async function termKeys(word: string, analyzer: QueryAnalyzer, load: Load): Promise<string[]> {
  const kannada = KANNADA.test(word);
  const out = new Set<string>();
  for (const key of kannada ? analyzer.keys(word) : []) {
    out.add(key);
    if ([...key].length < PREFIX) continue;
    const file = ((await load(keyFile(key))) as Record<string, number[]> | null) ?? {};
    for (const k of Object.keys(file)) if (k.startsWith(key) && out.size < MAX_KEYS) out.add(k);
  }
  const sound = kannada ? analyzer.sound(word) : analyzer.latinSound(word);
  if (sound) {
    const file = ((await load(soundFile(sound))) as Record<string, string[]> | null) ?? {};
    for (const [s, keys] of Object.entries(file)) {
      if (s !== sound && !(s.startsWith(sound) && sound.length >= PREFIX + 1)) continue;
      for (const k of keys) if (out.size < MAX_KEYS || s === sound) out.add(k);
    }
  }
  return [...out];
}

async function docsFor(keys: string[], load: Load): Promise<Set<number>> {
  const out = new Set<number>();
  const files = await Promise.all(keys.map((key) => load(keyFile(key)) as Promise<Record<string, number[]> | null>));
  keys.forEach((key, i) => {
    for (const n of ungaps(files[i]?.[key] ?? [])) out.add(n);
  });
  return out;
}

async function docAt(n: number, meta: Meta, load: Load): Promise<Doc> {
  const chunk = (await load(`d-${Math.floor(n / meta.chunk)}`)) as Doc[];
  return chunk[n % meta.chunk]!;
}

/**
 * Texts with every word of the query, or, when none has all, those with the most. Ranked by words matched,
 * then by whether the heading has them, then in library order.
 */
export async function search(query: string, analyzer: QueryAnalyzer, load: Load, limit = 30): Promise<Results> {
  const meta = (await load("meta")) as Meta;
  const files = new Set(meta.files);
  const all = load;
  load = (name) => (/^[ks]-/.test(name) && !files.has(name) ? Promise.resolve(null) : all(name));
  const { authors, shelves, rest } = filters(query, meta);
  const words = rest.split(" ").filter((w) => w && (KANNADA.test(w) || (w.length > 1 && !NOISE.has(w))));
  const keys = new Set<string>();
  const counts = new Map<number, number>();
  for (const word of words) {
    const wordKeys = await termKeys(word, analyzer, load);
    for (const k of wordKeys) keys.add(k);
    for (const n of await docsFor(wordKeys, load)) counts.set(n, (counts.get(n) ?? 0) + 1);
  }
  // Kannada writes compounds as 1 word, so "kudala sangama" also means ಕೂಡಲಸಂಗಮ; texts with it match every word.
  if (words.length > 1 && words.every((w) => !KANNADA.test(w))) {
    const joined = await termKeys(words.join(""), analyzer, load);
    const docs = await docsFor(joined, load);
    if (docs.size) {
      for (const k of joined) keys.add(k);
      for (const n of docs) counts.set(n, words.length);
    }
  }
  const authorIndex = new Set(authors.map((a) => meta.authors.indexOf(a)));
  const shelfIds = shelves.map((s) => s.id);
  // Filters apply before choosing between all words and most words, so a filter never empties a partial match.
  const kept: Hit[] = [];
  // Every chunk a hit is in, fetched at once rather than 1 after another.
  await Promise.all([...new Set([...counts.keys()].map((n) => Math.floor(n / meta.chunk)))].map((c) => load(`d-${c}`)));
  for (const [n, matched] of [...counts].sort(([a], [b]) => a - b)) {
    const doc = await docAt(n, meta, load);
    if (authorIndex.size && !authorIndex.has(doc[2])) continue;
    if (shelfIds.length && !shelfIds.some((s) => doc[0].startsWith(`${s}/`))) continue;
    kept.push({ doc, matched });
  }
  const best = Math.max(0, ...kept.map((h) => h.matched));
  const hits = kept.filter((h) => h.matched === words.length || (best < words.length && h.matched === best));
  // Every hit is ranked before the slice, so "Show more" only adds to the list and never reorders it.
  const inHeading = new Map(hits.map((h) => [h, analyzer.keys(h.doc[1]).filter((k) => keys.has(k)).length]));
  hits.sort((a, b) => b.matched - a.matched || inHeading.get(b)! - inHeading.get(a)!);
  const total = hits.length;
  return { authors, shelves, hits: hits.slice(0, limit), total, keys };
}

/** The ranges of a text's tokens that a search matched, from analyze()'s keys and offsets, each range once. */
export function markRanges(found: string[], offsets: ArrayLike<number>, keys: Set<string>): [number, number][] {
  const out: [number, number][] = [];
  let at = 0;
  found.forEach((key, i) => {
    // Tokens of 1 word in 2 scripts share their range.
    if (!keys.has(key) || offsets[2 * i]! < at) return;
    out.push([offsets[2 * i]!, offsets[2 * i + 1]!]);
    at = offsets[2 * i + 1]!;
  });
  return out;
}
