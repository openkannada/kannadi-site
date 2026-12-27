// Tests for the converter pages' 2 boxes with the real converter: the samples, the marks and the downloads: npm test
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { ALL_PAGES, type ToolPage } from "../src/content/pages.ts";
import { CONVERTERS } from "../src/content/converters.ts";
import { pasted, unreadNote } from "../src/editor/files.ts";
import { bestLayout, convertLegacy, drawsKannadaDigits, fontLayout, isLegacyFont, syllableStarts, toNudi } from "../src/editor/kannadi.ts";
import { nudiNotes } from "../src/editor/text.ts";
import { initSync } from "../src/editor/wasm/kannadi_wasm.js";
import { CONVERTER_EN } from "../src/i18n/converter.ts";
import { EDITOR_EN } from "../src/i18n/editor.en.ts";
import { type BoxConverter, convertBox, convertedEnglish, downloadName, markedHtml, turned } from "../src/lib/convert-box.ts";

globalThis.Node ??= { TEXT_NODE: 3, ELEMENT_NODE: 1 } as typeof Node;
initSync({ module: readFileSync(new URL("../src/editor/wasm/kannadi_wasm_bg.wasm", import.meta.url)) });

const k: BoxConverter = {
  convertLegacy, bestLayout, drawsKannadaDigits, fontLayout, isLegacyFont, syllableStarts, toNudi, pasted, nudiNotes,
  unreadNote: (unread) => unreadNote(unread, EDITOR_EN.files),
};
const box = (direction: "to-unicode" | "to-nudi", text: string, html = "") => convertBox(direction, text, k, CONVERTER_EN, "en", { html });
// The Kannada drafts too, so their samples are checked before they are read.
const converterPages = ALL_PAGES.filter((p): p is ToolPage & { converter: NonNullable<ToolPage["converter"]> } => p.kind === "tool" && !!p.converter);

test("every converter page opens with its 2 boxes, and its sample converts to the result it shows", () => {
  assert.deepEqual(converterPages.filter((p) => !p.lang).map((p) => p.slug).sort(), [...CONVERTERS.slugs].sort());
  for (const { slug, converter } of converterPages) {
    const r = box(converter.direction, converter.sample);
    assert.equal(r.text, converter.result, slug);
    assert.deepEqual(r.unknown, [], `${slug}: the sample has marks`);
    assert.equal(r.status, "", `${slug}: the sample has a note`);
    if (converter.reverse) assert.ok(converterPages.some((p) => p.slug === converter.reverse && p.converter.reverse === slug), `${slug} and its reverse name each other`);
  }
});

test("a glyph with no Kannada letter is marked and counted, and Unicode text is left as it is", () => {
  const marked = box("to-unicode", "PÀ£ÀßqÀ ÿ £ÁqÀÄ");
  assert.equal(marked.text, "ಕನ್ನಡ ÿ ನಾಡು");
  assert.deepEqual(marked.unknown, [6]);
  assert.equal(marked.status, "1 glyph has no Kannada letter and is marked. Open the text in the editor to fix it.");
  assert.equal(markedHtml(marked.text, marked.unknown), 'ಕನ್ನಡ <mark class="conv-unknown">ÿ</mark> ನಾಡು');
  const unicode = box("to-unicode", "ಕನ್ನಡ ನಾಡು");
  assert.equal(unicode.text, "ಕನ್ನಡ ನಾಡು");
  assert.equal(unicode.status, CONVERTER_EN.unicode);
  assert.equal(box("to-unicode", "Hello").status, "", "English left as it is gets no note");
});

test("text pasted from Word converts by its fonts, so English in another font stays English", async () => {
  const { DOMParser } = await import("linkedom");
  const saved = globalThis.DOMParser;
  globalThis.DOMParser = DOMParser as unknown as typeof globalThis.DOMParser;
  try {
    const html = '<html><body><!--StartFragment--><p><span style="font-family:Nudi 01 e">PÀ£ÀßqÀ</span> <span style="font-family:Arial">Karnataka</span></p><!--EndFragment--></body></html>';
    const byFonts = box("to-unicode", "PÀ£ÀßqÀ Karnataka", html);
    assert.deepEqual([byFonts.text, byFonts.status, byFonts.fonts], ["ಕನ್ನಡ Karnataka", "", true]);
    const codes = "ÃæçñÜÃÜá D ÊÜÐÜì";
    const unread = box("to-unicode", `PÀ£ÀßqÀ ${codes}`, `<html><body><p><font face="Nudi 01 e">PÀ£ÀßqÀ</font> <font face="SHREE-KAN7-0851">${codes}</font></p></body></html>`);
    assert.deepEqual([unread.text, unread.status], [`ಕನ್ನಡ ${codes}`, "Some text in SHREE-KAN7-0851 could not be read and was left as it was."]);
    const said = (font: string) => `Some text in ${font} could not be read and was left as it was.`;
    const alone = box("to-unicode", codes, `<html><body><p><font face="AkrutiOfficeKannada">${codes}</font></p></body></html>`);
    assert.deepEqual([alone.text, alone.status], [codes, said("AkrutiOfficeKannada")], "never guessed at");
    const known = pasted(`<html><body><p><font face="KN-Old">${codes}</font></p></body></html>`, codes, { ...k, isLegacyFont: (name) => name === "KN-Old", convert: () => assert.fail("nothing to convert") });
    assert.deepEqual([known.text, known.keptFonts], [codes, ["KN-Old"]], "a font only the converter knows is old");
    const page = box("to-unicode", codes, `<html><head><style>body { font-family: SHREE-KAN7-0851 }</style></head><body><p>${codes}</p></body></html>`);
    assert.deepEqual([page.text, page.status], [codes, said("SHREE-KAN7-0851")], "a font set for the whole page");
    const blank = box("to-unicode", "PÀ£ÀßqÀ £ÁqÀÄ", '<html><body><p><font face="Nudi 01 e">PÀ£ÀßqÀ <font face="">£ÁqÀÄ</font></font></p></body></html>');
    assert.equal(blank.text, "ಕನ್ನಡ ನಾಡು", "a blank font name leaves the font around it");
    const english = "Government of Karnataka, Department of School Education: ";
    const mixed = box("to-unicode", english + codes, `<html><body><p>${english}<font face="Old Font">${codes}</font></p></body></html>`);
    assert.deepEqual([mixed.text, mixed.status], [english + codes, said("Old Font")]);
    const nudi = "¸ÀPÁðj ¥ÁæxÀ«ÄPÀ ±Á¯ÉUÀ¼À°è";
    const guessed = box("to-unicode", nudi, `<html><body><p><font face="Times">${nudi}</font></p></body></html>`);
    assert.deepEqual([guessed.text, guessed.status], ["ಸರ್ಕಾರಿ ಪ್ರಾಥಮಿಕ ಶಾಲೆಗಳಲ್ಲಿ", ""], "Nudi text left in an ordinary font still converts");
    const both = box("to-unicode", `${nudi} ${codes}`, `<html><body><p><font face="Times">${nudi}</font> <font face="AkrutiOfficeKannada">${codes}</font></p></body></html>`);
    assert.deepEqual([both.text, both.status], [`ಸರ್ಕಾರಿ ಪ್ರಾಥಮಿಕ ಶಾಲೆಗಳಲ್ಲಿ ${codes}`, said("AkrutiOfficeKannada")]);
    const letters = [...nudi].map((c, i) => (i % 2 ? `<b>${c}</b>` : c)).join("");
    const split = box("to-unicode", `${nudi} ${codes}`, `<html><body><p><font face="Times">${letters}</font> <font face="AkrutiOfficeKannada">${codes}</font></p></body></html>`);
    assert.equal(split.text, both.text, "a run for each letter");
    for (const [words, gap] of [["Department of Education", "</font> "], ["Government of Karnataka order", " </font>"]] as const) {
      const three = box("to-unicode", `${nudi} ${words} ${codes}`, `<html><body><p><font face="Times">${nudi}${gap}${words} <font face="AkrutiOfficeKannada">${codes}</font></p></body></html>`);
      assert.equal(three.text, `ಸರ್ಕಾರಿ ಪ್ರಾಥಮಿಕ ಶಾಲೆಗಳಲ್ಲಿ ${words} ${codes}`, "English on the same line");
    }
    const [first, ...rest] = nudi.split(" ");
    for (const words of [`${first} <b>Karnataka</b>`, `${first}<b> Karnataka</b>`]) {
      const spaced = box("to-unicode", `${first} Karnataka ${codes}`, `<html><body><p><font face="Times">${words}</font> <font face="AkrutiOfficeKannada">${codes}</font></p></body></html>`);
      assert.equal(spaced.text, `ಸರ್ಕಾರಿ Karnataka ${codes}`, "words of 1 font are judged apart");
    }
    const fonts = box("to-unicode", `${codes} Karnataka (${rest[0]})`, `<html><body><p><font face="Baraha Kan New">${codes}</font> <font face="Arial">Karnataka (</font><font face="Times">${rest[0]}</font><font face="Arial">)</font></p></body></html>`);
    assert.deepEqual([fonts.text, fonts.status], [`${codes} Karnataka (ಪ್ರಾಥಮಿಕ)`, said("Baraha Kan New")], "a run in another font is judged apart");
    const against = box("to-unicode", `${codes}${first}`, `<html><body><p><font face="Baraha Kan New">${codes}</font><font face="Times">${first}</font></p></body></html>`);
    assert.deepEqual([against.text, against.status], [`${codes}ಸರ್ಕಾರಿ`, said("Baraha Kan New")], "text right after an unread font");
    const digits = box("to-unicode", "PÀ£ÁðlPÀ 2026", '<html><body><p><font face="Nudi 01 e">PÀ£Á</font><font face="Nudi 01 k">ðlPÀ 2026</font></p></body></html>');
    assert.equal(digits.text, "ಕರ್ನಾಟಕ ೨೦೨೬", "a word in 2 fonts converts whole, and the k font's digits are Kannada");
    const plain = box("to-unicode", "PÀ£ÀßqÀ £ÁqÀÄ £ÀÄr PÀ£ÀßqÀ Karnataka");
    assert.equal(plain.text, "ಕನ್ನಡ ನಾಡು ನುಡಿ ಕನ್ನಡ ಏಚಿಡಿಟಿಚಿಣಚಿಞಚಿ", "without the fonts, the English converts too");
    assert.equal(plain.status, CONVERTER_EN.english.replace("{word}", "Karnataka"));
    assert.equal(plain.fonts, false);
    const lost = box("to-unicode", "PÀ£ÀßqÀ Karnataka State");
    assert.deepEqual([lost.text, lost.status], ["PÀ£ÀßqÀ Karnataka State", CONVERTER_EN.mixed], "Nudi among more English is left as it is, with a note");
  } finally {
    globalThis.DOMParser = saved;
  }
});

test("Unicode to Nudi says how many characters stayed as typed", () => {
  const r = box("to-nudi", "ಕನ್ನಡ abc");
  assert.equal(r.text, "PÀ£ÀßqÀ abc");
  assert.equal(r.status, "3 characters have no Nudi glyph and stayed as typed.");
});

test("the result is escaped, and marks fall on whole characters", () => {
  assert.equal(markedHtml('<b>&"', []), "&lt;b&gt;&amp;&quot;");
  assert.equal(markedHtml("a😀b", [1]), 'a<mark class="conv-unknown">😀</mark>b');
  assert.equal(markedHtml("a😀b", [1, 2]), 'a<mark class="conv-unknown">😀</mark>b', "an offset inside a marked character");
  assert.equal(markedHtml("ab", [1, 1, 5, -1]), 'a<mark class="conv-unknown">b</mark>', "repeated and out-of-range offsets");
});

test("downloads are named after the file they came from", () => {
  assert.equal(downloadName("to-unicode", "Order 12.docx"), "Order 12-unicode.docx");
  assert.equal(downloadName("to-unicode", null), "kannada-unicode.docx");
  assert.equal(downloadName("to-nudi", "letter.txt"), "letter-nudi.txt");
  assert.equal(downloadName("to-unicode", 'a:b?"c.pdf'), "a-b-c-unicode.docx");
});

test("a page that converts both ways turns its boxes round, and its result converts back to the sample", () => {
  const both = converterPages.filter((p) => p.converter.swap);
  assert.deepEqual(both.map((p) => p.slug), ["nudi-4-to-nudi-6"]);
  for (const { converter } of both) {
    assert.ok(!converter.reverse, "the arrow does 1 thing");
    const back = turned(converter);
    assert.deepEqual(back, { direction: "to-nudi", from: converter.to, to: converter.from });
    assert.equal(box(back.direction, converter.result).text, converter.sample);
    assert.equal(turned(back).direction, converter.direction);
  }
});

test("English shows as a word of 4 or more plain letters that did not come through the conversion", () => {
  assert.equal(convertedEnglish("PÀ£ÀßqÀ Karnataka", "ಕನ್ನಡ ಏಚಿಡಿಟಿಚಿಣಚಿಞಚಿ"), "Karnataka");
  assert.equal(convertedEnglish("PÀ£ÀßqÀ Karnataka", "ಕನ್ನಡ Karnataka"), null, "kept by its font");
  // Nudi words that happen to be plain letters, such as ಕಿರಿಕಿರಿ in QjQj, have capitals inside them.
  assert.equal(convertedEnglish("QjQj EAr Cwy MAn", "ಕಿರಿಕಿರಿ ಇಂಡಿ ಅತಿಥಿ ಒಂಟಿ"), null);
});

test("English shows as 3 or more capitals too, which real Nudi text never has as a whole word", () => {
  assert.equal(convertedEnglish("PÀ£ÀßqÀ KARNATAKA", "ಕನ್ನಡ ಏಎಖಓಎಖಎಏಎ"), "KARNATAKA");
  assert.equal(convertedEnglish("PÀ£ÀßqÀ PDF", "ಕನ್ನಡ ಠಊಈ"), "PDF");
  assert.equal(convertedEnglish("GST", "ಗ್ಸ್ತ"), "GST");
  // A vowel with the anusvara and ಕಿ or ಗಿ is all capitals in Nudi: ಅಂಕಿ, ಅಂಗಿ, ಎಂಎ and ಎಂಎಂ.
  assert.equal(convertedEnglish("CAQ CA±ÀUÀ¼ÀÄ CAV JAJ JAJA", "ಅಂಕಿ ಅಂಶಗಳು ಅಂಗಿ ಎಂಎ ಎಂಎಂ"), null);
  // 207 lines typed on Karnataka government pages in 2002, from the library's corpus.
  const kannadi = process.env.KANNADI_DIR ?? new URL("../.kannadi", import.meta.url).pathname;
  const corpus = readFileSync(`${kannadi}/corpus/nudi-2002.tsv`, "utf8").split("\n").filter((l) => l && !l.startsWith("#"));
  assert.ok(corpus.length > 200);
  for (const line of corpus) {
    const text = new TextDecoder("windows-1252").decode(Uint8Array.from(line.split("\t")[3]!.split(" "), (h) => parseInt(h, 16)));
    assert.equal(convertedEnglish(text, ""), null, text);
  }
});

test("a text file converts as plain text: it stays editable, and English in it gets the note", () => {
  const text = "PÀ£ÀßqÀ £ÁqÀÄ £ÀÄr PÀ£ÀßqÀ Karnataka";
  const convert = (t: string, layout: Parameters<typeof convertLegacy>[1]["layout"], kannadaDigits = false) => convertLegacy(t, { layout, kannadaDigits });
  const opened = pasted("", text, { convert, bestLayout });
  const r = convertBox("to-unicode", text, k, CONVERTER_EN, "en", { opened });
  assert.deepEqual([r.text, r.status, r.fonts], ["ಕನ್ನಡ ನಾಡು ನುಡಿ ಕನ್ನಡ ಏಚಿಡಿಟಿಚಿಣಚಿಞಚಿ", CONVERTER_EN.english.replace("{word}", "Karnataka"), false]);
});

test("no page promises that text with no marks converted cleanly, since English in plain text converts unmarked", () => {
  assert.doesNotMatch(JSON.stringify(ALL_PAGES), /no marks converted cleanly/);
});
