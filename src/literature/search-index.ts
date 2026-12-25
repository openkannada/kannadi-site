// The library's search index, built at build time with the same analyzer the page runs, and split into small
// files so a search fetches only the parts its words need.

/** The analyzer's 2 calls the index needs, from kannadi-search-wasm. */
export interface Analyzer {
  /** The search key of each word, with each word's start and end in UTF-16 code units. */
  analyze(text: string): { keys: string[]; offsets: Uint32Array | number[] };
  /** The medium sound-alike key of a Kannada word. */
  sound(word: string): string;
}

/** A text in the results: its path without slashes, its heading, and its author's index in `authors`, or -1. */
export type Doc = [id: string, heading: string, author: number];

export interface Meta {
  /** Docs in each docs file. */
  chunk: number;
  docs: number;
  shelves: { id: string; kn: string; en: string; aliases: string[] }[];
  /** `path` is the author's own page, or the shelf when its texts are not listed by author. */
  authors: { id: string; kn: string; en: string; aliases: string[]; path: string; count: number }[];
  /** Every key and sound file there is, so the page never asks for one that is missing. */
  files: string[];
}

export interface Indexed {
  id: string;
  heading: string;
  author?: string | undefined;
  /** The words to index: the whole text. */
  body: string;
}

export interface SearchIndex {
  docs: Doc[][];
  /** Search key to the docs it is in, as gaps between sorted doc numbers, by file. */
  keys: Map<string, Record<string, number[]>>;
  /** Sound-alike key to the search keys of the words that sound like it, by file. */
  sounds: Map<string, Record<string, string[]>>;
}

export const CHUNK = 500;

/** The file of the keys starting with a key's first 2 characters: "k-0cac-0cb8" for ಬಸ. */
export function keyFile(key: string): string {
  return `k-${[...key.slice(0, 2)].map((c) => (c.codePointAt(0) ?? 0).toString(16).padStart(4, "0")).join("-")}`;
}

/** The file of the sound-alike keys starting with a key's first 3 letters: "s-bas". */
export function soundFile(sound: string): string {
  return `s-${sound.slice(0, 3).replace(/[^a-z0-9]/g, "_") || "_"}`;
}

/** Doc numbers as the gaps between them, which compress better. */
export function gaps(ids: number[]): number[] {
  return ids.map((id, i) => id - (i ? ids[i - 1]! : 0));
}

export function ungaps(deltas: number[]): number[] {
  let at = 0;
  return deltas.map((d) => (at += d));
}

/** The words of a text with their keys, as the analyzer splits them. */
export function words(analyzer: Analyzer, text: string): { word: string; key: string }[] {
  const { keys, offsets } = analyzer.analyze(text);
  return keys.map((key, i) => ({ key, word: text.slice(Number(offsets[2 * i]), Number(offsets[2 * i + 1])) }));
}

export function buildIndex(texts: Indexed[], authorIds: string[], analyzer: Analyzer): SearchIndex {
  const postings = new Map<string, number[]>();
  const sounds = new Map<string, Set<string>>();
  const seenWords = new Set<string>();
  texts.forEach((text, n) => {
    const here = new Set<string>();
    for (const { word, key } of words(analyzer, text.body)) {
      if (!here.has(key)) {
        here.add(key);
        let list = postings.get(key);
        if (!list) postings.set(key, (list = []));
        list.push(n);
      }
      if (seenWords.has(word)) continue;
      seenWords.add(word);
      const sound = analyzer.sound(word);
      if (!sound) continue;
      let set = sounds.get(sound);
      if (!set) sounds.set(sound, (set = new Set()));
      set.add(key);
    }
  });
  const keys = new Map<string, Record<string, number[]>>();
  for (const [key, ids] of [...postings].sort(([a], [b]) => (a < b ? -1 : 1))) {
    const file = keyFile(key);
    (keys.get(file) ?? keys.set(file, {}).get(file)!)[key] = gaps(ids);
  }
  const soundFiles = new Map<string, Record<string, string[]>>();
  for (const [sound, set] of [...sounds].sort(([a], [b]) => (a < b ? -1 : 1))) {
    const file = soundFile(sound);
    (soundFiles.get(file) ?? soundFiles.set(file, {}).get(file)!)[sound] = [...set].sort();
  }
  const docs: Doc[] = texts.map((t) => [t.id, t.heading, t.author ? authorIds.indexOf(t.author) : -1]);
  const chunks = Array.from({ length: Math.ceil(docs.length / CHUNK) }, (_, i) => docs.slice(i * CHUNK, (i + 1) * CHUNK));
  return { docs: chunks, keys, sounds: soundFiles };
}
