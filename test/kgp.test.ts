// The KGP engine against openkannada/nudi-keyboard's own test table, copied to test/fixtures/kgp-cases.tsv.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { backspace, label, typeKey, typeKeys, visible } from "../src/keyboard/kgp.ts";

const unescape = (s: string) => s.replace(/\\u([0-9a-fA-F]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16)));
const cases = readFileSync(new URL("fixtures/kgp-cases.tsv", import.meta.url), "utf8")
  .split("\n")
  .filter((l) => l && !l.startsWith("#"))
  .map((l) => l.split("\t") as [string, string, string]);

test("every case in the nudi-keyboard table but the Right Alt keys types what Keyman types", () => {
  const typed = cases.filter(([keys]) => !keys.startsWith("["));
  assert.ok(typed.length >= 110, `${typed.length} cases`);
  for (const [keys, expected, what] of typed) assert.equal(visible(typeKeys(unescape(keys))), unescape(expected), `${keys}: ${what}`);
});

test("keys outside the layout pass through, and a deadkey never shows", () => {
  assert.equal(visible(typeKeys("knfnw, kfff.")), "ಕನ್ನಡ, ಕ್.");
  assert.doesNotMatch(visible(typeKeys("nff")), /[-]/);
  assert.equal(typeKey("", " "), " ");
});

test("backspace takes the last character with its deadkeys", () => {
  assert.equal(visible(backspace(typeKeys("nff"))), "ನ");
  assert.equal(backspace(typeKeys("kA")), "ಕ");
  assert.equal(backspace(""), "");
});

test("key labels show what each key types alone", () => {
  assert.equal(label("k"), "ಕ");
  assert.equal(label("A"), "ಆ");
  assert.equal(label("f"), "◌್");
  assert.equal(label("M"), "◌ಂ");
});

test("a typing test scores whole words against the passage", async () => {
  const { score } = await import("../src/keyboard/score.ts");
  const passage = "ಕನ್ನಡ ನಾಡು ನುಡಿ";
  assert.deepEqual(score(passage, "ಕನ್ನಡ ನಾಡ", 60, false), { typed: 1, correct: 1, wrong: 0, wpm: 1, accuracy: 100, marks: [true] });
  assert.deepEqual(score(passage, "ಕನ್ನಡ ನಾಡ", 60, true).marks, [true, false], "the last word counts once the test ends");
  assert.equal(score(passage, "ಕನ್ನಡ ನಾಡು ನುಡಿ ", 30, false).wpm, 6);
  assert.equal(score(passage, "ಕನ್ನಡ ನಾಡು ", 60, false).accuracy, 100);
  assert.equal(score(passage, "", 0, false).accuracy, 0);
  assert.equal(score("ಕೊ", "ಕೊ", 60, true).correct, 1);
  assert.equal(score("ಕೊ", "ಕೊ", 60, true).correct, 1, "ೊ typed in 2 parts matches the composed sign");
});

test("KGP typing in the test matches a passage typed by a Nudi typist", async () => {
  const { score } = await import("../src/keyboard/score.ts");
  assert.equal(score("ಕರ್ನಾಟಕ ಸಂಸ್ಕೃತ", visible(typeKeys("krfnAqk sMsfkRt")), 60, true).correct, 2);
});
