// Builds reader review items from each backlog source, 1 function per source. Each reads files from a local
// checkout and returns items in the format src/lib/review/items.ts checks.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { basename, join } from "node:path";

import type { ItemIn } from "../../src/lib/review/items.ts";

const GITHUB = "https://github.com/openkannada";

/** 12 hex digits of a SHA-256: keys items by their content, so an added or removed line elsewhere never moves them. */
export const contentKey = (...parts: string[]) => createHash("sha256").update(parts.join("\t")).digest("hex").slice(0, 12);

const unescapeHtml = (s: string) =>
  s.replace(/&(amp|lt|gt|quot|#39|#x27);/g, (_, e: string) => ({ amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'", "#x27": "'" })[e]!);

/** Data lines of a TSV file with their 1-based line numbers, skipping comments and blank lines. */
export function tsvLines(text: string): { n: number; cells: string[] }[] {
  return text
    .split("\n")
    .map((line, i) => ({ n: i + 1, line: line.replace(/\r$/, "") }))
    .filter(({ line }) => line.trim() && !line.startsWith("#"))
    .map(({ n, line }) => ({ n, cells: line.split("\t") }));
}

/** R1: the Nudi verification page, 1 row per line with the original drawn in the Nudi font and our text. */
export function nudiVerification(html: string): ItemIn[] {
  const row = /<tr(?: class=flag)?><td>(\d+)<\/td><td><img alt="original" src="data:image\/png;base64,([A-Za-z0-9+/=]+)"><\/td><td class=kn>([^<]*)<\/td><td>([^<]*)<\/td><td><a href="([^"]+)">source<\/a><\/td><\/tr>/g;
  const items: ItemIn[] = [];
  for (const m of html.matchAll(row)) {
    const n = Number(m[1]);
    const question = unescapeHtml(m[4]!).trim();
    items.push({
      key: `R1/nudi-verification:${contentKey(m[2]!, m[3]!)}`,
      batch: "R1",
      kind: "converter",
      position: n,
      ref: `kannada-nudi-verification.html#${n}`,
      ...(question ? { question } : {}),
      source: { image: { type: "image/png", data: m[2]! }, link: unescapeHtml(m[5]!).replace(/^http:\/\/web\.archive\.org/, "https://web.archive.org") },
      output: { text: unescapeHtml(m[3]!).trim() },
      extras: [{ label: "Font", text: "Baraha ANSI, drawn with Nudi 01 e" }],
    });
  }
  return items;
}

/** Pictures of converter lines from legacy-encodings' review page, by their glyph codes. */
export function legacyImages(reviewHtml: string, lineFiles: string[]): Map<string, string> {
  const byId = new Map<string, string>();
  for (const m of reviewHtml.matchAll(/data-id="([^"]+)"><div class="num">\d+<\/div><img alt="[^"]*" src="data:image\/png;base64,([A-Za-z0-9+/=]+)"/g)) byId.set(m[1]!, m[2]!);
  const byCodes = new Map<string, string>();
  for (const text of lineFiles) {
    const [header, ...rows] = tsvLines(text);
    const id = header!.cells.indexOf("id");
    const codes = header!.cells.indexOf("codes");
    for (const r of rows) {
      const img = byId.get(r.cells[id]!);
      if (img) byCodes.set(r.cells[codes]!.trim(), img);
    }
  }
  return byCodes;
}

/** Where a converter line came from: an archived page or PDF, with the PDF page when the fixture gives one. */
export function sourceLink(source: string): { link?: string; page?: string } {
  const m = /^(https?:\/\/\S+?)(?: page (\d+))?$/.exec(source.trim());
  if (!m) return {};
  let url = m[1]!;
  if (!url.startsWith("https://web.archive.org/") && !url.startsWith("http://web.archive.org/")) url = `https://web.archive.org/web/${url}`;
  url = url.replace(/^http:\/\/web\.archive\.org/, "https://web.archive.org");
  return { link: m[2] ? `${url}#page=${m[2]}` : url, ...(m[2] ? { page: m[2] } : {}) };
}

const LAYOUTS: Record<string, string> = {
  "akruti.tsv": "Akruti",
  "nudi-b.tsv": "Nudi B-Akshara",
  "kan-eng.tsv": "Kan-Eng",
  "shree-lipi.tsv": "Shree-Lipi (Shree-Kan-0850)",
  "nudi.tsv": "Nudi and Baraha ANSI",
};

/** R2 and R12: kannadi's converter fixtures, 1 item per line, with a picture of the original where one exists. */
export function converterFixture(file: string, text: string, batch: "R2" | "R12", images: Map<string, string> = new Map(), firstPosition = 1): ItemIn[] {
  const name = basename(file);
  const github = `${GITHUB}/kannadi/blob/main/crates/kannadi/tests/fixtures/${name}`;
  return tsvLines(text).map(({ n, cells }, i) => {
    const [codes = "", expected = "", source = ""] = cells;
    const { link, page } = sourceLink(source);
    const image = images.get(codes.trim());
    return {
      key: `${batch}/${name}:${contentKey(codes.trim(), expected.trim())}`,
      batch,
      kind: "converter",
      position: firstPosition + i,
      ref: `crates/kannadi/tests/fixtures/${name}:${n}`,
      ...(!link ? { question: "This line has no original page: it was written for kannadi. Mark it Not sure unless the Kannada itself is wrong." } : {}),
      source: { ...(image ? { image: { type: "image/png" as const, data: image } } : {}), link: link ?? `${github}#L${n}` },
      output: { text: expected.trim() },
      extras: [
        { label: "Font", text: LAYOUTS[name] ?? name },
        ...(page ? [{ label: "Page", text: page }] : []),
        ...(!link && source.trim() ? [{ label: "Where it came from", text: source.trim() }] : []),
      ],
    };
  });
}

/** Converter lines a reader can check best come first: with a picture, then with an archived page, then lines
 *  written for kannadi, which have no original to compare. */
export function readersFirst(items: ItemIn[]): ItemIn[] {
  const rank = (it: ItemIn) => (it.source.image ? 0 : it.question ? 2 : 1);
  return items
    .map((it, i) => ({ it, i }))
    .sort((a, b) => rank(a.it) - rank(b.it) || a.i - b.i)
    .map(({ it }, i) => ({ ...it, position: i + 1 }));
}

/** R3: the dictionary check list, 1 item per English word. */
export function dictionaryChecklist(markdown: string): ItemIn[] {
  const items: ItemIn[] = [];
  for (const line of markdown.split("\n")) {
    const cells = line.split("|").map((c) => c.trim());
    // | # | English | Demand rank | Main word on the page | Next on the page | OK | Better word |
    if (cells.length < 8 || !/^\d+$/.test(cells[1]!)) continue;
    const [, n, english, rank, main = "", next] = cells;
    // "ಶಬ್ದ (śabda)": the word is what a reader checks; the transliteration is shown apart.
    const [, word = main, roman] = /^(.*?)\s*\(([^)]*)\)\s*$/.exec(main) ?? [];
    items.push({
      key: `R3/${english}`,
      batch: "R3",
      kind: "dictionary",
      position: Number(n),
      ref: english!,
      source: { text: english!, lang: "en" },
      output: { text: word },
      extras: [
        ...(roman ? [{ label: "In Latin letters", text: roman }] : []),
        ...(next ? [{ label: "Next on the page", text: next }] : []),
        { label: "Search demand rank", text: rank! },
      ],
    });
  }
  return items;
}

/** R8: the analyzer's gold analyses, 1 item per word with all its readings, and the closed-class list, 1 item per entry. */
export function analyses(files: { name: string; text: string }[], closedClass: string): ItemIn[] {
  const items: ItemIn[] = [];
  const tags = `${GITHUB}/kannada-spell/blob/main/docs/tags.md`;
  for (const { name, text } of files) {
    const words = new Map<string, { readings: string[]; notes: string[]; n: number }>();
    for (const { n, cells } of tsvLines(text)) {
      const [word = "", analysis = "", note = ""] = cells;
      const w = words.get(word) ?? { readings: [], notes: [], n };
      w.readings.push(analysis.trim() === "?" ? "? (no analysis)" : analysis.trim());
      if (note.trim()) w.notes.push(note.trim());
      words.set(word, w);
    }
    for (const [word, w] of words) {
      items.push({
        key: `R8/${name}:${word}`,
        batch: "R8",
        kind: "analysis",
        position: items.length + 1,
        ref: `data/gold/${name}:${w.n}`,
        source: { text: word, link: tags },
        output: { text: w.readings.join("\n") },
        extras: w.notes.length ? [{ label: "Note", text: w.notes.join("\n") }] : [],
      });
    }
  }
  for (const { n, cells } of tsvLines(closedClass)) {
    const [form = "", flag = "", lemma = "", pos = "", tagList = ""] = cells;
    items.push({
      key: `R8/closed-class.tsv:${contentKey(form, flag, lemma, pos, tagList)}`,
      batch: "R8",
      kind: "analysis",
      position: items.length + 1,
      ref: `data/closed-class.tsv:${n}`,
      question: "Is this closed-class entry right: its lemma, part of speech, tags and class?",
      source: { text: form, link: tags },
      output: { text: [lemma, pos, tagList].filter(Boolean).join("+") },
      extras: [{ label: "Class", text: flag }],
    });
  }
  return items;
}

interface SuiteItem {
  id: string;
  check: string;
  question: string;
  passage?: string;
  choices: string[];
  answers: string[];
}

/** R11: LLM suite items whose answer key waits on a Kannada reader. */
export function llmSuite(jsonl: string): ItemIn[] {
  const items: ItemIn[] = [];
  for (const line of jsonl.split("\n")) {
    if (!line.trim()) continue;
    const it = JSON.parse(line) as SuiteItem;
    if (it.check !== "needs-reader") continue;
    const letters = it.choices.map((_, i) => String.fromCharCode(65 + i));
    const marked = it.answers.map((a) => (it.choices.length && letters.includes(a) ? `${a}. ${it.choices[letters.indexOf(a)]}` : a)).join("\n");
    items.push({
      key: `R11/${it.id}`,
      batch: "R11",
      kind: "llm",
      position: items.length + 1,
      ref: it.id,
      source: { text: it.question, lang: "en" },
      output: { text: marked },
      extras: [
        ...(it.passage ? [{ label: "Passage", text: it.passage }] : []),
        ...(it.choices.length ? [{ label: "Choices", text: it.choices.map((c, i) => `${letters[i]}. ${c}`).join("\n") }] : []),
      ],
    });
  }
  return items;
}

/** Every batch from local checkouts under `root`, plus the Nudi verification page when its path is given. */
export function buildAll(opts: { root: string; nudiHtml?: string | undefined }): Record<string, ItemIn[]> {
  const read = (...p: string[]) => readFileSync(join(opts.root, ...p), "utf8");
  const fixtures = (name: string) => read("kannadi", "crates", "kannadi", "tests", "fixtures", name);
  let images = new Map<string, string>();
  try {
    const lines = ["akruti", "kan-eng", "nudi-b", "nudi", "shree-lipi"].map((l) => read("legacy-encodings", "benchmark", "lines", `${l}.tsv`));
    images = legacyImages(read("legacy-encodings", "benchmark", "review", "index.html"), lines);
  } catch {
    // Pictures are optional; without the legacy-encodings checkout every line links to its source instead.
  }
  const r12 = readersFirst(["kan-eng.tsv", "nudi-b.tsv", "shree-lipi.tsv"].flatMap((name) => converterFixture(name, fixtures(name), "R12", images)));
  return {
    ...(opts.nudiHtml ? { R1: nudiVerification(readFileSync(opts.nudiHtml, "utf8")) } : {}),
    R2: converterFixture("akruti.tsv", fixtures("akruti.tsv"), "R2", images),
    R3: dictionaryChecklist(read("kannada-dictionary", "docs", "check-list.md")),
    R8: analyses(
      [
        { name: "analyses.tsv", text: read("kannada-spell", "data", "gold", "analyses.tsv") },
        { name: "analyses-test.tsv", text: read("kannada-spell", "data", "gold", "analyses-test.tsv") },
      ],
      read("kannada-spell", "data", "closed-class.tsv"),
    ),
    R11: ["grammar", "numbers"].flatMap((t) => llmSuite(read("kannada-llm-bench", "suite", "items", `${t}.jsonl`))).map((it, i) => ({ ...it, position: i + 1 })),
    R12: r12,
  };
}
