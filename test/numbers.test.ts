// Tests for the Kannada numbers page against published number lists: npm test
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { LARGE_NUMBERS, NUMBER_WORDS, OTHER_SPELLINGS, SHORT_WORDS, kannadaDigits } from "../src/content/numbers.ts";
import { NAV, PAGES } from "../src/content/pages.ts";
import { illustrationFor } from "../src/lib/illustrations.ts";
import { say } from "../src/lib/spell.ts";

const LISTS = new Map(
  readFileSync(new URL("fixtures/number-words.tsv", import.meta.url), "utf8")
    .split("\n")
    .filter((l) => /^\d/.test(l))
    .map((l) => l.split("\t"))
    .map(([n, cldr, num2words, ncert, spencer]) => [Number(n), { cldr, num2words, ncert, spencer }]),
);

const SIGNS = { ಅ: "", ಆ: "ಾ", ಎ: "ೆ", ಏ: "ೇ", ಐ: "ೈ", ಒ: "ೊ" };
/** A word with its parts joined the way they are written together: ಇಪ್ಪತ್ತ್ ಒಂದು is ಇಪ್ಪತ್ತೊಂದು. */
const joined = (word) => word.replace(/ /g, "").replace(/(?:ತ್)+([ಅಆಎಏಐಒ])/g, (_, v) => `ತ್ತ${SIGNS[v]}`);
/** The tens word and the unit, whatever stands between them before ಮೂರು and ನಾಲ್ಕು. */
const parts = (word) => word.replace(/ /g, "").replace(/ತ್?ತ?್?ು?(ಮೂರು|ನಾಲ್ಕು)$/, "+$1");

test("each word from 1 to 100 is Unicode's, and a second published list has the same word", () => {
  assert.equal(NUMBER_WORDS.length, 100);
  assert.equal(new Set(NUMBER_WORDS).size, 100);
  NUMBER_WORDS.forEach((word, i) => {
    const n = i + 1;
    const list = LISTS.get(n);
    assert.equal(word, list.cldr, `${n}`);
    const others = [list.num2words, ...list.ncert.split(", "), ...list.spencer.split(", ")].filter(Boolean);
    const same = n > 20 && [3, 4].includes(n % 10) ? others.some((o) => parts(o) === parts(word)) : others.some((o) => joined(o) === word);
    assert.ok(same, `${n}: ${word} is not in ${others.join(" / ")}`);
  });
});

test("a shorter form is shown only where the NCERT cards print it", () => {
  const printed = Object.fromEntries([...LISTS].filter(([, l]) => l.ncert && l.ncert !== l.cldr).map(([n, l]) => [n, l.ncert]));
  assert.deepEqual(SHORT_WORDS, printed);
});

test("every other spelling differs from the word the page shows for that number", () => {
  const words = new Map([...NUMBER_WORDS.map((w, i) => [i + 1, w]), ...LARGE_NUMBERS]);
  for (const { n, also } of OTHER_SPELLINGS) {
    assert.ok(words.has(n), `${n} is on the page`);
    assert.ok(!also.includes(words.get(n)), `${n}`);
    const spencer = LISTS.get(n)?.spencer.split(", ") ?? [];
    for (const w of spencer) assert.ok(also.includes(w) || w === words.get(n), `Spencer prints ${w} for ${n}`);
  }
});

test("Kannada digits are grouped the Indian way", () => {
  assert.equal(kannadaDigits(100), "೧೦೦");
  assert.equal(kannadaDigits(100_000), "೧,೦೦,೦೦೦");
  assert.equal(kannadaDigits(9_876_543), "೯೮,೭೬,೫೪೩");
});

test("a word is said with the nasal that fits the next consonant", () => {
  assert.equal(say("ಒಂದು"), "ondu");
  assert.equal(say("ಎಂಟು"), "eṇṭu");
  assert.equal(say("ಒಂಬತ್ತು"), "ombattu");
  for (const word of NUMBER_WORDS) assert.doesNotMatch(say(word), /ṁ/, word);
  assert.doesNotMatch(readFileSync(new URL("../src/components/NumbersTable.astro", import.meta.url), "utf8"), /\bsay\(/, "ಲಕ್ಷ is laksha, not lakṣa");
});

test("the numbers page is in the letters menu and shows digits in its illustration", () => {
  assert.ok(NAV.learn.includes("kannada-numbers"));
  assert.deepEqual(illustrationFor(PAGES.find((p) => p.slug === "kannada-numbers")), { name: "letters", tiles: ["೧", "೨", "೩", "೪"] });
});
