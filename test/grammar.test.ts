// Tests for the school grammar pages: the sandhi rules applied to their examples, and every word against its source: npm test
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { LESSONS, SANDHI, SANDHI_TEST, type LessonTopic } from "../src/content/grammar.ts";
import { ALL_PAGES, NAV, PAGES, isDraft, type ReferencePage } from "../src/content/pages.ts";
import { sayPlain } from "../src/lib/spell.ts";

const TOPICS = Object.keys(LESSONS) as LessonTopic[];
const pageOf = (topic: LessonTopic) => ALL_PAGES.find((p) => p.kind === "reference" && p.table === topic) as ReferencePage;
const strip = (html: string) => html.replace(/<[^>]+>/g, "");
const pairs = LESSONS.opposites.sections.flatMap((s) => s.pairs ?? []);
const sets = LESSONS.synonyms.sections.flatMap((s) => s.sets ?? []);
const samasa = LESSONS.samasa.sections.flatMap((s) => s.kinds ?? []);

const SOURCES = readFileSync(new URL("fixtures/grammar-sources.tsv", import.meta.url), "utf8")
  .split("\n")
  .filter((l) => l && !l.startsWith("#"))
  .slice(1)
  .map((l) => l.split("\t"))
  .map(([topic, word, book, alar]) => ({ topic, word, book, alar }));

// A word as its sounds, each vowel in its full letter: ಮಳೆ is ಮ್ ಅ ಳ್ ಎ.
const VOWELS = "ಅಆಇಈಉಊಋಎಏಐಒಓಔ";
const SIGNS = ["", "ಾ", "ಿ", "ೀ", "ು", "ೂ", "ೃ", "ೆ", "ೇ", "ೈ", "ೊ", "ೋ", "ೌ"];
function sounds(word: string): string[] {
  const out: string[] = [];
  for (const [, letter, sign] of word.normalize("NFC").matchAll(/([ಅ-ಹಂಃ])([ಾ-್]?)/gu)) {
    if (VOWELS.includes(letter) || "ಂಃ".includes(letter)) out.push(letter);
    else out.push(`${letter}್`, ...(sign === "್" ? [] : [VOWELS[SIGNS.indexOf(sign)]]));
  }
  return out;
}
const like = (v: string) => ({ ಆ: "ಅ", ಈ: "ಇ", ಊ: "ಉ" })[v] ?? v;
const isVowel = (s: string) => VOWELS.includes(s);
const ROWS = ["ಕಖಗಘಙ", "ಚಛಜಝಞ", "ಟಠಡಢಣ", "ತಥದಧನ", "ಪಫಬಭಮ"];
/** The letter at a place in the same row of the alphabet: 2 is the voiced one, 4 the nasal. */
const inRow = (c: string, place: number) => `${ROWS.find((r) => r.includes(c[0]))![place]}್`;

/** What each sandhi makes of the last sound of a word and the first of the next, straight from its rule. */
const RULES: Record<keyof typeof SANDHI, (last: string, first: string) => string[][]> = {
  lopa: (l, f) => (isVowel(l) && isVowel(f) ? [[f]] : []),
  agama: (l, f) => (isVowel(f) ? ["ಇಈಎಏಐ".includes(l) ? [l, "ಯ್", f] : [l, "ವ್", f]] : []),
  adesha: (l, f) => [{ "ಕ್": "ಗ್", "ತ್": "ದ್", "ಪ್": "ಬ್" }[f], { "ಪ್": "ವ್", "ಬ್": "ವ್", "ಮ್": "ವ್" }[f]].flatMap((to) => (to ? [[l === "ಣ್" && to === "ಬ್" ? "ಂ" : l, to]] : [])),
  savarna: (l, f) => (like(l) === like(f) ? [[{ ಅ: "ಆ", ಇ: "ಈ", ಉ: "ಊ" }[like(l)]!]] : []),
  guna: (l, f) => (like(l) === "ಅ" ? [{ ಇ: ["ಏ"], ಉ: ["ಓ"], ಋ: ["ಅ", "ರ್"] }[like(f)] ?? []] : []),
  vriddhi: (l, f) => (like(l) === "ಅ" ? [{ ಏ: ["ಐ"], ಐ: ["ಐ"], ಓ: ["ಔ"], ಔ: ["ಔ"] }[f] ?? []] : []),
  yan: (l, f) => (isVowel(f) && like(l) !== like(f) ? [[{ ಇ: "ಯ್", ಉ: "ವ್", ಋ: "ರ್" }[like(l)]!, f]] : []),
  jashtva: (l, f) => (isVowel(f) || "ಗ್ದ್ಬ್ವ್".includes(f) ? [[inRow(l, 2), f]] : []),
  shchutva: (l, f) => [[l === "ಸ್" ? "ಶ್" : f === "ಜ್" ? "ಜ್" : "ಚ್", f]],
  anunasika: (l, f) => ("ನ್ಮ್".includes(f) ? [[inRow(l, 4), f]] : []),
};

test("each sandhi rule turns the words of its examples into the joined word", () => {
  const all = [...Object.entries(SANDHI).flatMap(([kind, k]) => k.joins.map((j) => ({ kind, ...j }))), ...SANDHI_TEST];
  assert.ok(all.length > 35);
  for (const { kind, parts, whole } of all) {
    const [a, b] = parts.map(sounds);
    const made = RULES[kind as keyof typeof SANDHI](a.at(-1)!, b[0]).map((mid) => [...a.slice(0, -1), ...mid, ...b.slice(1)].join(" "));
    assert.ok(made.includes(sounds(whole).join(" ")), `${kind}: ${parts.join(" + ")} makes ${made.join(" or ")}, and the page has ${sounds(whole).join(" ")}`);
  }
});

test("the note on a sandhi names the letters that meet", () => {
  for (const j of [...Object.values(SANDHI).flatMap((k) => k.joins), ...SANDHI_TEST]) {
    const [a, b] = j.parts.map(sounds);
    const said = strip(j.change!).match(/[ಅ-ಹ]್?/gu)!;
    const meet = [a.at(-1)!, b[0]].map((s) => s[0]);
    if (j.change!.endsWith("added")) assert.ok(sounds(j.whole).includes(`${said[0]}್`), j.whole);
    else assert.ok(meet.includes(said[0][0]), `${j.whole}: ${strip(j.change!)}`);
  }
});

test("every word on the grammar pages is in a state textbook or in Alar", () => {
  const words: Record<LessonTopic, string[]> = {
    sandhi: [...Object.values(SANDHI).flatMap((k) => k.joins), ...SANDHI_TEST].map((j) => j.whole),
    samasa: [...samasa.flatMap((k) => k.joins.map((j) => j.whole)), ...LESSONS.samasa.test.map((t) => t.q.match(/<span lang="kn">(.+?)<\/span>/)![1])],
    opposites: pairs.flat().map((t) => t.kn),
    synonyms: sets.flatMap((s) => s.words),
  };
  for (const topic of TOPICS) {
    const rows = SOURCES.filter((s) => s.topic === topic);
    assert.deepEqual(rows.map((r) => r.word), words[topic], topic);
    for (const r of rows) assert.ok(/^class (8|9|10), page [1-9]\d*$/.test(r.book) || r.alar, r.word);
  }
});

// What Alar says for a group's English name, where it uses another word.
const SAME: Record<string, string> = {
  Sea: "sea|ocean",
  "Hill, mountain": "hill|mountain",
  Road: "road|way|path",
  Speech: "speech|utterance",
  Work: "work|occupation",
  Child: "child|baby",
  Father: "father|male parent",
  Friend: "friend|intimate associate",
};

test("Alar gives every synonym the meaning of its group", () => {
  const rows = SOURCES.filter((s) => s.topic === "synonyms");
  for (const { en, words } of sets)
    for (const word of words) assert.match(rows.find((r) => r.word === word)!.alar, new RegExp(`\\b(${SAME[en] ?? en})\\b`, "i"), `${word}: ${en}`);
});

test("the 4 grammar pages are published, and opposites and synonyms link to each other", () => {
  assert.equal(pairs.length, 51);
  assert.ok(pageOf("opposites").faq.some((f) => f.a.includes('href="/synonyms-in-kannada/"')));
  assert.ok(pageOf("synonyms").faq.some((f) => f.a.includes('href="/opposite-words-in-kannada/"')));
  assert.deepEqual(PAGES.filter((p) => p.kind === "reference" && TOPICS.includes(p.table as LessonTopic)).map((p) => p.slug), ["opposite-words-in-kannada", "synonyms-in-kannada", "kannada-sandhi", "kannada-samasa"]);
});

test("school grammar has 10 sandhis and 8 samasas, each with at least 3 examples", () => {
  const taught = LESSONS.sandhi.sections.flatMap((s) => s.kinds ?? []);
  assert.deepEqual(taught.map((k) => k.id), Object.keys(SANDHI));
  assert.equal(taught.length, 10);
  assert.equal(samasa.length, 8);
  for (const k of [...taught, ...samasa]) assert.ok(k.joins.length >= 3, k.id);
});

test("each grammar page is in the menu, names its sources, has a test, and counts right", () => {
  for (const topic of TOPICS) {
    const page = pageOf(topic);
    assert.equal(NAV.learn.includes(page.slug as never), !isDraft(page), page.slug);
    assert.match(LESSONS[topic].sources, /archive\.org\/details\/ktbs-/);
    assert.ok(LESSONS[topic].test.length >= 6, topic);
  }
  assert.equal(Number(pageOf("opposites").description.match(/(\d+) pairs/)![1]), pairs.length);
  assert.equal(Number(pageOf("synonyms").description.match(/(\d+) everyday words/)![1]), sets.length);
});

test("each row of a page's picture holds words that go together on the page", () => {
  const rows = (topic: LessonTopic) => { const [a, b, c, d] = pageOf(topic).tiles!; return [[a, b], [c, d]]; };
  for (const row of rows("opposites")) assert.ok(pairs.some(([x, y]) => x.kn === row[0] && y.kn === row[1]), row.join(", "));
  for (const row of rows("synonyms")) assert.ok(sets.some((s) => row.every((w) => s.words.includes(w))), row.join(", "));
  const names = LESSONS.sandhi.sections.map((s) => (s.kinds ?? []).map((k) => strip(k.title)).join(" ")).filter(Boolean);
  for (const row of rows("sandhi")) assert.ok(names.some((n) => row.every((w) => n.includes(w))), row.join(", "));
});

test("no word is listed twice, and the self-test asks about words the page has", () => {
  const all = pairs.flat().map((t) => t.kn);
  assert.equal(new Set(all).size, all.length);
  for (const { q, a } of LESSONS.opposites.test.slice(0, 4)) {
    const [word, answer] = [q, a].map((t) => strip(t).match(/[ಅ-ಹ][ಂ-್ಅ-ಹ]*/u)![0]);
    assert.ok(pairs.some(([x, y]) => x.kn === word && y.kn === answer), `${word}: ${answer}`);
  }
});

test("every word is said with letters an English reader can read", () => {
  for (const kn of [...pairs.flat().map((t) => t.kn), ...sets.flatMap((s) => s.words)]) assert.match(sayPlain(kn), /^[a-zāīūēōṅñṇṭḍḷ]+$/, kn);
});

test("the sandhi and samasa examples say each word, apart and joined, in English letters", () => {
  const lesson = readFileSync(new URL("../src/components/Lesson.astro", import.meta.url), "utf8");
  assert.match(lesson, /j\.parts\.map\(sayPlain\)/);
  assert.match(lesson, /sayPlain\(j\.whole\)/);
  assert.match(lesson, /\{SAY_KEY\} <Fragment/);
  assert.equal(sayPlain("ಶರಚ್ಚಂದ್ರ"), "sharachchandra");
  const joins = [...Object.values(SANDHI), ...samasa].flatMap((k) => k.joins);
  for (const word of joins.flatMap((j) => [...j.parts, j.whole])) assert.match(sayPlain(word), /^[a-zāīūēōṭḍṇḷñṅ ]+$/, word);
});
