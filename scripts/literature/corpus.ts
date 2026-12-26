// Builds the library's texts from the fetched sources: node scripts/literature/corpus.ts
// Reads .cache/literature (from fetch.ts), writes data/literature/<kind>.json, report.json, and moved.json for texts whose
// address changed since the last run.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { AUTHORS, authorFor, authorById, isPublicDomain, type Author } from "../../src/content/literature/authors.ts";
import { SOURCES } from "../../src/content/literature/sources.ts";
import type { Kind, Text, Verse } from "../../src/content/literature/types.ts";
import type { RawPage } from "./fetch.ts";
import { Attested, type Letters, type Repair, brokenAt, checked, isClean, knownOnly, marks, plural, replaceLogged, sure } from "./repair.ts";
import { moves } from "./moves.ts";
import { proverbLines } from "./proverb-lines.ts";
import { links, param, plain, poemBlocks, stanzas } from "./wikitext.ts";

export const DATA = "data/literature";
const CACHE = ".cache/literature";

/** The kannadi functions the build needs: normalization, transliteration to ISO 15919, Nudi glyphs to Unicode, and akshara checks. */
export interface Kannadi extends Letters {
  clean(text: string): string;
  iso(text: string): string;
  nudi(glyphs: string): string;
}

/**
 * Mends what an old Nudi conversion left in some Wikisource vachanas: a Nudi consonant followed by "õ್ಞ" is that
 * consonant with ೌ (Zõ್ಞರಾಸಿ is ಚೌರಾಸಿ), and an "s" or "[s]" after a long vowel sign is the avagraha ಽ.
 */
export function mend(text: string, k: Kannadi, title = "", repairs: Repair[] = []): string {
  const au = replaceLogged(text, /([A-Za-z\u00A1-\u00BF])õ್ಞ/gu, (m) => `${k.nudi(m[1]!)}ೌ`, title, "au in Nudi glyphs", repairs);
  // ಽ follows ಾ, ೇ or ೋ, as in ಸೋಽಹಂ, or lengthens a word's last vowel, as in a song's ಮತ್ತಽ. In a word after a short
  // vowel the s is part of a lost glyph, as in "ಆರೂಡಿsಯ" for ಆರೂಢಿಯ, and so it is after a short vowel sign at a word's end.
  const avagraha = replaceLogged(au, /(?<=[\u0CBE\u0CC7\u0CCB])\[?s\]?(?=[\u0C80-\u0CFF\s,.]|$)|(?<=[\u0C95-\u0CB9\u0CDE])\[?s\]?(?=[\s,.]|$)/gmu, () => "ಽ", title, "avagraha typed as s", repairs);
  // ಂ typed as a virama and the digit ೦, as in "ಜ್೦ಗುಳಿಯ": the digit must not reach the verse numbers.
  return replaceLogged(avagraha, /(?<=\u0CCD)\u0CE6/gu, () => "ಂ", title, "zero for anusvara", repairs);
}

/** A vachana without the edition's numbers: a number before or after it, and a second copy of it after a number. */
export function vachanaText(text: string): string {
  // No vachana has a slash; 1 page has a stray one, as in "ಆದಿಯೆ ಲಿಂಗವು/;".
  let out = text.replace(/\//g, "").replace(/^\(?[0-9೦-೯]+\)?[.।]?\s+/, "").replace(/\s*\|?\(?[0-9೦-೯]+\)?[.।॥|]*$/, "");
  // Some pages give the vachana, its number, then the same vachana unpunctuated: "ಕೂಡಲಸಂಗಮದೇವಾ. 46 ಆಸೆ ಆಮಿಷ…".
  const mid = out.match(/\s\(?[0-9೦-೯]+\)?\s/);
  if (mid && letters(out.slice(0, mid.index)) === letters(out.slice(mid.index! + mid[0].length))) out = out.slice(0, mid.index);
  return once(out);
}

/**
 * A text without a second copy of itself after it, comparing letters only, since some pages give it once plainly and
 * once with line breaks. The second copy may lack the first's opening words, so it must only end the first.
 */
export function once(text: string): string {
  for (const space of text.matchAll(/\s/g)) {
    const first = letters(text.slice(0, space.index));
    const second = letters(text.slice(space.index));
    if (second.length >= Math.max(20, first.length / 2) && first.endsWith(second)) return text.slice(0, space.index).trim();
  }
  return text;
}

/** A Latin slug from Kannada: ISO 15919 with marks dropped, ś and ṣ as sh and c as ch, up to 5 words. */
export function slugify(kannada: string, k: Kannadi): string {
  const latin = k
    .iso(kannada)
    .toLowerCase()
    .replace(/c(h?)/g, (_, h: string) => (h ? "chh" : "ch"))
    .replace(/[śṣ]/g, "sh")
    .replace(/r̥/g, "ru")
    .replace(/ḥ/g, "h")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .split(" ")
    .slice(0, 5)
    .join("-");
  return latin.slice(0, 48).replace(/-[^-]*$/, (m) => (latin.length > 48 ? "" : m)) || "text";
}

/** Gives each text a unique id under its base path, numbering repeats in source order. */
export function assignIds(texts: (Omit<Text, "id"> & { base: string; slug: string })[]): Text[] {
  const seen = new Map<string, number>();
  return texts.map(({ base, slug, ...t }) => {
    const path = `${base}/${slug}`;
    const n = (seen.get(path) ?? 0) + 1;
    seen.set(path, n);
    return { id: n === 1 ? path : `${path}-${n}`, ...t } as Text;
  });
}

const KANNADA_DIGITS = "೦೧೨೩೪೫೬೭೮೯";
/** Only the Kannada letters and signs of a text, to compare 2 copies of it. */
const letters = (s: string) => s.replace(/[^\u0C80-\u0CE5\u0CF0-\u0CFF]/g, "");
const kannadaNumber = (s: string) => Number([...s].map((c) => (/[0-9]/.test(c) ? c : KANNADA_DIGITS.indexOf(c))).join(""));

/** Collapses spaces and removes spaces before punctuation. */
export function tidy(line: string): string {
  return line
    .replace(/[♠♣♥♦❖✦✧★☆]+/g, " ")
    .replace(/\s*[—–]\s*/g, " - ")
    .replace(/\s+/g, " ")
    .replace(/\s+([,.;:!?।॥|])/g, "$1")
    .trim();
}

function src(source: { wiki: string }, page: RawPage) {
  return { wiki: source.wiki, title: page.title, revid: page.revid };
}

type Draft = Omit<Text, "id"> & { base: string; slug: string };
export interface Dropped {
  title: string;
  why: string;
}

// Vachanas: 1 PoemHeader per page, the text in its Pages parameter. Sarvajna's pages hold many tripadis each.
export function vachanas(pages: RawPage[], k: Kannadi, dropped: Dropped[], mended: Repair[] = []): Draft[] {
  const source = SOURCES.find((s) => s.id === "vachana")!;
  const out: Draft[] = [];
  const retitled = new Set<Draft>();
  for (const page of pages) {
    if (/\{\{\s*db/i.test(page.wikitext)) {
      dropped.push({ title: page.title, why: "marked for deletion" });
      continue;
    }
    const named = page.wikitext.match(/\|\s*Author\s*=([^\n|]*)/)?.[1]?.replace(/<br\s*\/?>/gi, "") ?? "";
    const author = authorFor([named, ...page.categories]);
    if (!author) {
      dropped.push({ title: page.title, why: "no known author" });
      continue;
    }
    if (author.id === "sarvajna") {
      out.push(...tripadis(page, author, k, source));
      continue;
    }
    const body = param(page.wikitext, "Pages");
    if (body === undefined) {
      dropped.push({ title: page.title, why: "no PoemHeader text" });
      continue;
    }
    const text = vachanaText(tidy(k.clean(mend(plain(body), k, page.title, mended).replace(/\n/g, " "))));
    if ([...text].length < 20) {
      dropped.push({ title: page.title, why: "too short to be a vachana" });
      continue;
    }
    const heading = tidy(k.clean(page.title)).replace(/[,.;:]+$/, "");
    const fits = headingFits(heading, text);
    const title = fits ? heading : opening(text);
    const draft: Draft = { base: `vachanagalu/${author.id}`, slug: slugify(title, k), kind: "vachana", author: author.id, title, stanzas: [[text]], source: src(source, page) };
    if (!fits) retitled.add(draft);
    out.push(draft);
  }
  // A page whose heading is not its text's may hold a vachana that has its own page: "ಆದಿಯಲಾಗಲಿ" holds "ಆರತವಡಗಿತ್ತೆನ್ನ".
  const kept = out.filter((d) => {
    const twin = retitled.has(d) && out.find((o) => o !== d && o.slug === d.slug && nearly(letters(o.stanzas.flat().join(" ")), letters(d.stanzas.flat().join(" "))));
    if (twin) dropped.push({ title: d.source.title, why: `a heading that is not its text's, over the text of ${twin.source.title}` });
    return !twin;
  });
  return dedupe(kept, dropped);
}

const kannadaWords = (s: string) => s.split(/[^\u0C80-\u0CFF]+/u).filter(Boolean);

/** Whether 2 words differ by at most 1 character added, dropped or changed. */
function nearWord(a: string, b: string): boolean {
  const x = [...a];
  const y = [...b];
  if (Math.abs(x.length - y.length) > 1) return false;
  let i = 0;
  while (i < x.length && i < y.length && x[i] === y[i]) i++;
  const rest = (m: number, n: number) => x.slice(i + m).join("") === y.slice(i + n).join("");
  return rest(1, 1) || rest(1, 0) || rest(0, 1);
}

/**
 * Whether a page's heading belongs to its text: more than half of its words of 3 or more characters are in the text,
 * begin a word of it, or differ from one of its words by 1 character, as in "ಆರತವಡಗಿತ್ತೆನ್ನ" over "ಅರತವಡಗಿತ್ತೆನ್ನ".
 */
export function headingFits(heading: string, text: string): boolean {
  const words = kannadaWords(heading).filter((w) => [...w].length >= 3);
  const inText = kannadaWords(text);
  const joined = inText.join("");
  const fit = words.filter((w) => joined.includes(w) || inText.some((t) => t.startsWith(w) || nearWord(w, t)));
  return !words.length || fit.length * 2 > words.length;
}

/** A heading from a text's opening words: up to 3, stopping at the first mark that ends a phrase. */
export function opening(text: string): string {
  const phrase = text.split(/[,.;:?!।॥]/u)[0]!;
  return phrase.trim().split(/\s+/).slice(0, 3).join(" ");
}

/** Whether 2 texts' letters are the same but for at most 1 in 50 changed. */
function nearly(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > a.length / 50) return false;
  let row = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j]! + 1, next[j - 1]! + 1, row[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length]! <= a.length / 50;
}

// Latin words left in a few tripadis by editors, such as "delete".
const LATIN_WORD = /\s*\b[A-Za-z]+\b/g;

function tripadis(page: RawPage, author: Author, k: Kannadi, source: { wiki: string }): Draft[] {
  const body = plain(page.wikitext.replace(/\[\[(?:ವರ್ಗ|Category):[^\]]*\]\]/g, "").replace(/^ರಚನೆ:.*$/m, "").replace(/^-{4,}$/gm, ""));
  const topic = tidy(k.clean(page.title));
  return stanzas(body)
    .map((lines) => lines.map((l) => tidy(k.clean(l.replace(/\|\|\s*$/, "").replace(LATIN_WORD, "")))).filter(Boolean))
    .filter((lines) => lines.length === 3 && lines[2]!.includes("ಸರ್ವಜ್ಞ"))
    .map((lines) => {
      const numbered = lines[0]!.match(/^([೦-೯0-9]+)\.\s*/);
      if (numbered) lines[0] = lines[0]!.slice(numbered[0].length);
      const title = lines[0]!.replace(/[।॥,.;:?!\s]+$/, "");
      const n = numbered ? kannadaNumber(numbered[1]!) : undefined;
      return { base: `vachanagalu/${author.id}`, slug: slugify(title, k), kind: "tripadi" as Kind, author: author.id, title, stanzas: [lines], ...(n ? { n } : {}), group: topic, source: src(source, page) };
    });
}

/** Texts an old font conversion left with Latin letters are left out, before duplicates are, so a clean copy is kept. */
export function dropGarbled(texts: Draft[], dropped: Dropped[]): Draft[] {
  return texts.filter((t) => {
    const garbled = /[A-Za-z]/.test([t.title, ...t.stanzas.flat(), ...(t.verses ?? []).flatMap((v) => v.lines)].join(" "));
    if (garbled) dropped.push({ title: t.source.title, why: "Latin letters left from an old font conversion" });
    return !garbled;
  });
}

/** Drops a text whose words repeat an earlier text's words exactly. */
export function dedupe(texts: Draft[], dropped: Dropped[]): Draft[] {
  const seen = new Map<string, string>();
  return dropGarbled(texts, dropped).filter((t) => {
    const key = [...t.stanzas.flat(), ...(t.verses ?? []).flatMap((v) => v.lines)].join(" ").replace(/[^ಀ-೿]+/g, "");
    const earlier = seen.get(key);
    if (earlier !== undefined) {
      dropped.push({ title: t.source.title, why: `same text as ${earlier}` });
      return false;
    }
    seen.set(key, t.source.title);
    return true;
  });
}

const DASA_INDEXES = new Set(["ದಾಸ ಸಾಹಿತ್ಯ", "ಕನಕದಾಸರ ಸಾಹಿತ್ಯ", "ಪುರಂದರದಾಸರ ಸಾಹಿತ್ಯ", "ವ್ಯಾಸರಾಯರ ಸಾಹಿತ್ಯ", "ರಾಘವೇಂದ್ರ ತೀರ್ಥರ ಸಾಹಿತ್ಯ", "ಶರೀಫ ಸಾಹಿತ್ಯ", "ಜಗನ್ನಾಥದಾಸರು", "ಹರಿಕಥಾಮೃತಸಾರ"]);
// Categories of a modern recording; such a page lists the singer and the studio with the song.
const RECORDING = /ಗಾಯನ$|ಸಂಗೀತ$/;

// A song's credit line and its raga and tala line, which the page shows apart from the text.
const CREDIT = /^ರಚನೆ|^ರಾಗ\s*:|^-+೦-+$/;
/** "ರಾಗ: ಮುಖಾರಿ ತಾಳ: ಅಟ್ಟ" as "ರಾಗ ಮುಖಾರಿ, ತಾಳ ಅಟ್ಟ". */
export function raga(line: string): string {
  const name = (label: string) => line.match(new RegExp(`${label}\\s*:\\s*([^,;:]+?)[\\s.]*(?:[,;]|ತಾಳ|$)`))?.[1]?.trim();
  return [["ರಾಗ", name("ರಾಗ")], ["ತಾಳ", name("ತಾಳ")]].filter(([, v]) => v).map(([l, v]) => `${l} ${v}`).join(", ");
}

// Songs of the Haridasas and of Shishunala Sharif. Sharif's songs are known by the links on his index page.
// A stanza number mid-line before a refrain cue, or at the end: "ಸ್ಮರಿಸದೆ|| ೧|| -ಮೋಸ", "ಹೋಗಲಾರೆ. ೧||ಪಲ್ಲವಿ||", "ಬೆಣ್ಣೆಯಂತೆ॥ ೧॥".
const STANZA_NUMBERS = [
  /\s*[|॥/]+\s*\(?([0-9೦-೯]+)\)?\s*[|॥/]+\s*(?=[^\s|॥/)])/,
  /(?<=[\s.])([0-9೦-೯]+)(?=\s*[|॥]+\s*[\u0C80-\u0CFF])/,
  /[\s.|॥/]*\(?([0-9೦-೯]+)\)?[\s|॥/]*(?=\)?$)/,
];
const REFRAIN = "(?:ಪ|ಪಲ್ಲವಿ|ಪಲ್ಲ)";
const REFRAIN_END = new RegExp(`[|॥/]+\\s*${REFRAIN}\\s*[|॥/]*\\s*$`);
const ANUPALLAVI_END = /[|॥/]+\s*(?:ಅ\.?\s*ಪ\.?|ಅನು\s*ಪಲ್ಲವಿ)\s*[|॥/]*\s*$/;
// "|೨|" between single bars asks for a line to be sung twice.
const REPEAT = /(?:^|[^|॥/])\|\s*[0-9೦-೯]+\s*\|(?![|॥/])/;

/**
 * A song's stanzas, with their numbers taken off. A stanza number ends its stanza; a repeat mark such as "|೨|"
 * stays, and refrain cues after the number stay with the stanza they close.
 */
export function songStanzas(blocks: string[][]): string[][] {
  const opening = letters(blocks[0]?.[0] ?? "").slice(0, 4);
  // A refrain cue, or a variant reading in brackets.
  const cue = (l: string) => /^[-|॥/(]/.test(l) || (opening.length === 4 && letters(l).startsWith(opening));
  const out: string[][] = [];
  let expected = 1;
  const number = (line: string) => {
    for (const re of STANZA_NUMBERS) {
      const m = line.match(re);
      if (!m) continue;
      const n = kannadaNumber(m[1]!);
      // Between double bars or slashes it is a stanza number, even a misprinted one; bare or between single bars,
      // only when it comes next.
      const ok = REPEAT.test(m[0]) ? n === expected : /[|॥/]/.test(m[0]) || (n >= expected && n <= expected + 3);
      if (!ok) return null;
      const rest = line.slice(m.index! + m[0].length);
      // A refrain mark straight after the number keeps its bars: "ಬಾರೋ||೧||||ಪಲ್ಲವಿ||" becomes "ಬಾರೋ||ಪಲ್ಲವಿ||".
      const join = new RegExp(`^${REFRAIN}\\s*[|॥/]`).test(rest) ? "||" : " ";
      return { n, line: `${line.slice(0, m.index)}${join}${rest}`.replace(/\s+/g, " ").trim().replace(/ \)$/, ")") };
    }
    return null;
  };
  for (const block of blocks) {
    let stanza: string[] = [];
    let closed = false;
    let hold = -1;
    block.forEach((line, i) => {
      if (closed && i > hold && !cue(line)) {
        out.push(stanza);
        stanza = [];
        closed = false;
      }
      const found = number(line);
      if (found) {
        stanza.push(found.line);
        expected = Math.max(expected, found.n + 1);
        closed = true;
      } else stanza.push(line);
      // The refrain at the top is a stanza of its own, with the anupallavi after it when there is one.
      if (!out.length && REFRAIN_END.test(line)) {
        closed = true;
        hold = block.findIndex((l, j) => j > i && ANUPALLAVI_END.test(l));
      }
    });
    if (stanza.length) out.push(stanza);
  }
  return out;
}

/** A refrain cue between slashes, "/ಪ/" or "/ಅ.ಪ/", set between bars as other songs have it, and a slash that ends a half line dropped. */
export function slashes(line: string): string {
  return line.replace(/\s*\/\s*(ಪ|ಅ\.\s*ಪ)\s*\/\s*$/u, "||$1||").replace(/(?<=[\u0C80-\u0CFF])\/$/u, "");
}

export function songs(pages: RawPage[], k: Kannadi, dropped: Dropped[], mended: Repair[] = []): Draft[] {
  const source = SOURCES.find((s) => s.id === "dasa")!;
  const sharifIndex = pages.find((p) => p.title === "ಶರೀಫ ಸಾಹಿತ್ಯ");
  const sharif = new Set(sharifIndex ? links(sharifIndex.wikitext) : []);
  const out: Draft[] = [];
  for (const page of pages) {
    if (DASA_INDEXES.has(page.title)) continue;
    if (page.categories.some((c) => RECORDING.test(c))) {
      dropped.push({ title: page.title, why: "a modern recording's page" });
      continue;
    }
    const author = sharif.has(page.title) ? authorById("shishunala-sharif") : authorFor(page.categories);
    if (!author) {
      dropped.push({ title: page.title, why: "no known author" });
      continue;
    }
    const body = poemBlocks(page.wikitext) ?? page.wikitext.split(/^-{4,}$/m).slice(-1)[0]!.split(/\{\{ಪರಿವಿಡಿ\}\}|^==/m)[0]!;
    let music: string | undefined;
    const blocks = stanzas(plain(body))
      .map((lines) =>
        lines
          .map((l) => slashes(tidy(k.clean(mend(l.replace(/\([^)]*[=A-Za-z][^)]*\)/g, ""), k, page.title, mended))).replace(/^[:*\s]+/, "")))
          .filter((l) => {
            if (/^ರಾಗ\s*:/.test(l)) music ??= raga(l);
            return l && !/[A-Za-z]/.test(l) && !CREDIT.test(l);
          }),
      )
      .filter((lines) => lines.length);
    // The raga line can sit above the poem block.
    music ??= plain(page.wikitext).split("\n").map((l) => tidy(k.clean(l)).replace(/^[:*\s]+/, "")).filter((l) => /^ರಾಗ\s*:/.test(l)).map(raga)[0] || undefined;
    const verses = songStanzas(blocks);
    if (!verses.length) {
      dropped.push({ title: page.title, why: "no text" });
      continue;
    }
    const title = tidy(k.clean(page.title.replace(/^.*? - /, "")));
    const kind: Kind = author.genre === "tatvapada" ? "tatvapada" : "pada";
    const base = kind === "tatvapada" ? `tatvapadagalu/${author.id}` : `dasara-padagalu/${author.id}`;
    out.push({ base, slug: slugify(title, k), kind, author: author.id, title, stanzas: verses, ...(music ? { music } : {}), source: src(source, page) });
  }
  return dedupe(out, dropped);
}

/** Verses as numbered, with a verse printed twice left out, a misprinted number put back in sequence, and verses run together split apart. */
export function fixVerseNumbers(verses: Verse[]): Verse[] {
  const same = (a: Verse, b: Verse) => letters(a.lines.join("")) === letters(b.lines.join(""));
  const out: Verse[] = [];
  verses.forEach((verse, i) => {
    const v = { ...verse };
    const prev = out[out.length - 1];
    const next = verses[i + 1];
    if (prev && same(v, prev)) return;
    if (prev && next && v.n !== prev.n + 1 && next.n === prev.n + 2) v.n = prev.n + 1;
    // Verses whose numbers the page left out run on into the next one: 12 lines after a gap of 1 are 2 verses.
    const k = prev ? v.n - prev.n : 1;
    if (k > 1 && v.lines.length === 6 * k) {
      for (let j = 0; j < k; j++) out.push({ n: prev!.n + 1 + j, lines: v.lines.slice(6 * j, 6 * j + 6) });
      return;
    }
    out.push(v);
  });
  return out;
}

/** A line that runs 2 verses together at a verse number, split after the number: "ಮುಹೂರ್ತದಲಿ|| (೨)ಪಾಂಡುವಿಗೆ". */
export function splitAtVerseNumber(line: string): string[] {
  return line
    .replace(/([\s|॥])(\(?[೦-೯]+\)?)\s*(?=[\u0C80-\u0CE5\u0CF0-\u0CFF])/g, "$1$2\n")
    .split("\n")
    .map((l) => l.trim());
}

const PARVAS: Record<string, string> = {
  ಆದಿಪರ್ವ: "adi-parva",
  ಸಭಾಪರ್ವ: "sabha-parva",
  ಅರಣ್ಯಪರ್ವ: "aranya-parva",
  ವಿರಾಟಪರ್ವ: "virata-parva",
  ಉದ್ಯೋಗಪರ್ವ: "udyoga-parva",
  ಭೀಷ್ಮಪರ್ವ: "bhishma-parva",
  ದ್ರೋಣಪರ್ವ: "drona-parva",
  ಕರ್ಣಪರ್ವ: "karna-parva",
  ಶಲ್ಯಪರ್ವ: "shalya-parva",
  ಗದಾಪರ್ವ: "gada-parva",
};
export const PARVA_ORDER = Object.keys(PARVAS);

// Lines of ornament between verses, such as "~~ಓಂ~~" and "♦♦♦ॐ♦♦♦".
const ORNAMENT = /^[~♠♣♥♦❖✦✧★☆*\-_.|॥।\s]*(ಓಂ|ॐ)*[~♦*\-_.|॥।\s]*$/;
// The sucane, a sandhi's 3-line summary, marked "ಸೂ.", "ಸೂ:", "ಸೂಚನೆ:" or "ಸೂಚನೆ||" before or after it.
const SUCANE_BEFORE = /^[;:]?\s*ಸೂ(?:ಚನೆ)?\s*[.:|]+\s*/;
const SUCANE_AFTER = /\s*\|*\s*ಸೂಚನೆ\s*[.:|]*$/;

/** Takes a sandhi's sucane off the front of its first verse, where the source runs them together. */
export function sucane(verses: Verse[]): string[] {
  const first = verses[0];
  if (!first) return [];
  const at = first.lines.findIndex((l, i) => i < 4 && SUCANE_AFTER.test(l));
  const marked = SUCANE_BEFORE.test(first.lines[0] ?? "");
  // Verses are 6 lines, so a first verse of 9 starts with an unmarked sucane.
  const take = at >= 0 ? at + 1 : (marked && first.lines.length > 3) || first.lines.length === 9 ? 3 : 0;
  if (!take) return [];
  const intro = first.lines.splice(0, take).map((l) => l.replace(SUCANE_BEFORE, "").replace(SUCANE_AFTER, "").replace(/[|॥]+$/, "").trim());
  if (!first.lines.length) verses.shift();
  return intro.filter(Boolean);
}

// Kumaravyasa's Bharata: a page per sandhi, its verses numbered at the end of their last line.
export function sandhis(pages: RawPage[], k: Kannadi, dropped: Dropped[], mended: Repair[] = []): Draft[] {
  const source = SOURCES.find((s) => s.id === "kumaravyasa")!;
  const out: Draft[] = [];
  for (const page of pages) {
    const m = page.title.match(/^(\S+ಪರ್ವ):\s*([೦-೯]+)[.\-]\s*(.+)$/);
    if (!m) {
      if (!/ಸಟೀಕಾ/.test(page.title)) dropped.push({ title: page.title, why: "an index page" });
      else dropped.push({ title: page.title, why: "has a modern commentary" });
      continue;
    }
    const [, parva, num, name] = m as unknown as [string, string, string, string];
    const slug = PARVAS[parva];
    if (!slug) {
      dropped.push({ title: page.title, why: "unknown parva" });
      continue;
    }
    // A reference can run over several lines, so it goes before the page is split into lines.
    const lines = page.wikitext
      .replace(/<ref[^>/]*>[\s\S]*?<\/ref>/gi, "")
      .split("\n")
      .filter((l) => !/^\s*(=|:|\*|\||\{\||<\[\[|\[\[(ವರ್ಗ|Category))/.test(l))
      // "|}" inside a line is a typo for "||"; a line that starts with it closes a table and is gone by now.
      .map((l) => tidy(k.clean(mend(plain(l.replace(/&lt;[^&]*&gt;|<[^<>]*\?[^<>]*>/g, "").replace(/\|\}/g, "||")), k, page.title, mended))).replace(/(?:\s*[*|॥\\])+$/, "").replace(/^;\s*/, ""))
      // A capital I typed for a bar: "Iವರುಷ ಹದಿನಾರಾಯ್ತು", "ಕಳವಳಿಸಿ I (೧೫)".
      .map((l) => l.replace(/^I\s*|\s*I(?=\s*(?:\(|$))/g, ""))
      .flatMap(splitAtVerseNumber)
      // A line with Kannada and Latin letters stays, so the sandhi is left out for a person to read rather than lose the line.
      .filter((l) => l && (!/[A-Za-z]/.test(l) || /[\u0C80-\u0CFF]/.test(l)) && !ORNAMENT.test(l) && !l.startsWith("<") && l !== "ಕುಮಾರವ್ಯಾಸ ಭಾರತ");
    const verses: Verse[] = [];
    let cur: string[] = [];
    for (const line of lines) {
      // Sanskrit shlokas quoted between verses are numbered "= ೧" and are not Kumaravyasa's.
      if (/^ಶ್ಲೋಕ(\s|-|$)/.test(line)) continue;
      if (/=\s*[೦-೯]+$/.test(line)) {
        cur = [];
        continue;
      }
      // A verse ends with its number: "ರಾ 12", "ರಾ||(೧೨)", "ರಾ ಪದ (೧೨" or "ವಿದುರ೨೮".
      const end = line.match(/[\s|॥(]*(?:ಪದ\s*)?\(?((?<=[\s|॥(])[0-9೦-೯]+|[೦-೯]+)\)?$/);
      cur.push((end ? line.slice(0, end.index) : line).replace(/[\s|॥]+$/, ""));
      if (end) {
        verses.push({ n: kannadaNumber(end[1]!), lines: cur });
        cur = [];
      }
    }
    const intro = sucane(verses);
    verses.splice(0, verses.length, ...fixVerseNumbers(verses));
    if (verses.length < 5) {
      dropped.push({ title: page.title, why: "fewer than 5 numbered verses" });
      continue;
    }
    const n = kannadaNumber(num);
    out.push({
      base: `kumaravyasa-bharata/${slug}`,
      slug: String(n),
      kind: "sandhi",
      author: "kumaravyasa",
      title: `${parva}, ${tidy(k.clean(name))}`,
      stanzas: intro.length ? [intro] : [],
      verses,
      group: parva,
      source: src(source, page),
    });
  }
  return out.sort((a, b) => PARVA_ORDER.indexOf(a.group!) - PARVA_ORDER.indexOf(b.group!) || Number(a.slug) - Number(b.slug));
}

// T. P. Kailasam: Kolike Ranga, and the short poems on his chutuka page that are his own Kannada.
const KAILASAM_SKIP = new Set(["ಕಣ್ಣಹನಿ ಸನ್ಮಾನ", "ಕಭಿನೈ ಹಟಿಯಾ"]);
export function kailasam(pages: RawPage[], k: Kannadi, dropped: Dropped[]): Draft[] {
  const source = SOURCES.find((s) => s.id === "kailasam")!;
  const out: Draft[] = [];
  for (const page of pages) {
    if (page.title.startsWith("ಕೋಳಿಕೆ ರಂಗ")) {
      const verses = stanzas(plain(poemBlocks(page.wikitext) ?? ""))
        .map((lines) => lines.map((l) => tidy(k.clean(l))).filter((l) => l && !/[A-Za-z]/.test(l)))
        .filter((lines) => lines.length);
      out.push({ base: "kavanagalu/kailasam", slug: "nanu-kolike-ranga", kind: "poem", author: "kailasam", title: "ನಾನು ಕೋಳಿಕೆ ರಂಗ", stanzas: verses, source: src(source, page) });
      continue;
    }
    for (const section of page.wikitext.split(/^=+\s*/m).slice(1)) {
      const heading = tidy(plain(section.split("\n")[0]!.replace(/=+\s*$/, ""))).replace(/['"]/g, "");
      const lines = section
        .split("\n")
        .filter((l) => l.startsWith(";"))
        .map((l) => tidy(k.clean(plain(l.slice(1)).replace(/^["“]|["”]\s*[.!]?$/g, ""))));
      if (!lines.length) continue;
      if (KAILASAM_SKIP.has(heading)) {
        dropped.push({ title: `${page.title}: ${heading}`, why: "a translation by someone unnamed, or a line from a play" });
        continue;
      }
      const title = tidy(k.clean(heading.replace(/-\s*/g, " ")));
      out.push({ base: "kavanagalu/kailasam", slug: slugify(title, k), kind: "poem", author: "kailasam", title, stanzas: [lines], source: src(source, page) });
    }
  }
  return out;
}

const GADE_GROUPS: Record<string, string> = {
  ಗಾದೆಗಳು: "",
  "ಅಡುಗೆಮನೆ ಗಾದೆಗಳು": "ಅಡುಗೆಮನೆ",
  "ಮಳೆ ಗಾದೆಗಳು": "ಮಳೆ",
  "ಉತ್ತರ ಕನ್ನಡದ ಗಾದೆಗಳು": "ಉತ್ತರ ಕನ್ನಡ",
  "ಉತ್ತರ ಕರ್ನಾಟಕದ ಗಾದೆಗಳು ಪುಸ್ತಕದಿಂದ ಗಾದೆಗಳು": "ಉತ್ತರ ಕರ್ನಾಟಕ",
  "ದಕ್ಷಿಣ ಕನ್ನಡ ಪ್ರಾಂತ್ಯದ ಹವ್ಯಕ ಭಾಷೆಯ ಗಾದೆಗಳು": "ಹವ್ಯಕ",
};

/** A proverb line without its explanation: every gloss in brackets goes, and a 0 typed for ಂ becomes ಂ. */
export function proverb(line: string): string {
  return tidy(
    line
      .replace(/^\s*\*+\s*/, "")
      .replace(/\s*\([^)]*\)/g, "")
      .replace(/(?<=[ಅ-ಹಾ-ೌ])0/g, "ಂ")
      .replace(/\s*[-–]{2,}.*$/, "")
      // The proverb pages were typed, not converted from Nudi, so a ? before a letter is a question missing its space.
      .replace(/\?(?=[\u0C80-\u0CFF])/gu, "? "),
  ).replace(/[,;:]+$/, "");
}

// Lines on the proverb pages that are translated aphorisms, a quotation or a lyric, not proverbs.
const NOT_PROVERBS = new Set([
  "ಹಳೆಯ ಕೋಟು ಧರಿಸಿ, ಹೊಸ ಪುಸ್ತಕ ಕೊಳ್ಳಿ",
  "ಸ್ವರ್ಗದಲ್ಲಿ ಸೇವೆಗೈಯುವುದಕ್ಕಿಂತ ನರಕದಲ್ಲಿ ಆಳುವುದೇ ಲೇಸು",
  "ಮನಸ್ಸನ್ನು ನಿಯಂತ್ರಿಸಿ ಜೀವನ ಸಾಗಿಸಿ",
  "ಸ್ನೇಹ ಎಂಬ ಸಂಪಿಗೆ ಸುಮಧುರವಾದದ್ದು",
  "ತಾಯಿಯ ಪ್ರೀತಿ ಸುಖವಾದದ್ದು, ತಂದೆಯ ಪ್ರೀತಿ ಮಧುರವಾದದ್ದು",
  "ಎದೆಎದೆಯನು ಪಿಸು ಮಾತೊಳಗರಳಿಸಿ",
  "ಆಸೆಯೇ ಜೀವನ, ಜೀವನವೇ ಆಸೆ",
]);

// Words that mark a recent saying or a quotation rather than a proverb.
const MODERN = /ಆಫೀಸ|ಕುಕ್ಕರ್|ಓಟು|ಚುನಾವಣೆ|ಸ್ಕೂಲ್|ಟಿ\.\s?ವಿ|ಕಂಪ್ಯೂಟ|ಮೊಬೈಲ್|ಇಂಟರ್ನೆಟ್|ಕೈಲಾಸಂ/;

export function proverbs(pages: RawPage[], k: Kannadi, dropped: Dropped[]): Draft[] {
  const source = SOURCES.find((s) => s.id === "gade")!;
  const out: Draft[] = [];
  for (const page of pages) {
    const group = GADE_GROUPS[page.title];
    if (group === undefined) continue;
    // A page's own sources and see-also sections list blogs and books, not proverbs, and the block after a
    // </poem> on the main page holds contributors' new sayings ("ಹೊಸಾ ಎಲೆಕ್ಟ್ರಾನಿಕ್ ಗಾದೆಗಳು", TV and city ones).
    let added = false;
    for (const raw of page.wikitext.split(/^==\s*(?:ಆಕರ|ಇವನ್ನೂ ನೋಡಿ|ಉಲ್ಲೇಖ)/m)[0]!.split("\n")) {
      if (raw.includes("</poem>")) added = true;
      else if (/^==/.test(raw)) added = false;
      if (added) {
        if (/^\s*\*\s*\S/.test(raw)) dropped.push({ title: `${page.title}: ${raw.slice(0, 40)}`, why: "a new saying, not a traditional proverb" });
        continue;
      }
      if (!/^\s*\*/.test(raw) || /\[https?:/.test(raw)) continue;
      const line = k.clean(proverb(plain(raw)));
      const letters = line.replace(/[^ಀ-೿]/g, "");
      if (/[A-Za-z]/.test(line) || letters.length < 6 || line.split(" ").length < 2) {
        if (line.trim()) dropped.push({ title: `${page.title}: ${line.slice(0, 40)}`, why: "not a proverb line" });
        continue;
      }
      if (MODERN.test(line) || NOT_PROVERBS.has(line.replace(/[.!]+$/, ""))) {
        dropped.push({ title: `${page.title}: ${line.slice(0, 40)}`, why: "a new saying, not a traditional proverb" });
        continue;
      }
      const lines = proverbLines(line);
      const title = lines[0]!.replace(/[.!]+$/, "");
      out.push({ base: "gadegalu", slug: slugify(title, k), kind: "proverb", title, stanzas: [lines], ...(group ? { group } : {}), source: src(source, page) });
    }
  }
  return dedupe(out, dropped);
}

export function load(id: string): RawPage[] {
  return JSON.parse(readFileSync(join(CACHE, `${id}.json`), "utf8"));
}

/** Every text, by kind, each kind's ids unique. */
/** Throws on a text whose author is still in copyright, so no such text reaches the data. */
export function assertPublicDomain(texts: Text[], year?: number): void {
  for (const t of texts) if (t.author && !isPublicDomain(authorById(t.author), year)) throw new Error(`${t.id}: ${t.author} is not in the public domain`);
}

const linesOf = (t: Draft | Text) => [t.title, ...t.stanzas.flat(), ...(t.verses ?? []).flatMap((v) => v.lines)];

/**
 * Repairs broken letters and drops layout marks in every line of every text. A text with a line the rules cannot settle
 * is left out, with the broken spot, for a person to read.
 */
export function repairTexts(texts: Draft[], k: Kannadi, attested: Attested, dropped: Dropped[], repairs: Repair[], dictionary: Set<string> = new Set(), unsettled: Repair[] = []): Draft[] {
  const known = (word: string) => attested.word(word) > 0 || dictionary.has(word);
  return texts.flatMap((t) => {
    const found: Repair[] = [];
    const unread: Repair[] = [];
    let stuck: string | null = null;
    const fix = (line: string) => {
      const marked = knownOnly(marks(sure(mend(line, k, t.source.title, found), t.source.title, found)), t.source.title, known, found, unread, (w) => dictionary.has(w));
      const out = plural(marked, t.source.title, attested, found);
      if (out === null) {
        stuck ??= marked.match(/\S*ಗ\?(?=\s|$)/u)![0];
        return marked;
      }
      if (isClean(out, k)) return out;
      const done = checked(out, t.source.title, k, attested, found);
      if (done === null && stuck === null) stuck = brokenAt(out, k);
      return done ?? out;
    };
    const repaired = fix(t.title);
    const stanzasFixed = t.stanzas.map((s) => s.map(fix));
    // A heading cut short in the source ("ದ್ವೈತಿಯಲ್ಲ ಅದ್ವೆ") fits its text only once both are repaired.
    const title = t.kind === "vachana" && !headingFits(repaired, stanzasFixed.flat().join(" ")) ? opening(stanzasFixed.flat().join(" ")) : repaired;
    // A slug made from the title follows its repair, so the address carries no lost letter.
    const slug = title !== t.title && t.slug === slugify(t.title, k) ? slugify(title, k) : t.slug;
    const fixed = { ...t, title, slug, stanzas: stanzasFixed, ...(t.verses ? { verses: t.verses.map((v) => ({ ...v, lines: v.lines.map(fix) })) } : {}) };
    if (stuck !== null) {
      dropped.push({ title: t.source.title, why: `letters a person must read: ${stuck}` });
      return [];
    }
    repairs.push(...found);
    unsettled.push(...unread);
    return [fixed];
  });
}

/** The import repairs of the texts that were kept. */
export function keptRepairs(mended: Repair[], texts: Record<string, Text[]>): Repair[] {
  const kept = new Set(Object.values(texts).flatMap((list) => list.map((t) => t.source.title)));
  return mended.filter((r) => kept.has(r.title));
}

/** Throws on a text with a malformed akshara or a layout mark, so none reaches the data. */
export function assertWellFormed(texts: Text[], k: Letters): void {
  for (const t of texts) for (const line of linesOf(t)) if (!isClean(line, k) || /[_\\`]/.test(line)) throw new Error(`${t.id}: broken letters or marks in "${line}"`);
}

export function build(k: Kannadi, dictionary: Set<string> = new Set()): { texts: Record<string, Text[]>; dropped: Dropped[]; repairs: Repair[]; unsettled: Repair[] } {
  const dropped: Dropped[] = [];
  const repairs: Repair[] = [];
  // Repairs made while importing, before a text is known to be kept.
  const mended: Repair[] = [];
  const drafts = {
    vachana: vachanas(load("vachana"), k, dropped, mended),
    song: songs(load("dasa"), k, dropped, mended),
    kumaravyasa: dropGarbled(sandhis(load("kumaravyasa"), k, dropped, mended), dropped),
    poem: dropGarbled(kailasam(load("kailasam"), k, dropped), dropped),
    proverb: proverbs(load("gade"), k, dropped),
  };
  const attested = new Attested(Object.values(drafts).flat().flatMap(linesOf).filter((l) => isClean(l, k)), k);
  const unsettled: Repair[] = [];
  const texts = Object.fromEntries(Object.entries(drafts).map(([kind, list]) => [kind, assignIds(dedupe(repairTexts(list, k, attested, dropped, repairs, dictionary, unsettled), dropped))]));
  for (const list of Object.values(texts)) {
    assertPublicDomain(list);
    assertWellFormed(list, k);
  }
  return { texts, dropped, repairs: [...keptRepairs(mended, texts), ...repairs], unsettled: keptRepairs(unsettled, texts) };
}

/** The commonest words of Kannada Wikipedia, from the speller's list, to confirm a repair the library cannot. */
export function wordList(tsv: string): Set<string> {
  return new Set(tsv.split("\n").filter((l) => l && !l.startsWith("#")).map((l) => l.split("\t")[0]!));
}

if (import.meta.main) {
  const { aksharas, initSync, malformed, normalizeAs, transliterate, toUnicode, NudiOptions } = await import("../../src/editor/wasm/kannadi_wasm.js");
  initSync({ module: readFileSync("src/editor/wasm/kannadi_wasm_bg.wasm") });
  const k: Kannadi = {
    clean: (t) => normalizeAs(t, "legacy"),
    iso: (t) => transliterate(t, "kannada", "iso15919"),
    nudi: (t) => toUnicode(t, "nudi", new NudiOptions()).text,
    malformed,
    aksharas,
  };
  const { texts, dropped, repairs, unsettled } = build(k, wordList(readFileSync("data/words.tsv", "utf8")));
  mkdirSync(DATA, { recursive: true });
  const read = <T>(file: string, empty: T): T => (existsSync(join(DATA, file)) ? (JSON.parse(readFileSync(join(DATA, file), "utf8")) as T) : empty);
  const previous = Object.keys(texts).flatMap((kind) => read<Text[]>(`${kind}.json`, []));
  const moved = moves(previous, Object.values(texts).flat(), read<Record<string, string>>("moved.json", {}));
  writeFileSync(join(DATA, "moved.json"), `${JSON.stringify(moved, null, 2)}\n`);
  for (const [kind, list] of Object.entries(texts)) writeFileSync(join(DATA, `${kind}.json`), `${JSON.stringify(list, null, 0).replace(/\},\{"id"/g, '},\n{"id"')}\n`);
  const counts = Object.fromEntries(Object.entries(texts).map(([kind, list]) => [kind, list.length]));
  const byAuthor = Object.fromEntries(AUTHORS.map((a) => [a.id, Object.values(texts).flat().filter((t) => t.author === a.id).length]));
  writeFileSync(join(DATA, "report.json"), `${JSON.stringify({ counts, byAuthor, dropped, repairs, unsettled }, null, 2)}\n`);
  console.log(counts, `${dropped.length} pages or lines left out, ${repairs.length} letters repaired`);
}
