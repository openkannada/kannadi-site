// Tests for the reader review importers, 1 per backlog source: npm test
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { checkItem, decodeImage } from "../src/lib/review/items.ts";
import { analyses, contentKey, converterFixture, readersFirst, dictionaryChecklist, fixturePictures, PICTURES, llmSuite, nudiVerification, sourceLink, tsvLines } from "../scripts/review/sources.ts";

const PNG = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAAAAAA6fptVAAAACklEQVR4nGNgAAAAAgABSK+kcQAAAABJRU5ErkJggg==";
const valid = (items: unknown[]) => items.forEach((it) => assert.deepEqual(checkItem(it).ok, true, JSON.stringify(checkItem(it))));

test("R1: each row of the Nudi page is an item with its picture, our text, its question and its source", () => {
  const html = `<table><tr><th>#</th></tr>
<tr><td>1</td><td><img alt="original" src="data:image/png;base64,${PNG}"></td><td class=kn>ಪೀರಿಕೆ ರಾಜ್ಯದಲ್ಲಿನ</td><td></td><td><a href="https://web.archive.org/web/2002/http://www.kar.nic.in/a.html">source</a></td></tr>
<tr class=flag><td>2</td><td><img alt="original" src="data:image/png;base64,${PNG}"></td><td class=kn>ವೊದಲು &amp; ಆನಂತರ</td><td>ವೊ: is it ಮೊ</td><td><a href="http://web.archive.org/web/2002/b.htm">source</a></td></tr></table>`;
  const items = nudiVerification(html);
  valid(items);
  assert.equal(items.length, 2);
  assert.equal(items[0]!.question, undefined);
  assert.equal(items[1]!.question, "ವೊ: is it ಮೊ", "asks the row's own question");
  assert.equal(items[1]!.output.text, "ವೊದಲು & ಆನಂತರ");
  assert.equal(items[1]!.source.link, "https://web.archive.org/web/2002/b.htm");
  assert.equal(items[0]!.source.image?.data, PNG);
  assert.match(items[1]!.key, /^R1\/nudi-verification:[0-9a-f]{12}$/);
  assert.notEqual(items[0]!.key, items[1]!.key);
});

test("R2 and R12: each fixture line is an item, linked to its archived page, keyed by file and line", () => {
  const text = [
    "# Akruti text.",
    "# Columns: glyph codes, expected Unicode, source and page.",
    "FA 64\tಶಿಕ್ಷಣ\thttps://web.archive.org/web/2004/http://kar.nic.in/b.pdf page 2",
    "",
    "C8 EA\tಲೋಕೋಪಯೋಗಿ\thttp://dpal.kar.nic.in/a.pdf page 1",
    "44 20\tಈ ವರ್ಷ\twritten for kannadi",
  ].join("\n");
  const items = converterFixture("akruti.tsv", text, "R2", new Map([["C8 EA", PNG]]));
  valid(items);
  const k = (codes: string, text: string) => `R2/akruti.tsv:${contentKey(codes, text)}`;
  assert.deepEqual(items.map((i) => i.key), [k("FA 64", "ಶಿಕ್ಷಣ"), k("C8 EA", "ಲೋಕೋಪಯೋಗಿ"), k("44 20", "ಈ ವರ್ಷ")]);
  const shifted = converterFixture("akruti.tsv", `# 1 more comment line\n${text}`, "R2");
  assert.deepEqual(shifted.map((i) => i.key), items.map((i) => i.key), "keys stay when other lines move");
  assert.equal(shifted[0]!.ref, "crates/kannadi/tests/fixtures/akruti.tsv:4", "the ref names the line as it is now");
  assert.equal(items[0]!.source.link, "https://web.archive.org/web/2004/http://kar.nic.in/b.pdf#page=2");
  assert.equal(items[1]!.source.link, "https://web.archive.org/web/http://dpal.kar.nic.in/a.pdf#page=1", "a dead government address goes through the archive");
  assert.equal(items[1]!.source.image?.data, PNG, "uses a picture when the codes match one");
  assert.equal(items[2]!.source.link, "https://github.com/openkannada/kannadi/blob/main/crates/kannadi/tests/fixtures/akruti.tsv#L6", "a line written for kannadi links to its fixture");
  assert.deepEqual(items[2]!.extras?.at(-1), { label: "Where it came from", text: "written for kannadi" });
  assert.equal(items[0]!.ref, "crates/kannadi/tests/fixtures/akruti.tsv:3");
  assert.deepEqual(items.map((i) => i.position), [1, 2, 3]);
  assert.equal(items[0]!.question, undefined);
  assert.match(items[2]!.question ?? "", /no original page/, "a line written for kannadi says so");
  assert.deepEqual(readersFirst(items).map((i) => [i.ref.split(":")[1], i.position]), [["5", 1], ["3", 2], ["6", 3]], "pictures first, lines written for kannadi last");
});

test("sourceLink keeps archive links and finds the page", () => {
  assert.deepEqual(sourceLink("https://web.archive.org/web/1/x.pdf"), { link: "https://web.archive.org/web/1/x.pdf" });
  assert.deepEqual(sourceLink("written for kannadi"), {});
});

test("pictures drawn from the archived PDFs are found by glyph codes", () => {
  const map = fixturePictures(`# Pictures.\n# Columns: glyph codes, PNG in base64.\nC4 DE 20 C9\t${PNG}\n`);
  assert.deepEqual([...map], [["C4 DE 20 C9", PNG]]);
  const items = converterFixture("kan-eng.tsv", "C4 DE 20 C9\tರಾ ಮ\thttps://web.archive.org/web/2004/http://kar.nic.in/b.pdf\n", "R12", map);
  assert.equal(items[0]!.source.image?.data, PNG);
});

test("every committed converter picture is a PNG reader review accepts", () => {
  const map = fixturePictures(readFileSync(PICTURES, "utf8"));
  assert.ok(map.size > 300, `only ${map.size} pictures`);
  for (const [codes, data] of map) {
    assert.match(codes, /^[0-9A-F]{2}( [0-9A-F]{2})*$/);
    assert.equal(decodeImage({ type: "image/png", data }).ok, true, codes);
  }
});

test("R3: each dictionary check-list row is an item with the English word, the main word and the next ones", () => {
  const md = `| # | English | Demand rank | Main word on the page | Next on the page | OK | Better word |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | word | 1 | ಶಬ್ದ (śabda) | ಶಾಬ್ದಿಕ, ವಾಚೆ | [ ] | |
| 5 | toxic | 3 | ವಿಷ (viṣa) |  | [ ] | |`;
  const items = dictionaryChecklist(md);
  valid(items);
  assert.equal(items.length, 2);
  assert.deepEqual(items[0]!.source, { text: "word", lang: "en" });
  assert.equal(items[0]!.output.text, "ಶಬ್ದ", "the word alone, so a fix to the same word reads as correct");
  assert.deepEqual(items[0]!.extras!.slice(0, 2), [
    { label: "In Latin letters", text: "śabda" },
    { label: "Next on the page", text: "ಶಾಬ್ದಿಕ, ವಾಚೆ" },
  ]);
  assert.equal(items[1]!.extras!.length, 2, "no empty Next row");
});

test("R8: a word's readings are 1 item, and each closed-class entry is 1 item with its own question", () => {
  const gold = "# word\tanalysis\tnote\nಮಾಡಿದ\tಮಾಡು+v+rel.past\t\nಮಾಡಿದ\tಮಾಡು+v+past.3sm\t\nಯಿಂದ\t?\tdetached suffix\n";
  const closed = "# form\tflag\tlemma\tpos\ttags\nಅವನು\tNp\tಅವನು\tpron\t\n";
  const items = analyses([{ name: "analyses.tsv", text: gold }], closed);
  valid(items);
  assert.equal(items.length, 3);
  assert.equal(items[0]!.output.text, "ಮಾಡು+v+rel.past\nಮಾಡು+v+past.3sm", "all readings of 1 word together");
  assert.equal(items[0]!.ref, "data/gold/analyses.tsv:2");
  assert.equal(items[1]!.output.text, "? (no analysis)");
  assert.deepEqual(items[1]!.extras, [{ label: "Note", text: "detached suffix" }]);
  assert.match(items[2]!.key, /^R8\/closed-class.tsv:[0-9a-f]{12}$/);
  assert.equal(items[2]!.ref, "data/closed-class.tsv:2");
  assert.equal(items[2]!.output.text, "ಅವನು+pron");
  assert.ok(items[2]!.question);
});

test("R11: only suite items that wait on a reader are kept, with the marked answer and every choice", () => {
  const jsonl = [
    { id: "grammar-case-0001", check: "needs-reader", question: "Which word is the accusative of ಮರ?", passage: "", choices: ["ಮರದ", "ಮರವನ್ನು"], answers: ["B"] },
    { id: "numbers-words-to-digits-0001", check: "needs-reader", question: "Write ಎಪ್ಪತ್ತೇಳು in digits", passage: "", choices: [], answers: ["77"] },
    { id: "numbers-read-0001", check: "computed", question: "x", passage: "", choices: [], answers: ["1"] },
  ]
    .map((o) => JSON.stringify(o))
    .join("\n");
  const items = llmSuite(jsonl);
  valid(items);
  assert.deepEqual(items.map((i) => i.key), ["R11/grammar-case-0001", "R11/numbers-words-to-digits-0001"]);
  assert.equal(items[0]!.output.text, "B. ಮರವನ್ನು");
  assert.deepEqual(items[0]!.extras, [{ label: "Choices", text: "A. ಮರದ\nB. ಮರವನ್ನು" }]);
  assert.equal(items[1]!.output.text, "77");
});

test("tsvLines skips comments and blank lines and keeps line numbers", () => {
  assert.deepEqual(tsvLines("# c\n\na\tb\r\n"), [{ n: 3, cells: ["a", "b"] }]);
});
