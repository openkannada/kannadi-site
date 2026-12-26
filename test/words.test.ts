// Tests for the vocabulary pages against the sources their words come from: npm test
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { NAV, PAGES, type ReferencePage } from "../src/content/pages.ts";
import { WORD_LISTS, WORD_SOURCES, type Topic } from "../src/content/words.ts";
import { sayPlain } from "../src/lib/spell.ts";

const TOPICS = Object.keys(WORD_LISTS) as Topic[];
const words = (topic: Topic) => WORD_LISTS[topic].flatMap((l) => l.words);
const forms = (topic: Topic) => words(topic).flatMap((w) => [w.kn, ...(w.also ?? [])].map((kn) => ({ en: w.en, kn })));
const pageOf = (topic: Topic) => PAGES.find((p) => p.kind === "reference" && p.table === topic) as ReferencePage;

const SOURCES = readFileSync(new URL("fixtures/word-sources.tsv", import.meta.url), "utf8")
  .split("\n")
  .filter((l) => l && !l.startsWith("#"))
  .slice(1)
  .map((l) => l.split("\t"))
  .map(([topic, en, kn, alar, meaning, also]) => ({ topic, en, kn, alar, meaning, also }));

/** A Kannada word without spaces, or the ending that makes a plant's name its fruit. */
const stem = (kn: string) => kn.replace(/ /g, "").replace(/(ಕಾಯಿ|ಹಣ್ಣು)$/, "");

test("every word on the vocabulary pages has a published source with the same meaning", () => {
  for (const topic of TOPICS) {
    for (const { en, kn } of forms(topic)) {
      const row = SOURCES.find((s) => s.topic === topic && s.kn === kn);
      assert.ok(row, `${topic}: ${kn} is in word-sources.tsv`);
      assert.equal(row.en, en, kn);
      assert.ok((row.alar && row.meaning) || row.also, `${kn} has a source`);
    }
  }
  assert.equal(SOURCES.length, TOPICS.flatMap(forms).length, "no source is left over from a word that is gone");
});

test("a source prints the word itself, or the dictionary has it without its ending", () => {
  for (const { kn, alar, also } of SOURCES) {
    const printed = also === "Unicode CLDR" || [alar, also].some((s) => s.replace(/ /g, "").includes(kn.replace(/ /g, "")));
    assert.ok(printed || alar === `${kn.slice(0, -1)}ಟು` || stem(alar) === stem(kn), `${kn}: ${alar} / ${also}`);
  }
});

test("the 12 months and 7 days are the ones Unicode gives phones and computers", () => {
  const months = new Intl.DateTimeFormat("kn", { month: "long", timeZone: "UTC" });
  const days = new Intl.DateTimeFormat("kn", { weekday: "long", timeZone: "UTC" });
  assert.deepEqual(WORD_LISTS.months[0].words.map((w) => w.kn), Array.from({ length: 12 }, (_, m) => months.format(Date.UTC(2027, m, 1))));
  // 3 January 2027 is a Sunday.
  assert.deepEqual(WORD_LISTS.days[0].words.map((w) => w.kn), Array.from({ length: 7 }, (_, d) => days.format(Date.UTC(2027, 0, 3 + d))));
});

test("the Hindu months are in the dictionary's order", () => {
  const order = ["first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "ninth", "tenth", "eleventh", "twelfth"];
  WORD_LISTS.months[1].words.forEach((w, i) => {
    assert.match(SOURCES.find((s) => s.kn === w.kn)!.meaning, new RegExp(`${order[i]} month`), w.kn);
  });
});

test("each vocabulary page is in the menu, gives its sources, and counts its words right", () => {
  for (const topic of TOPICS) {
    const page = pageOf(topic);
    assert.ok(page, topic);
    assert.ok(NAV.learn.includes(page.slug), page.slug);
    assert.match(WORD_SOURCES[topic], /<a href="https:/);
    const said = page.description.match(/(\d+) (?:fruits|vegetables|animals|color)/);
    if (said) {
      assert.equal(Number(said[1]), words(topic).length, page.slug);
      assert.ok(page.intro.startsWith(`Here are ${said[1]} `), page.slug);
    }
  }
});

test("a word is said with ch, sh and ru an English reader can read", () => {
  assert.equal(sayPlain("ಮಾರ್ಚ್"), "mārch");
  assert.equal(sayPlain("ಶನಿವಾರ"), "shanivāra");
  assert.equal(sayPlain("ಖಡ್ಗಮೃಗ"), "khaḍgamruga");
  assert.equal(sayPlain("ಸಿಂಹ"), "simha");
  assert.equal(sayPlain("ದುಃಖ"), "dukkha");
  for (const topic of TOPICS) for (const { kn } of forms(topic)) assert.match(sayPlain(kn), /^[a-zāīūēōṅñṇṭḍḷ ]+$/, kn);
});
