// The shape of the library's texts, as scripts/literature/corpus.ts writes them to data/literature.

export type Kind = "vachana" | "tripadi" | "pada" | "tatvapada" | "sandhi" | "proverb" | "poem";

/** A verse of a long poem, numbered as in its source. */
export interface Verse {
  n: number;
  lines: string[];
}

export interface Text {
  /** The page's path without slashes, such as "vachanagalu/basavanna/anka-kanda-kolase". */
  id: string;
  kind: Kind;
  /** An author id from authors.ts; proverbs have none. */
  author?: string;
  title: string;
  /** Stanzas of lines. A vachana is 1 stanza of 1 line: it is prose. */
  stanzas: string[][];
  /** The numbered verses of a sandhi. */
  verses?: Verse[];
  /** The number the source gives the text, such as a tripadi's place in its collection. */
  n?: number;
  /** A song's raga and tala, such as "ರಾಗ ಮುಖಾರಿ, ತಾಳ ಅಟ್ಟ". */
  music?: string;
  /** The collection, topic or book part the text belongs to, as named in its source. */
  group?: string;
  source: { wiki: string; title: string; revid: number };
}
