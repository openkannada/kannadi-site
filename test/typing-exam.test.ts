// Tests for the exam-length passages of the typing test and the exam rules its page cites: npm test
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import passages from "../data/typing-passages.json" with { type: "json" };
import { PAGES, type PracticePage } from "../src/content/pages.ts";
import { EXAM_SECONDS, PRACTICE_SECONDS, startSeconds, type Passage } from "../src/keyboard/exam.ts";

const list = passages.passages as Passage[];
const GAZETTE = "https://cdnbbsr.s3waas.gov.in/s3ec03ca793d8b79c1b6665cf109d6077a/uploads/2026/08/2026082812.pdf";

test("an exam-length passage lasts the 15 minutes of the court test, and picking one sets the clock to it", () => {
  const exam = list.filter((p) => p.exam);
  assert.deepEqual(exam.map((p) => p.title), ["ಭಾರತದ ಸಂವಿಧಾನ", "ಕರ್ನಾಟಕ", "ಭಾರತೀಯ ಮಾಹಿತಿ ಹಕ್ಕು ಕಾಯಿದೆ, ೨೦೦೫"]);
  for (const p of exam) {
    assert.ok(p.text.split(/\s+/).length >= 20 * 15, `${p.title} runs out before 15 minutes at 20 words a minute`);
    assert.match(p.text, /^[ಀ-೿‌‍ ,.]+$/, `${p.title} has letters a Kannada keyboard cannot type`);
    assert.ok(Number.isInteger(p.revision));
  }
  assert.equal(EXAM_SECONDS, 15 * 60);
  for (const p of list) assert.equal(startSeconds(p), p.exam ? EXAM_SECONDS : PRACTICE_SECONDS, p.title);
  assert.match(readFileSync(new URL("../src/components/TypingTest.astro", import.meta.url), "utf8"), /<option value=\{EXAM_SECONDS\}>15 minutes<\/option>/);
});

test("the typing test page gives the court exam rules as the notification states them, with its source", () => {
  const page = PAGES.find((p): p is PracticePage => p.slug === "kannada-typing-test")!;
  const exam = page.exam!;
  const text = exam.paragraphs.join(" ");
  assert.ok(exam.source.includes(GAZETTE), "the rules cite the Gazette notification");
  for (const rule of ["15 minutes", "out of 100", "at least 50 in both", "10 marks", "Senior Grade"]) assert.ok(text.includes(rule), `the rules lack ${rule}`);
  assert.match(text, /Kannada typewriter layout, where w types ತ and q types ಶ\. On Nudi KGP, t types ತ/, "the court chart is the typewriter layout, and the page tells it apart from KGP");
  assert.doesNotMatch(JSON.stringify(page), /words a minute to pass|\d+ words a minute/, "no speed rule, as the notification gives none");
  assert.ok(page.faq.some((f) => f.a.includes('href="#exam-heading"')));
});
