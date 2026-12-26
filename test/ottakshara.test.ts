// Tests for the ottakshara page's data: npm test
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { CONSONANTS } from "../src/content/letters.ts";
import { ARKAVATTU_WORDS, ottakshara, OTTAKSHARAS, UNLIKE } from "../src/content/ottakshara.ts";
import { PAGES } from "../src/content/pages.ts";
import { chartHtml } from "../src/lib/charts.ts";
import { SAY_KEY, sayPlain, spellings } from "../src/lib/spell.ts";

const common = new Set(readFileSync(new URL("../data/words.tsv", import.meta.url), "utf8").split("\n").map((l) => l.split("\t")[0]));

test("every consonant has its ottakshara, in alphabet order", () => {
  assert.deepEqual(OTTAKSHARAS.map((o) => o.letter), CONSONANTS);
  assert.ok(UNLIKE.every((k) => CONSONANTS.includes(k)));
});

test("every word uses the ottakshara it is shown for, not the arkavattu", () => {
  for (const o of OTTAKSHARAS) {
    for (const w of o.words) assert.match(w.kn, new RegExp(`[^ರ]್${o.letter}`), `${w.kn} for ${o.letter}`);
  }
  for (const w of ARKAVATTU_WORDS) assert.match(w.kn, /ರ್[ಕ-ಹ]/, w.kn);
});

test("each ottakshara has a word among the 30,000 commonest, unless the page calls it rare", () => {
  for (const o of OTTAKSHARAS) assert.equal(o.words.some((w) => common.has(w.kn)), !o.rare, o.letter);
  for (const w of ARKAVATTU_WORDS) assert.ok(common.has(w.kn), w.kn);
  const page = PAGES.find((p) => p.slug === "ottakshara")!;
  const answer = page.faq.find((f) => f.q.includes("rare"))!.a;
  assert.deepEqual([...answer.matchAll(/lang="kn">([^<]+)</g)].map((m) => m[1]).sort(), OTTAKSHARAS.filter((o) => o.rare).map((o) => o.letter).sort());
});

test("the page gives the Baraha spelling the library reads back", () => {
  const answer = PAGES.find((p) => p.slug === "ottakshara")!.faq.find((f) => f.q.includes("type"))!.a;
  const pairs = [...answer.matchAll(/<kbd>([^<]+)<\/kbd> gives <span lang="kn">([^<]+)</g)];
  assert.equal(pairs.length, 3);
  for (const [, keys, word] of pairs) assert.equal(spellings(word!).baraha, keys);
});

test("the chart has every ottakshara and the arkavattu", () => {
  const html = chartHtml("kannada-ottakshara-chart");
  for (const k of CONSONANTS) assert.ok(html.includes(`<span lang="kn">${ottakshara(k)}</span>`), k);
  assert.ok(html.includes(ARKAVATTU_WORDS[0]!.kn));
});

test("the page says every word with letters an English reader can read, and gives the key", () => {
  for (const w of [...OTTAKSHARAS.flatMap((o) => o.words), ...ARKAVATTU_WORDS]) assert.match(sayPlain(w.kn), /^(?!.*c(?!h))[a-zāīūēōṅñṇṭḍḷ]+$/, w.kn);
  const table = readFileSync(new URL("../src/components/OttaksharaTable.astro", import.meta.url), "utf8");
  assert.match(table, /\{SAY_KEY\}/);
  for (const mark of "āīūēōṭḍṇḷṅñ") assert.ok(SAY_KEY.includes(mark), `the key explains ${mark}`);
  assert.doesNotMatch(table, /\bsay\(|cakra/);
});
