import assert from "node:assert/strict";
import { test } from "node:test";

import { voiceProblems } from "../scripts/voice-rules.ts";

const rules = (text: string) => voiceProblems(text).map((p) => p.rule);

test("vague process words, filler own, labels and disclaimers fail the voice lint", () => {
  for (const [text, rule] of [
    ["Convert the file step by step.", "vague process phrase"],
    ["Fix the marks one by one.", "vague process phrase"],
    ["Save it easily as a Word file.", "vague process phrase"],
    ["Done in a few clicks.", "vague process phrase"],
    ["Type on the KGP layout right here.", "vague process phrase"],
    ["Open your own file.", '"own" that adds nothing'],
    ["Each tool has its own page.", '"own" that adds nothing'],
    ["Free. No signup needed.", "label"],
    ["Spell check (Beta)", "label"],
    ["Please note that results may vary.", "disclaimer"],
  ] as const) {
    assert.ok(rules(text).includes(rule), `"${text}" passes the ${rule} rule`);
  }
});

test("plain sentences, a named owner and inline code pass the voice lint", () => {
  for (const text of [
    "Choose Open and pick the PDF.",
    "Put f between the consonants: k f k gives ಕ್ಕ.",
    "The file is in Tesseract's own tessdata folder.",
    "Kannada should be as easy to use on a computer as English.",
    "Run `kannadi own --step-by-step` to see.",
    "Most have had very few people working on them.",
    "ಆಮೆ is a turtle or a tortoise.",
    "ಸೂರ್ಯೋದಯ is sunrise.",
  ]) {
    assert.deepEqual(voiceProblems(text), [], `"${text}" fails the voice lint`);
  }
});
