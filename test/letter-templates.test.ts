// Tests for the editor's letter templates: npm test
import assert from "node:assert/strict";
import { test } from "node:test";

import { blanks, LETTER_TEMPLATES } from "../src/content/letter-templates.ts";
import { EDITOR_EN } from "../src/i18n/editor.en.ts";
import { EDITOR_KN } from "../src/i18n/editor.kn.ts";

const KANNADA = /[\u0C80-\u0CFF]/u;

test("blanks finds each bracketed part in order, with offsets that cut it out exactly", () => {
  const text = "ಇಂದ,\n[ಹೆಸರು],\n[ಊರು].";
  const found = blanks(text);
  assert.deepEqual(found.map((b) => b.label), ["ಹೆಸರು", "ಊರು"]);
  for (const b of found) assert.equal(text.slice(b.start, b.end), `[${b.label}]`);
  assert.deepEqual(blanks("no blanks [\n] here"), []);
});

test("the editor has the 4 letters people search for, each with its own id and file name", () => {
  assert.deepEqual(LETTER_TEMPLATES.map((l) => l.id), ["leave", "application", "bank", "informal"]);
  assert.equal(new Set(LETTER_TEMPLATES.map((l) => l.file)).size, LETTER_TEMPLATES.length);
  for (const l of LETTER_TEMPLATES) assert.match(l.file, /^[a-z]+(-[a-z]+)*$/);
});

test("a letter with a published source names it, with a link, a publisher and the part it follows", () => {
  for (const l of LETTER_TEMPLATES) {
    if (!l.source) continue;
    assert.match(l.source.url, /^https:\/\/[^/]+\.[a-z]+\//, l.id);
    assert.ok(!l.source.url.includes("example."), l.id);
    assert.match(l.source.short.kn, KANNADA, l.id);
    assert.ok(l.source.short.en.startsWith("DSERT"), l.id);
    for (const field of ["title", "publisher"] as const) assert.ok(l.source[field].trim().length > 2, `${l.id} ${field}`);
    assert.match(l.source.where.en, /^printed pages? \d/, l.id);
    assert.match(l.source.where.kn, /^ಮುದ್ರಿತ ಪುಟ/, l.id);
    assert.match(l.source.title, KANNADA, l.id);
  }
});

test("every letter is Kannada with blanks to fill, a date, and a closing over the signature", () => {
  for (const l of LETTER_TEMPLATES) {
    const parts = blanks(l.text);
    assert.ok(parts.length >= 5, l.id);
    for (const b of parts) assert.match(b.label, KANNADA, `${l.id}: ${b.label}`);
    assert.match(l.text, /ದಿನಾಂಕ: \[ದಿನಾಂಕ\]/, l.id);
    assert.match(l.text, /^ಇಂತಿ /m, l.id);
    assert.doesNotMatch(l.text, /[A-Za-z]/, l.id);
    assert.doesNotMatch(l.text, /\[\]|\[[^\]\n]*$/m, l.id);
  }
});

test("formal letters put the sender, the receiver, the salutation and the subject in the order the DSERT models teach", () => {
  for (const l of LETTER_TEMPLATES.filter((t) => t.id !== "informal")) {
    const at = (s: RegExp) => l.text.search(s);
    const order = [/^(ಇಂದ|ಇವರಿಂದ),$/m, /^ಇವರಿಗೆ,$/m, /^ಮಾನ್ಯರೆ,$/m, /^ವಿಷಯ: /m, /^ವಂದನೆಗಳೊಂದಿಗೆ,$/m, /^ಇಂತಿ ತಮ್ಮ /m].map(at);
    assert.ok(order.every((n) => n >= 0), `${l.id}: ${order}`);
    assert.deepEqual([...order].sort((a, b) => a - b), order, l.id);
    assert.match(l.text, /^ವಿಷಯ: .*ಕುರಿತು\.$/m, l.id);
  }
  const application = LETTER_TEMPLATES.find((t) => t.id === "application")!.text;
  assert.ok(application.indexOf("ದಿನಾಂಕ:") > application.indexOf("ಇಂತಿ ತಮ್ಮ ವಿಶ್ವಾಸಿ"), "the petition model dates the letter under the signature");
  const informal = LETTER_TEMPLATES.find((t) => t.id === "informal")!.text;
  assert.match(informal, /^ಕ್ಷೇಮ\s+ಶ್ರೀ$/m, "a personal letter opens with ಕ್ಷೇಮ and ಶ್ರೀ");
  assert.ok(informal.indexOf("ದಿನಾಂಕ") < informal.indexOf("ಪ್ರೀತಿಯ"), "the place and date open a personal letter");
  assert.match(informal, /^ಇಂತಿ ತಮ್ಮ ಪ್ರೀತಿಯ,$/m);
  assert.ok(informal.indexOf("ಹೊರ ವಿಳಾಸ") > informal.indexOf("ಇಂತಿ"), "the envelope address comes last");
});

test("only the bank letter, which no Karnataka source teaches, goes without a source, and the others link to their archived PDFs", () => {
  assert.deepEqual(LETTER_TEMPLATES.filter((l) => !l.source).map((l) => l.id), ["bank"]);
  for (const l of LETTER_TEMPLATES) if (l.source) assert.match(l.source.url, /^https:\/\/web\.archive\.org\/web\/\d+\/https:\/\/dsert\.karnataka\.gov\.in\/.+\.pdf$/, l.id);
});

test("the editor's template and PDF strings exist in English and Kannada", () => {
  for (const S of [EDITOR_EN, EDITOR_KN]) {
    assert.ok(S.menu.templates && S.templates.heading && S.templates.intro && S.save.pdf && S.save.pdfHint);
    assert.match(S.templates.source, /\{source\}.*\{where\}/);
    assert.ok(S.templates.common);
    assert.match(S.templates.used, /\{name\}/);
  }
  for (const l of LETTER_TEMPLATES) assert.match(l.name.kn, KANNADA);
});
