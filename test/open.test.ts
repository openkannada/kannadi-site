// Tests for opening files with the real library: real formats, and files that are broken, empty, locked or too long: npm test
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

import { writeDocx } from "../src/editor/docx.ts";
import { MAX_TEXT, NotText, openFile, openRich } from "../src/editor/files.ts";
import { bestLayout, convertLegacy, decodeWindows1252, drawsKannadaDigits, fontLayout, isLegacyFont, readPdf, readWord, syllableStarts } from "../src/editor/kannadi.ts";
import { initSync as initPdf } from "../src/editor/pdf/kannadi_wasm.js";
import { docFont, layoutSample, notText, PDF_READER_LOAD } from "../src/editor/text.ts";
import { initSync } from "../src/editor/wasm/kannadi_wasm.js";
import { readZip, writeZip } from "../src/editor/zip.ts";
import { FONT_LINES } from "./font-lines.ts";
import { lockedPdf, noTextPdf, pageObjects, pdfFile, textPdf } from "./pdf-files.ts";
import { compound, rtfFile, wordDoc } from "./word-files.ts";

initSync({ module: readFileSync(new URL("../src/editor/wasm/kannadi_wasm_bg.wasm", import.meta.url)) });
// readPdf loads its own module the first time a PDF opens; set up here, it finds the module ready.
initPdf({ module: readFileSync(new URL("../src/editor/pdf/kannadi_wasm_bg.wasm", import.meta.url)) });

type Layout = Parameters<typeof convertLegacy>[1]["layout"];
const io = { convert: (text: string, layout: Layout, kannadaDigits?: boolean) => convertLegacy(text, { layout, kannadaDigits }), bestLayout, decodeWindows1252, drawsKannadaDigits, fontLayout, isLegacyFont, syllableStarts, readWord, readPdf };
const NUDI = "PÀ£ÀßqÀ £ÁqÀÄ"; // ಕನ್ನಡ ನಾಡು
const LINE = "¸ÀPÁðj ¥ÁæxÀ«ÄPÀ ±Á¯ÉUÀ¼À°è ²PÀëPÀjUÉ vÀgÀ¨ÉÃw ¤ÃqÀÄªÀÅzÀÄ.\n";
const OLE = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1];

const file = (body: Uint8Array | string, name: string) => new File([body as BlobPart], name);
const refused = (kind: string) => (e: unknown) => e instanceof NotText && e.kind === kind;

test("a Nudi text file opens converted, in Windows-1252 and in UTF-8", async () => {
  const latin1 = Uint8Array.from(NUDI, (c) => c.charCodeAt(0));
  assert.equal((await openFile(file(latin1, "old.txt"), io)).text, "ಕನ್ನಡ ನಾಡು");
  assert.equal((await openFile(file(NUDI, "utf8.txt"), io)).text, "ಕನ್ನಡ ನಾಡು");
});

test("Nudi lines in a mostly Unicode file convert, and the Unicode lines stay as they are", async () => {
  const text = `ಕನ್ನಡ ನಾಡು ಮತ್ತು ಜನರು ಬಹಳ ಒಳ್ಳೆಯವರು\n${NUDI}\nಯೂನಿಕೋಡ್ ಸಾಲು ಇಲ್ಲಿದೆ`;
  const opened = await openFile(file(text, "mixed.txt"), io);
  assert.equal(opened.text, "ಕನ್ನಡ ನಾಡು ಮತ್ತು ಜನರು ಬಹಳ ಒಳ್ಳೆಯವರು\nಕನ್ನಡ ನಾಡು\nಯೂನಿಕೋಡ್ ಸಾಲು ಇಲ್ಲಿದೆ");
  assert.equal(opened.converted, NUDI.length);
});

test("the layout of a long text is judged on a sample, in well under a second", () => {
  const long = LINE.repeat(Math.ceil(4_000_000 / LINE.length));
  const sample = layoutSample(long);
  assert.ok(sample.length <= 64 * 1024 + 7, `${sample.length}`);
  assert.ok(long.startsWith(sample.slice(0, 100)) && sample.endsWith(long.slice(-100)), "the sample takes in the start and the end");
  assert.equal(layoutSample(NUDI), NUDI);
  const started = performance.now();
  assert.equal(bestLayout(long), "nudi");
  // Judging all 4 million characters took 7 seconds.
  assert.ok(performance.now() - started < 1_500, `${Math.round(performance.now() - started)} ms`);
});

test("a file with 200,000 short lines opens", async () => {
  const text = "ಕನ್ನಡ\n".repeat(200_000);
  assert.equal((await openFile(file(text, "words.txt"), io)).text, text);
});

test("a file with more text than the editor holds is refused before it is converted", async () => {
  const never = { convert: () => assert.fail("not converted"), bestLayout: () => assert.fail("not judged"), decodeWindows1252, drawsKannadaDigits, fontLayout, isLegacyFont, syllableStarts, readWord, readPdf };
  const long = LINE.repeat(Math.ceil((MAX_TEXT + 1) / LINE.length));
  await assert.rejects(openFile(file(long, "book.txt"), never), refused("large"));
  await assert.rejects(openFile(file(await writeDocx(long), "book.docx"), never), refused("large"));
  assert.equal((await openFile(file(LINE.repeat(1000), "chapter.txt"), io)).text.split("\n").length, 1001);
});

test("an empty file is refused, whatever its name, so it never empties the document", async () => {
  for (const name of ["empty.txt", "empty.pdf", "empty.docx", "empty.html"]) {
    await assert.rejects(openFile(file(new Uint8Array(0), name), io), refused("empty"), name);
  }
});

const FONTS = ["Times New Roman", "Nudi 01 e", "Nudi 04 k", "AkrutiKndPadma", "Shree-Kan-0851", "BRH Kannada"];

test("a Word 97-2003 .doc in Nudi opens converted, 1 line per paragraph, with English kept", async () => {
  const doc = wordDoc({
    fonts: FONTS,
    body: [
      [{ font: 1, text: LINE.trim() }],
      [{ font: 0, text: "Ward 12, Bengaluru: " }, { font: 5, text: "PÀ£À" }, { font: 1, text: "ßqÀ" }],
    ],
  });
  const opened = await openFile(file(doc, "circular.doc"), io);
  assert.equal(opened.text, "ಸರ್ಕಾರಿ ಪ್ರಾಥಮಿಕ ಶಾಲೆಗಳಲ್ಲಿ ಶಿಕ್ಷಕರಿಗೆ ತರಬೇತಿ ನೀಡುವುದು.\nWard 12, Bengaluru: ಕನ್ನಡ");
  assert.deepEqual(opened.layouts, ["nudi"]);
  assert.deepEqual(opened.unknown, []);
  assert.equal(opened.converted, LINE.trim().length + "PÀ£ÀßqÀ".length, "a word split between 2 Nudi fonts converts whole");
});

test("a .doc stored as UTF-16 keeps Unicode Kannada, reads symbol-font codes, and puts footnotes after a blank line", async () => {
  const doc = wordDoc({
    fonts: FONTS,
    unicode: true,
    body: [[{ font: 1, text: "\uF050\uF0C0 ಮತ್ತು PÀ" }]],
    footnotes: [[{ font: 0, text: "Note " }, { font: 1, text: "£ÁqÀÄ" }]],
  });
  const opened = await openFile(file(doc, "notes.doc"), io);
  assert.equal(opened.text, "ಕ ಮತ್ತು ಕ\n\nNote ನಾಡು");
});

test("an RTF file converts each font in its layout, with Kannada digits for the k fonts", async () => {
  const rtf = rtfFile(FONTS, [
    [{ font: 2, text: "¥ÀÄl 12" }, { font: 0, text: " page 12" }],
    [{ font: 3, text: "dâ}â" }, { font: 0, text: " ಕನ್ನಡ" }],
    [{ font: 1, text: "12 " }, { font: 2, text: "12" }],
  ]);
  const opened = await openFile(file(rtf, "letter.rtf"), io);
  assert.equal(opened.text, "ಪುಟ ೧೨ page 12\nಕನ ಕನ್ನಡ\n12 ೧೨");
  assert.deepEqual(new Set(opened.layouts), new Set(["nudi", "akruti"]));
});

test("text in a legacy font with no table stays as typed, and RTF opens by its contents whatever its name", async () => {
  const rtf = rtfFile(FONTS, [[{ font: 4, text: "PÜ®Ü°vÜ" }, { font: 1, text: " PÀ" }]]);
  assert.equal(notText(new TextEncoder().encode(rtf)), "rtf");
  for (const name of ["letter.rtf", "letter.txt", "letter.doc"]) {
    assert.equal((await openFile(file(rtf, name), io)).text, "PÜ®Ü°vÜ ಕ", name);
  }
});

test("the fonts of each layout are the ones the converter knows", () => {
  const legacyLayout = (family: string) => docFont(family, io)?.layout ?? undefined;
  const names = [
    "Shree-Kan-0850", "SHREE-KAN-0850 Bold", "Shree_Kan_0850", "SHREE-KAN7-0850", "SHREE_KAN7_0850", "SHREE-KAN7-0850-Bold", "SHREE-KAN7-Shreenidhi-0850",
    "Kan-EngPraja", "Kan-EngDeepa", "NudiB-Akshar", "NudiB_Akshar", "Nudi B-Akshara", "Nudi 01 e", "Nudi Akshara", "BRH Kannada", "AkrutiKndPadma",
  ];
  for (const name of names) {
    assert.ok(fontLayout(name), name);
    assert.equal(legacyLayout(name), fontLayout(name), name);
  }
  for (const name of ["Shree-Kan-0851", "Shree-Kan-08501", "SHREE-KAN7-0851", "SHREE-KAN7-08501", "SHREE-KAN7-Shreenidhi-08501", "SHREE-DEV7-0850", "Kannada MN", "NudiUni01e", "Shree-Kan-0850 Unicode", "Kan-Eng Unicode"]) {
    assert.equal(legacyLayout(name), fontLayout(name), name);
  }
  assert.equal(legacyLayout("Arial, 'SHREE-KAN7-0850', serif"), "shree-lipi-7");
});

test("a Word file in each legacy font layout opens converted, whether a run or a style names the font", async () => {
  const w = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"';
  const fonts = (font: string) => `<w:rPr><w:rFonts w:ascii="${font}" w:hAnsi="${font}"/></w:rPr>`;
  for (const { font, layout, typed, kannada } of FONT_LINES) {
    const text = `<w:t xml:space="preserve">${typed}</w:t>`;
    const body = `<w:p><w:r>${fonts(font)}${text}</w:r></w:p><w:p><w:pPr><w:pStyle w:val="Old"/></w:pPr><w:r>${text}</w:r></w:p><w:p><w:r>${fonts("Arial")}<w:t>Class 10</w:t></w:r></w:p>`;
    const docx = await writeZip([
      ["word/document.xml", `<w:document ${w}><w:body>${body}</w:body></w:document>`],
      ["word/styles.xml", `<w:styles ${w}><w:style w:type="paragraph" w:styleId="Old"><w:name w:val="Old"/>${fonts(font)}</w:style></w:styles>`],
    ]);
    const opened = await openFile(file(docx, "paper.docx"), io);
    assert.equal(opened.text, `${kannada}\n${kannada}\nClass 10`, font);
    assert.deepEqual([opened.layouts, opened.unknown], [[layout], []], font);
  }
});

test("a file names the fonts it could not read, and keeps their text as it was", async () => {
  const w = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"';
  const fonts = (font: string) => `<w:rPr><w:rFonts w:ascii="${font}" w:hAnsi="${font}"/></w:rPr>`;
  const run = (text: string, font = "") => `<w:r>${font && fonts(font)}<w:t xml:space="preserve">${text}</w:t></w:r>`;
  const docx = async (body: string, style = "Old") =>
    file(await writeZip([
      ["word/document.xml", `<w:document ${w}><w:body>${body}</w:body></w:document>`],
      ["word/styles.xml", `<w:styles ${w}><w:style w:type="paragraph" w:styleId="Old"><w:name w:val="Old"/>${fonts(style)}</w:style></w:styles>`],
    ]), "paper.docx");
  const codes = FONT_LINES.find((l) => l.layout === "shree-lipi-7")!.typed;
  const styled = `<w:p><w:pPr><w:pStyle w:val="Old"/></w:pPr>${run(codes)}</w:p>`;
  for (const font of ["SHREE-KAN7-0851", "AkrutiOfficeKannada"]) {
    for (const body of [`<w:p>${run(codes, font)}</w:p>`, styled]) {
      const opened = await openFile(await docx(body, font), io);
      assert.deepEqual([opened.text, opened.converted, opened.keptFonts], [codes, 0, [font]], font);
    }
    const mixed = await docx(`<w:p>${run(NUDI, "Nudi 01 e")}${run(` ${codes}`, font)}</w:p>`);
    for (const opened of [await openFile(mixed, io), await openRich(mixed, io)]) {
      assert.deepEqual([opened!.text, opened!.keptFonts], [`ಕನ್ನಡ ನಾಡು ${codes}`, [font]], font);
    }
  }
  const french = await openFile(await docx(`<w:p>${run("Où êtes-vous né ? À Orléans.", "Garamond")}${run(NUDI, "Nudi 01 e")}</w:p>`), io);
  assert.deepEqual([french.keptFonts, french.unread], [undefined, undefined]);
  const rtf = rtfFile(["Arial", "AkrutiOfficeKannada"], [[{ font: 1, text: "PÜ®Ü°vÜ ®ÜävÜá" }]]);
  const letter = await openFile(file(rtf, "letter.rtf"), io);
  assert.deepEqual([letter.keptFonts, letter.unread], [["AkrutiOfficeKannada"], undefined]);
});


/** Text typed in 3 fonts, 2 of which draw Kannada digits at the ASCII digit codes, and what each converts to. */
const DIGITS: [string, string, string][] = [
  ["Nudi 01 k", "PÀ£ÀßqÀ 2026 ", "ಕನ್ನಡ ೨೦೨೬ "],
  ["Nudi 01 e", "PÀ£ÀßqÀ 2026 ", "ಕನ್ನಡ 2026 "],
  ["Nudi B-Akshara", `${FONT_LINES.find((l) => l.layout === "nudi-b")!.typed} 15`, "ಪಕ್ಷ ಭಾ.ರಾ.ಕಾಂ ೧೫"],
];
const DIGITS_TEXT = DIGITS.map(([, , kannada]) => kannada).join("");

test("a Word file gives Kannada digits where its font draws them, as a .doc does", async () => {
  const run = (font: string, text: string, bold = "") => `<w:r><w:rPr><w:rFonts w:ascii="${font}" w:hAnsi="${font}"/>${bold}</w:rPr><w:t xml:space="preserve">${text}</w:t></w:r>`;
  const docx = (bold = "") =>
    writeZip([["word/document.xml", `<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p>${DIGITS.map(([font, typed]) => run(font, typed, bold)).join("")}</w:p></w:body></w:document>`]]);
  assert.equal((await openFile(file(await docx(), "tender.docx"), io)).text, DIGITS_TEXT);
  assert.equal((await openRich(file(await docx("<w:b/>"), "tender.docx"), io))!.text, DIGITS_TEXT, "with its bold kept");
  const doc = wordDoc({ fonts: DIGITS.map(([font]) => font), body: [DIGITS.map(([, text], font) => ({ font, text }))] });
  assert.equal((await openFile(file(doc, "tender.doc"), io)).text, DIGITS_TEXT);
});

test("a word split between 2 fonts or by a bold run converts whole, and dates keep their digits", async () => {
  const cases: [string, [string, string][]][] = [
    ["ಕರ್ನಾಟಕ", [["Nudi 01 k", "PÀ£Á"], ["Nudi 01 e", "ðlPÀ"]]],
    ["ಕರ್ನಾಟಕ ರಾಜ್ಯ ೧೨", [["Nudi 01 e", "PÀ£ÁðlP"], ["Nudi 01 k", "À gÁdå 12"]]],
    ["ಬೆಂಗ", [["Nudi 01 e", "¨É"], ["Nudi 01 k", "0UÀ"]]],
    ["ಬೆಂಗ", [["Nudi 01 k", "¨É0"], ["Nudi 01 e", "UÀ"]]],
    ["ಕ ೧೦ಕ", [["Nudi 01 k", "PÀ 10"], ["Nudi 01 e", "PÀ"]]],
    ["ಕ೦.೫ ಕ", [["Nudi 01 e", "PÀ"], ["Nudi 01 k", "0.5 PÀ"]]],
    ["ಕ (೦) ಕ", [["Nudi 01 e", "PÀ ("], ["Nudi 01 k", "0) PÀ"]]],
    ["ಕ:೦೫-೦೩-2026", [["Nudi 01 e", "PÀ:"], ["Nudi 01 k", "05-03-"], ["Nudi 01 e", "2026"]]],
    ["ಕರ್ನಾಟಕ", [["Nudi 01 e", "PÀ£"], ["Nudi 01 k", "Á"], ["Nudi 01 e", "ðlPÀ"]]],
  ];
  const docx = (runs: [string, string][], bold = false) =>
    writeZip([
      ["word/document.xml", `<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p>${runs.map(([font, text], i) => `<w:r><w:rPr><w:rFonts w:ascii="${font}"/>${bold && i % 2 ? "<w:b/>" : ""}</w:rPr><w:t xml:space="preserve">${text}</w:t></w:r>`).join("")}</w:p></w:body></w:document>`],
    ]);
  for (const [kannada, runs] of cases) {
    const what = JSON.stringify(runs);
    const plain = await openFile(file(await docx(runs), "a.docx"), io);
    assert.deepEqual([plain.text, plain.unknown], [kannada, []], what);
    assert.equal((await openRich(file(await docx(runs), "a.docx"), io))!.text, kannada, what);
  }
  const bold = (await openRich(file(await docx([["Nudi 01 e", "PÀ£Á"], ["Nudi 01 e", "ðlPÀ"]], true), "a.docx"), io))!;
  assert.deepEqual([bold.text, bold.spans], ["ಕರ್ನಾಟಕ", [{ start: 5, end: 7, format: { bold: true } }]]);
});

test("a plain .doc renamed .docx opens as a .doc", async () => {
  const doc = wordDoc({ fonts: FONTS, body: [[{ font: 1, text: NUDI }]] });
  assert.equal((await openFile(file(doc, "old.docx"), io)).text, "ಕನ್ನಡ ನಾಡು");
});

test("the .doc and RTF files LibreOffice saved for kannadi's own tests open as the text they hold, with the header marked", async () => {
  // In the kannadi checkout scripts/build-wasm.sh builds from, as typing-compare.test.ts reads it.
  const fixtures = join(process.env.KANNADI_DIR ?? new URL("../.kannadi", import.meta.url).pathname, "crates/kannadi-cli/tests/fixtures");
  // Their last line is the header, which the library gives by name and the editor labels.
  const expected = readFileSync(join(fixtures, "legacy.expected.txt"), "utf8").replace(/\n+$/, "").replace(/\n\n(.*)$/, "\n\nHeader: $1");
  for (const name of ["legacy.doc", "legacy.rtf"]) {
    const opened = await openFile(file(readFileSync(join(fixtures, name)), name), io);
    assert.equal(opened.text, expected, name);
    assert.deepEqual(opened.unknown, [], name);
    assert.deepEqual(new Set(opened.layouts), new Set(["nudi", "akruti"]), name);
  }
});

test("the PDF LibreOffice exported for kannadi's own tests opens converted, with paragraphs apart", async () => {
  const fixtures = join(process.env.KANNADI_DIR ?? new URL("../.kannadi", import.meta.url).pathname, "crates/kannadi-cli/tests/fixtures");
  const opened = await openFile(file(readFileSync(join(fixtures, "legacy.pdf")), "legacy.pdf"), io);
  const lines = opened.text.split("\n");
  assert.equal(lines[0], "ಕಾಮಗಾರಿ ಕೈಗೊಳ್ಳವುದು. ಸರ್ಕಾರಿ ಪ್ರೌಢಶಾಲಾ ಕಟ್ಟಡಗಳಿಗೆ ಅಗತ್ಯವಿರುವ");
  assert.equal(lines[1], "", "an empty line where the next paragraph starts");
  assert.ok(lines.includes("Rural Development Department, 2002: ಸುಧಾರಣೆಯನ್ನು ಅವಲಂಬಿಸಿದ್ದು, ಮಾನವ"), opened.text);
  assert.ok(lines.includes("ಶಿಕ್ಷಣ, ಆರೋಗ್ಯ, ವೈದ್ಯಕೀಯ ಶಿಕ್ಷಣ, ನೀರು ಸರಬರಾಜು, ಮತ್ತು"), opened.text);
  assert.ok(opened.text.endsWith("\n\nTotal\n\nEnd"), opened.text);
  assert.deepEqual(opened.unknown, []);
  assert.deepEqual(new Set(opened.layouts), new Set(["nudi", "akruti"]));
  assert.equal(opened.unread, undefined);
});

test("PDFs that cannot open say why: password, no text, no Kannada, or damaged", async () => {
  assert.equal((await openFile(file(textPdf("P\xC0\xA3\xC0\xDFq\xC0"), "nudi.pdf"), io)).text, "ಕನ್ನಡ");
  await assert.rejects(openFile(file(lockedPdf(), "locked.pdf"), io), refused("pdfLocked"));
  await assert.rejects(openFile(file(noTextPdf(), "scan.pdf"), io), refused("pdfScanned"));
  await assert.rejects(openFile(file(textPdf("Annual report", "Arial"), "report.pdf"), io), refused("pdfNoKannada"));
  const shree = pdfFile(pageObjects("BT /F2 12 Tf 72 700 Td (\xC0\xA3\xC0\xDF\xC0 \xC0\xA3\xC0\xDF\xC0) Tj ET"));
  await assert.rejects(openFile(file(shree, "shree.pdf"), io), refused("pdfFonts"));
  await assert.rejects(openFile(file("%PDF-1.4\ngarbage", "cut.pdf"), io), /damaged or incomplete/);
  const unreadPage = pdfFile(pageObjects("BT /F3 12 Tf 72 700 Td (P\xC0) Tj ET"));
  await assert.rejects(openFile(file(unreadPage, "lost.pdf"), io), /damaged or incomplete/, "a page whose only text is in a font it does not define");
});

test("a PDF with text in a font that cannot be read opens the rest and says some was left out", async () => {
  const both = pdfFile(pageObjects("BT /F1 12 Tf 72 700 Td (P\xC0\xA3\xC0\xDFq\xC0) Tj /F2 12 Tf 0 -14 Td (\xC0\xA3\xC0\xDF\xC0 \xC0\xA3\xC0\xDF\xC0) Tj ET"));
  const opened = await openFile(file(both, "mixed.pdf"), io);
  assert.equal(opened.text, "ಕನ್ನಡ");
  assert.deepEqual([opened.skippedFonts, opened.unread], [["Shree-Kan-0851"], undefined]);
  const codes = "ÀÁÂÃ ÄÅÆÇ ÈÉÊË ÌÍÎÏ";
  const other = pdfFile(pageObjects(`BT /F1 12 Tf 72 700 Td (P\xC0\xA3\xC0\xDFq\xC0) Tj /F2 12 Tf 0 -14 Td (${codes}) Tj ET`).map((o) => o.replace("Shree-Kan-0851", "OldKannada")));
  const kept = await openFile(file(other, "other.pdf"), io);
  assert.deepEqual([kept.text, kept.unread], [`ಕನ್ನಡ\n${codes}`, true], "codes that fit no layout, in a font the converter does not know");
  const renumbered = pageObjects("BT /F1 12 Tf 72 700 Td (P\xC0\xA3\xC0\xDFq\xC0) Tj /F2 12 Tf 0 -14 Td (#$%&#$%&abcdefghijkl) Tj ET");
  renumbered[5] = "<< /Type /Font /Subtype /TrueType /BaseFont /ABCDEF+Garamond /Encoding << /Differences [35 /g1 /g2 /g3 /g4] >> >>";
  const skipped = await openFile(file(pdfFile(renumbered), "subset.pdf"), io);
  assert.deepEqual([skipped.text, skipped.skippedFonts, skipped.unread], ["ಕನ್ನಡ", undefined, true], "a font of any script is not named as an old one");
  const lost = pdfFile(pageObjects("BT /F1 12 Tf 72 700 Td (P\xC0\xA3\xC0\xDFq\xC0) Tj /F3 12 Tf 0 -14 Td (abc) Tj ET"));
  assert.equal((await openFile(file(lost, "lost.pdf"), io)).unread, true, "strings in a font the page does not define");
});

test("a PDF reader that cannot load says so, and is not taken for a damaged file", async () => {
  const offline = { ...io, readPdf: () => Promise.reject(Object.assign(new Error("Failed to fetch dynamically imported module"), { name: PDF_READER_LOAD })) };
  await assert.rejects(openFile(file(textPdf("P\xC0"), "nudi.pdf"), offline), /The PDF reader could not load/);
});

test(".doc files that cannot be read say why: password, Word 95, not Word at all, or damaged", async () => {
  const body = [[{ font: 1, text: NUDI }]];
  const locked = new Uint8Array([...OLE, ...new Array(504).fill(0), ...[..."EncryptedPackage"].flatMap((c) => [c.charCodeAt(0), 0]), 0, 0]);
  await assert.rejects(openFile(file(locked, "letter.docx"), io), refused("locked"));
  await assert.rejects(openFile(file(wordDoc({ fonts: FONTS, body, encrypted: true }), "secret.doc"), io), refused("locked"));
  await assert.rejects(openFile(file(wordDoc({ fonts: FONTS, body, nFib: 0x0065 }), "word6.doc"), io), refused("oldWord"));
  const sheet = compound([["Workbook", new Uint8Array(100)], ["1Table", new Uint8Array(100)]]);
  await assert.rejects(openFile(file(sheet, "budget.xls"), io), refused("other"));
  const doc = wordDoc({ fonts: FONTS, body });
  for (const [name, bytes] of [
    ["header.doc", new Uint8Array([...OLE, ...new Array(600).fill(0)])],
    ["half.doc", doc.subarray(0, 1536)],
  ] as const) {
    await assert.rejects(openFile(file(bytes, name), io), /^Error: The file is damaged or incomplete\.$/, name);
  }
});

test("a Word file cut short or garbled says it is damaged, never a browser's own error", async () => {
  const docx = await writeDocx("ಕನ್ನಡ ".repeat(2000));
  const garbled = docx.slice();
  // The deflated document part, from just after the name in its local header.
  const part = Buffer.from(garbled).indexOf("word/document.xml") + "word/document.xml".length;
  garbled.fill(0x41, part, part + 200);
  const moved = docx.slice();
  // The end record's offset of the directory, pointed past the end of the file.
  new DataView(moved.buffer).setUint32(moved.length - 6, moved.length + 1000, true);
  for (const [name, bytes] of [
    ["head.docx", docx.subarray(0, Math.floor(docx.length / 2))],
    ["tail.docx", docx.subarray(0, docx.length - 10)],
    ["garbled.docx", garbled],
    ["moved.docx", moved],
  ] as const) {
    await assert.rejects(openFile(file(bytes, name), io), /^Error: The file is damaged or incomplete\.$/, name);
  }
});

test("a part that inflates past the limit is refused, whatever size its header claims", async () => {
  const bomb = await writeZip([["word/document.xml", new Uint8Array(65 * 1024 * 1024)]]);
  // The directory entry's unpacked size, which the reader checks first, made small.
  const directory = bomb.length - 22 - 46 - "word/document.xml".length;
  new DataView(bomb.buffer).setUint32(directory + 24, 1000, true);
  await assert.rejects(readZip(bomb), /word\/document\.xml is too large to read/);
});

test("an entry that runs past the end of the file is damaged, not read short", async () => {
  const zip = await writeZip([["a.txt", "hello"]]);
  const view = new DataView(zip.buffer);
  const central = zip.length - 22 - 46 - "a.txt".length;
  // Stored, not deflated, in both headers, so nothing but the size check stops a short read.
  view.setUint16(8, 0, true);
  view.setUint16(central + 10, 0, true);
  view.setUint32(central + 20, zip.length + 100, true);
  await assert.rejects(readZip(zip), /^Error: The file is damaged or incomplete\.$/);
});

const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"';
const run = (font: string, content: string) => `<w:r><w:rPr><w:rFonts w:ascii="${font}" w:hAnsi="${font}"/></w:rPr>${content}</w:r>`;
const typed = (font: string, text: string) => run(font, `<w:t xml:space="preserve">${text}</w:t>`);
const docx = async (body: string) => file(await writeZip([["word/document.xml", `<w:document ${W}><w:body><w:p>${body}</w:p></w:body></w:document>`]]), "letter.docx");

/** Runs `body` with the page's HTML parser, which Node has none of. */
async function withDom(body: () => Promise<void>): Promise<void> {
  const { DOMParser } = await import("linkedom");
  const saved = { DOMParser: globalThis.DOMParser, Node: globalThis.Node };
  Object.assign(globalThis, { DOMParser, Node: { TEXT_NODE: 3, ELEMENT_NODE: 1 } });
  try {
    await body();
  } finally {
    Object.assign(globalThis, saved);
  }
}

test("a .docx and a web page read the fonts a .doc does, and leave other scripts and Unicode fonts alone", () =>
  withDom(async () => {
    for (const font of ["BRHKannada", "BRHVijay", "Akruti-Knd-Padma", "K-vanjre-10", "Nudi 01 e", "Shree-Kan-0850", "Nudi", "Nudi Parijatha", "BRH Devanagari", "Baraha Unicode", "NudiUni01e", "Tunga"]) {
      const layout = fontLayout(font);
      const word = await openRich(await docx(typed(font, "PÀ£ÀßqÀ")), io);
      const page = await openFile(file(`<html><body><p><font face="${font}">PÀ£ÀßqÀ</font></p></body></html>`, "page.html"), io);
      const expected = layout ? convertLegacy("PÀ£ÀßqÀ", { layout }).text : "PÀ£ÀßqÀ";
      assert.deepEqual([word?.text, page.text], [expected, expected], font);
    }
    for (const font of ["BRHVijay", "K-vanjre-10", "Nudi"]) assert.ok(fontLayout(font), font);
    const program = rtfFile(["Arial", "Nudi"], [[{ font: 1, text: "PÀ£ÀßqÀ" }]]);
    assert.equal((await openFile(file(program, "program.rtf"), io)).text, "ಕನ್ನಡ", "a .doc or RTF file takes the program's name too");
    for (const font of ["Baraha Kan", "Baraha Kan New", "BarahaKanVedic", "Baraha Vijay", "Kai Baraha"]) {
      const word = await openFile(await docx(typed(font, "PÜ")), io);
      const page = await openFile(file(`<html><body><p><font face="${font}">PÜ</font></p></body></html>`, "page.html"), io);
      const line = [[{ font: 1, text: "PÜ" }]];
      const doc = await openFile(file(wordDoc({ fonts: ["Arial", font], body: line }), "old.doc"), io);
      const rtf = await openFile(file(rtfFile(["Arial", font], line), "old.rtf"), io);
      for (const opened of [word, page, doc, rtf]) assert.deepEqual([opened.text, opened.keptFonts], ["PÜ", [font]], font);
    }
    for (const font of ["Nudi Parijatha", "BRH Devanagari", "Baraha Unicode", "Baraha Kan Unicode", "BRH Latin", "BRH Kalidasa", "BRH Braille", "BRH Gurumukhi", "Baraha Tamil"]) {
      const opened = await openFile(await docx(typed(font, "café on 12 March")), io);
      assert.deepEqual([opened.text, opened.keptFonts], ["café on 12 March", undefined], font);
    }
  }));

test("a symbol inserted in a Word file converts in a legacy font, and is marked in a font of pictures", async () => {
  const sym = (font: string, char: string) => `<w:sym w:font="${font}" w:char="${char}"/>`;
  const inserted = await docx(typed("Nudi 01 e", "PÀ£ÀßqÀ ") + run("Arial", sym("Nudi 01 e", "F050") + sym("Nudi 01 e", "00C0")) + typed("Arial", " \uF0FC ok") + run("Arial", sym("Wingdings", "F0FC") + sym("Arial", "2022")));
  for (const opened of [await openFile(inserted, io), await openRich(inserted, io)]) {
    assert.equal(opened?.text, "ಕನ್ನಡ ಕ \uFFFD ok\uFFFD\u2022");
    assert.deepEqual(opened?.unknown, [8, 12]);
  }
  const byte = async (char: string) => (await openFile(await docx(run("Arial", sym("Nudi 01 e", "F0C1") + sym("Nudi 01 e", char))), io)).text;
  assert.equal(await byte("0092"), await byte("F092"), "a code with or without F000 added is the font's byte");
});

test("a Word file's hyphens that keep a line together stay, and its notes come after a blank line", async () => {
  const note = (kind: string, attrs: string, text: string) => `<w:${kind} ${attrs}><w:p>${text}</w:p></w:${kind}>`;
  const notes = (kind: string, own: string) =>
    `<w:${kind}s ${W}>${note(kind, 'w:type="separator" w:id="-1"', "<w:r><w:separator/></w:r>")}${note(kind, 'w:type="continuationSeparator" w:id="0"', "<w:r><w:continuationSeparator/></w:r>")}${note(kind, 'w:type="continuationNotice" w:id="1"', "")}${own}</w:${kind}s>`;
  const body = `<w:p>${typed("Arial", "2010")}${run("Arial", "<w:noBreakHyphen/>")}${typed("Arial", "15 ")}${typed("Nudi 01 e", "PÀ")}${run("Nudi 01 e", "<w:noBreakHyphen/>")}${typed("Nudi 01 e", "PÀ")}</w:p>`;
  const parts = (own: string): [string, string][] => [["word/document.xml", `<w:document ${W}><w:body>${body}</w:body></w:document>`], ["word/footnotes.xml", notes("footnote", own)], ["word/endnotes.xml", notes("endnote", "")]];
  const text = "2010\u201115 ಕ\u2011ಕ";
  const noted = file(await writeZip(parts(note("footnote", 'w:id="1"', typed("Nudi 01 e", "£ÁqÀÄ")))), "noted.docx");
  assert.equal((await openFile(noted, io)).text, `${text}\n\nನಾಡು`);
  assert.equal((await openRich(noted, io))?.lines.length, 3, "a block for each line");
  const ended = parts(note("footnote", 'w:id="1"', typed("Arial", "Foot"))).map(([name, xml]): [string, string] => [name, name.includes("endnotes") ? notes("endnote", note("endnote", 'w:id="1"', typed("Nudi 01 e", "£ÁqÀÄ"))) : xml]);
  assert.equal((await openFile(file(await writeZip(ended), "ended.docx"), io)).text, `${text}\n\nFoot\nನಾಡು`, "endnotes come after footnotes");
  const link = `<w:hyperlink r:id="rId1">${typed("Arial", "Link")}</w:hyperlink>`;
  const rels = '<Relationships><Relationship Id="rId1" Target="https://example.org/"/></Relationships>';
  const linked = await writeZip([...parts(note("footnote", 'w:id="1"', typed("Arial", "One")) + note("footnote", 'w:id="2"', link)), ["word/_rels/document.xml.rels", rels]]);
  const rich = (await openRich(file(linked, "linked.docx"), io))!;
  assert.equal(rich.text, `${text}\n\nOne\nLink`);
  assert.deepEqual(rich.spans, [], "a note's links are numbered apart from the document's");
  assert.equal((await openFile(file(await writeZip(parts("")), "plain.docx"), io)).text, text);
});

test("a Word file's headers and footers come after its text, marked, and once each", async () => {
  const part = (tag: string, own: string) => `<w:${tag} ${W}>${own}</w:${tag}>`;
  const p = (text: string) => `<w:p>${text}</w:p>`;
  const refs = (...ids: string[]) => `<w:sectPr>${ids.map((id) => `<w:${id[0] === "h" ? "header" : "footer"}Reference w:type="default" r:id="${id}"/>`).join("")}</w:sectPr>`;
  const link = `<w:hyperlink r:id="h1">${typed("Arial", "Office")}</w:hyperlink>`;
  const targets = { f1: "/word/footer1.xml", h1: "header1.xml", h2: "header2.xml", h3: "header3.xml", f2: "footer2.xml", f3: "footer3.xml" };
  const parts = (body: string): [string, string][] => [
    ["word/document.xml", `<w:document ${W}><w:body>${body}</w:body></w:document>`],
    ["word/_rels/document.xml.rels", `<Relationships>${Object.entries(targets).map(([id, target]) => `<Relationship Id="${id}" Target="${target}"/>`).join("")}</Relationships>`],
    ["word/header1.xml", part("hdr", p(run("Arial", "<w:tab/>") + typed("Nudi 01 e", "PÀ£ÀßqÀ")) + p(typed("Arial", "Line 2")) + p(""))],
    ["word/header2.xml", part("hdr", p(typed("Nudi 01 e", "PÀ£ÀßqÀ")) + p(typed("Arial", "Line 2")))],
    ["word/header3.xml", part("hdr", p(""))],
    ["word/footer1.xml", part("ftr", p(link + typed("Shree-Kan-0851", " PÜ")))],
    ["word/footer2.xml", part("ftr", p(typed("Arial", "Page 1 of 3")))],
    ["word/footer3.xml", part("ftr", p(typed("Arial", "Unused")))],
  ];
  const heading = '<w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:t>Title</w:t></w:r></w:p>';
  const letter = file(await writeZip(parts(p(refs("f1", "h1") + typed("Arial", "One")) + heading + refs("h2", "h3", "f2"))), "letter.docx");
  const text = "One\nTitle\n\nHeader: ಕನ್ನಡ\nLine 2\nFooter: Office PÜ";
  const opened = await openFile(letter, io);
  assert.deepEqual([opened.text, opened.keptFonts], [text, ["Shree-Kan-0851"]]);
  const rich = (await openRich(letter, io))!;
  assert.deepEqual([rich.text, rich.lines.length, rich.spans], [text, 6, []]);
  assert.equal((await openFile(file(await writeZip(parts(p(typed("Arial", "One")) + refs("h3", "f2"))), "plain.docx"), io)).text, "One");
});

/** A Word file with a line of text and these parts, each [its kind and target, its paragraphs]. */
const withHeaders = async (parts: ["header" | "footer", string, string][], styles = "") => {
  const idOf = (target: string) => `r${parts.findIndex(([, t]) => t === target)}`;
  const refs = parts.map(([kind, target]) => `<w:${kind}Reference w:type="default" r:id="${idOf(target)}"/>`).join("");
  const rels = [...new Set(parts.map(([, target]) => target))].map((target) => `<Relationship Id="${idOf(target)}" Target="${target}"/>`).join("");
  const files = new Map(parts.map(([kind, target, own]) => [target.replace(/^(\.\.\/|\.?\/)?(word\/)?/, "word/"), `<w:${kind} ${W}>${own}</w:${kind}>`]));
  return file(await writeZip([
    ["word/document.xml", `<w:document ${W}><w:body><w:p>${typed("Arial", "One")}<w:sectPr>${refs}</w:sectPr></w:p></w:body></w:document>`],
    ["word/_rels/document.xml.rels", `<Relationships>${rels}</Relationships>`],
    ["word/styles.xml", `<w:styles ${W}>${styles}</w:styles>`],
    ...files,
  ]), "letter.docx");
};
const footer = async (own: string) => (await openFile(await withHeaders([["footer", "footer1.xml", `<w:p>${own}</w:p>`]]), io)).text;

test("a footer with only a page number is left out, whatever font or words label it", async () => {
  for (const label of ["3", "Page 1 of 3", "P a g e | 1", "Pg. 3", "Page No. 3", "3 of 10", "iv", "Page XII", "xlix", "- ix -", "ಪುಟ 1", "ಪುಟ ಸಂಖ್ಯೆ 3", "ಪುಟ ೧"]) {
    assert.equal(await footer(typed("Arial", label)), "One", label);
  }
  assert.equal(await footer(typed("Nudi 01 e", "¥ÀÄl 1")), "One", "typed in Nudi");
  assert.equal(await footer(typed("Nudi 01 e", "¥ÀÄ") + typed("Nudi 01 e", "l") + typed("Arial", " 1")), "One", "split into runs");
  for (const kept of ["No. 12/2002", "Homepage", "Lili", "civil", "Office of the DC", "ಸಂಪುಟ 3", "ಪುಟಿ", "ಸಂಖ್ಯೆ 12"]) {
    assert.equal(await footer(typed("Arial", kept)), `One\n\nFooter: ${kept}`, kept);
  }
});

test("a header takes the font of its style, and shows again as a footer with the same text", async () => {
  const styles = `<w:style w:type="paragraph" w:styleId="Header"><w:name w:val="header"/><w:rPr><w:rFonts w:ascii="Nudi 01 e" w:hAnsi="Nudi 01 e"/></w:rPr></w:style>`;
  const styled = '<w:p><w:pPr><w:pStyle w:val="Header"/></w:pPr><w:r><w:t>PÀ£ÀßqÀ</w:t></w:r></w:p>';
  const both = "One\n\nHeader: ಕನ್ನಡ\nFooter: ಕನ್ನಡ";
  assert.equal((await openFile(await withHeaders([["header", "header1.xml", styled], ["footer", "footer1.xml", styled]], styles), io)).text, both);
  assert.equal((await openFile(await withHeaders([["header", "part.xml", styled], ["footer", "part.xml", styled]], styles), io)).text, both, "1 part named as both");
  for (const target of ["../word/header1.xml", "./header1.xml", "/word/header1.xml"]) {
    assert.equal((await openFile(await withHeaders([["header", target, styled]], styles), io)).text, "One\n\nHeader: ಕನ್ನಡ", target);
  }
});

const arial = (text: string) => [{ font: 0, text }];
const nudi = (text: string) => [{ font: 1, text }];

test("a .doc's headers and footers come after its text and notes, marked as in a .docx, with bare page numbers left out", async () => {
  const none: ReturnType<typeof arial>[] = [];
  const doc = (separator = none) =>
    wordDoc({
      fonts: ["Arial", "Nudi 01 e"],
      body: [nudi("PÀ£ÀßqÀ")],
      footnotes: [arial("Note")],
      headerParts: [
        separator, none, none, none, none, none,
        [arial("Page 2")], [arial("Office"), arial("Ward 12")], [nudi("¥ÀÄl 1")], [arial("Page 1 of 3")], none, [nudi("£ÁqÀÄ")],
        none, [arial("Office"), arial("Ward 12")], none, [arial("Office")], none, none,
      ],
    });
  const after = "\n\nHeader: Office\nWard 12\nFooter: ನಾಡು\nFooter: Office";
  assert.equal((await openFile(file(doc(), "letter.doc"), io)).text, `ಕನ್ನಡ\n\nNote${after}`);
  const typedOver = await openFile(file(doc([arial("Notes go on")]), "letter.doc"), io);
  assert.equal(typedOver.text, `ಕನ್ನಡ\n\nNote\n\nNotes go on${after}`, "text typed over a note separator goes with the notes");
});

test("an .rtf's headers and footers come after its text and comments, marked as in a .docx, with bare page numbers left out", async () => {
  const rtf = rtfFile(["Arial", "Nudi 01 e"], [arial("One")], [
    ["\\header", [arial(""), arial("Office")]],
    ["\\headerf", [nudi("PÀ£ÀßqÀ")]],
    ["\\headerl", [arial("ಕನ್ನಡ")]],
    ["\\footer", [arial("Page 1")]],
    ["\\footerl", [nudi("¥ÀÄl 1")]],
    ["\\footerf", [nudi("£ÁqÀÄ")]],
    ["\\*\\annotation", [arial("Remark")]],
  ]);
  const opened = await openFile(file(rtf, "letter.rtf"), io);
  assert.equal(opened.text, "One\n\nRemark\n\nHeader: Office\nHeader: ಕನ್ನಡ\nFooter: ನಾಡು");
  assert.deepEqual(opened.layouts, ["nudi"]);
  const unnamed = "{\\rtf1 One{\\header\\par Office\\par}{\\footer\\par 1\\par}}";
  assert.equal((await openFile(file(unnamed, "letter.rtf"), io)).text, "One\n\nHeader: Office", "text in no font, after an empty line");
  const noBody = "{\\rtf1{\\header Office}{\\*\\annotation Remark}}";
  assert.equal((await openFile(file(noBody, "letter.rtf"), io)).text, "Remark\n\nHeader: Office", "no empty line first");
});

test("an .rtf whose headers hold more text than the editor does is refused before they are converted", async () => {
  const long = `{\\rtf1 One{\\header ${"1".repeat(MAX_TEXT)}}}`;
  const never = { ...io, convert: () => assert.fail("converted") };
  await assert.rejects(openFile(file(long, "long.rtf"), never), refused("large"));
});

test("headers and footers that unpack to too much together are refused", async () => {
  const own = `<w:p>${typed("Arial", "Office")}</w:p>${" ".repeat(6 * 1024 * 1024)}`;
  const heads = (n: number) => withHeaders(Array.from({ length: n }, (_, i) => ["header", `header${i}.xml`, own]));
  assert.equal((await openFile(await heads(2), io)).text, "One\n\nHeader: Office");
  await assert.rejects(openFile(await heads(3), io), /word\/header2\.xml is too large to read/);
});

test("a run whose fonts have no name takes its style's font, and a symbol with none takes its run's", async () => {
  const bare = (own: string) => `<w:r><w:rPr><w:rFonts ${own}</w:rPr><w:t>PÀ</w:t></w:r>`;
  const styles = `<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:rPr><w:rFonts w:ascii="Nudi 01 e" w:hAnsi="Nudi 01 e"/></w:rPr></w:style>`;
  const open = async (body: string) =>
    (await openFile(file(await writeZip([["word/document.xml", `<w:document ${W}><w:body><w:p>${body}</w:p></w:body></w:document>`], ["word/styles.xml", `<w:styles ${W}>${styles}</w:styles>`]]), "a.docx"), io)).text;
  assert.equal(await open(bare('w:hint="cs"/>')), "ಕ");
  assert.equal(await open(bare('w:ascii="Arial" w:hAnsi="Arial"></w:rFonts>')), "PÀ", "fonts closed by a tag of their own");
  assert.equal(await open(run("Nudi 01 e", '<w:t>P</w:t><w:sym w:char="F0C0"/>')), "ಕ");
});

test("a paragraph that names no style has the font of the Normal style", async () => {
  const fonts = (font: string) => `<w:rPr><w:rFonts w:ascii="${font}" w:hAnsi="${font}"/></w:rPr>`;
  const styles = `<w:styles ${W}><w:docDefaults><w:rPrDefault>${fonts("Calibri")}</w:rPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal">${fonts("Nudi 01 e")}</w:style><w:style w:type="paragraph" w:styleId="Plain">${fonts("Arial")}</w:style></w:styles>`;
  const text = `<w:r><w:t>${NUDI}</w:t></w:r>`;
  const body = `<w:p>${text}</w:p><w:p><w:pPr><w:pStyle w:val="Plain"/></w:pPr>${text}</w:p>`;
  const docx = await writeZip([["word/document.xml", `<w:document ${W}><w:body>${body}</w:body></w:document>`], ["word/styles.xml", styles]]);
  assert.equal((await openFile(file(docx, "letter.docx"), io)).text, `ಕನ್ನಡ ನಾಡು\n${NUDI}`);
});

test("broken XML in a Word file opens at once", async () => {
  const started = performance.now();
  const xml = `<w:document ${W}><w:body><w:p>${typed("Arial", "text")}</w:p>${"<!".repeat(50_000)}`;
  assert.equal((await openFile(file(await writeZip([["word/document.xml", xml]]), "broken.docx"), io)).text, "text");
  assert.ok(performance.now() - started < 1_000, `${Math.round(performance.now() - started)} ms`);
});

test("a file names the fonts it could not read, and says their text was left as it was", async () => {
  const body = typed("Nudi 01 e", "PÀ£ÀßqÀ") + typed("Shree-Kan-0851", " PÜ®Ü°vÜ") + typed("BAkshara1", LINE) + typed("Arial", " café");
  for (const opened of [await openFile(await docx(body), io), await openRich(await docx(body), io)]) {
    assert.deepEqual(opened?.keptFonts, ["BAkshara1", "Shree-Kan-0851"]);
    assert.ok(opened?.text.startsWith("ಕನ್ನಡ PÜ®Ü°vÜ¸ÀPÁðj"), opened?.text);
  }
  const read = await openFile(await docx(typed("Nudi 01 e", "PÀ£ÀßqÀ") + typed("Arial", " café")), io);
  assert.deepEqual([read.keptFonts, read.unread], [undefined, undefined]);
  const doc = wordDoc({ fonts: ["Times New Roman", "BAkshara1"], body: [[{ font: 0, text: "Ward 12, Bengaluru: a long line of English." }, { font: 1, text: LINE.trim() }]] });
  const ward = await openFile(file(doc, "ward.doc"), io);
  assert.deepEqual([ward.keptFonts, ward.unread], [["BAkshara1"], undefined]);
});

test("a font Word names for another script does not take the text from its own font", () =>
  withDom(async () => {
    const page = `<html><body><p style='font-family:"Nudi 01 e"'><span style='mso-bidi-font-family:Tunga'>PÀ£ÀßqÀ</span></p></body></html>`;
    assert.equal((await openFile(file(page, "page.html"), io)).text, "ಕನ್ನಡ");
  }));

test("a web page set in a font with no table is kept and named, and not read in another layout", () =>
  withDom(async () => {
    const page = `<html><head><style>body{font-family:"Shree-Kan-0851"}</style></head><body><p>${LINE}</p></body></html>`;
    const opened = await openFile(file(page, "page.html"), io);
    assert.deepEqual([opened.text, opened.keptFonts], [LINE.trim(), ["Shree-Kan-0851"]]);
  }));

const quoted = (html: string) => html.replace(/[=\x80-\xff]/g, (c) => `=${c.charCodeAt(0).toString(16).toUpperCase()}`);
const mht = (part: string, type = 'multipart/related;\r\n\tboundary="----=_Next.01"') =>
  `From: "Saved by Windows Internet Explorer 8"\r\nMIME-Version: 1.0\r\nContent-Type: ${type}\r\n\r\nThis is a multi-part message.\r\n\r\n------=_Next.01\r\n${part}\r\n------=_Next.01\r\nContent-Type: image/gif\r\nContent-Transfer-Encoding: base64\r\n\r\nR0lGODlh\r\n------=_Next.01--\r\n`;

test("a web archive opens as its page, however the page is encoded, and is refused when it has none", () =>
  withDom(async () => {
    const html = `<html><body><p><font face="Nudi 01 e">PÀ£ÀßqÀ</font> on 12 March</p></body></html>`;
    const soft = quoted(html).replace("on 12", "on =\r\n12");
    const latin1 = (text: string) => Uint8Array.from(text, (c) => c.charCodeAt(0));
    const parts = {
      quoted: `Content-Type: text/html;\r\n\tcharset="windows-1252"\r\nContent-Transfer-Encoding: quoted-printable\r\n\r\n${soft}`,
      base64: `Content-Type: text/html\r\nContent-Transfer-Encoding: base64\r\n\r\n${Buffer.from(html, "utf8").toString("base64").replace(/.{76}/g, "$&\r\n")}`,
      plain: `Content-Type: text/html\r\nContent-Transfer-Encoding: 8bit\r\n\r\n<!-- saved from url=(0014)about:internet -->${html}`,
    };
    for (const [name, part] of Object.entries(parts)) {
      for (const as of ["page.mht", "page.txt"]) assert.equal((await openFile(file(latin1(mht(part)), as), io)).text, "ಕನ್ನಡ on 12 March", `${name} ${as}`);
    }
    const utf8 = `Content-Type: text/html; charset=utf-8\r\nContent-Transfer-Encoding: 8bit\r\n\r\n<html><body><p>ಕನ್ನಡ ನಾಡು</p></body></html>`;
    assert.equal((await openFile(file(mht(utf8), "page.mht"), io)).text, "ಕನ್ನಡ ನಾಡು");
    const curly = new Uint8Array([...latin1(mht("Content-Type: text/html\r\n\r\n<html><body><p>").split("\r\n------=_Next.01\r\nContent-Type: image")[0]!), 0x93, ...latin1("A quoted line"), 0x94]);
    assert.equal((await openFile(file(curly, "page.mht"), io)).text, "“A quoted line”");
    const page = (text: string) => `Content-Type: text/html\r\n\r\n<html><body><p>${text}</p></body></html>`;
    const frames = `Content-Type: text/html\r\n\r\n<html><frameset cols="20%,80%"><frame src="a.htm"><frame src="b.htm"></frameset></html>`;
    assert.equal((await openFile(file(mht([frames, page("Menu"), page("ಕನ್ನಡ")].join("\r\n------=_Next.01\r\n")), "frames.mht"), io)).text, "Menu\nಕನ್ನಡ");
    assert.equal((await openFile(file(mht([page("Page"), page("Advert")].join("\r\n------=_Next.01\r\n")), "page.mht"), io)).text, "Page");
    await assert.rejects(openFile(file(mht(frames), "frames.mht"), io), refused("webArchive"));
    for (const quoted of ["<!-- the old <frameset> layout -->", "<script>document.write('<frameset>')</script>"]) {
      assert.equal((await openFile(file(mht([page(`Page${quoted}`), page("Advert")].join("\r\n------=_Next.01\r\n")), "page.mht"), io)).text, "Page");
    }
    const nested = `Content-Type: multipart/alternative; boundary=inner\r\n\r\n--inner\r\nContent-Type: text/plain\r\n\r\nplain\r\n--inner\r\n${parts.quoted}\r\n--inner--`;
    assert.equal((await openFile(file(latin1(mht(nested)), "page.mht"), io)).text, "ಕನ್ನಡ on 12 March");
    await assert.rejects(openFile(file(mht("Content-Type: text/css\r\n\r\np{}"), "page.mht"), io), refused("webArchive"));
    await assert.rejects(openFile(file("not an archive", "page.mhtml"), io), refused("webArchive"));
    const mixed = mht(parts.quoted, 'multipart/mixed; boundary="----=_Next.01"');
    assert.equal((await openFile(file(latin1(mixed), "page.mht"), io)).text, "ಕನ್ನಡ on 12 March", "a mixed archive");
    assert.equal((await openFile(file(latin1(`X-Note: ${"a".repeat(5000)}\r\n${mht(parts.quoted)}`), "page.mht"), io)).text, "ಕನ್ನಡ on 12 March", "long headers");
    let deep = page("Deep");
    for (let i = 0; i < 50; i++) deep = `Content-Type: multipart/related; boundary=b${i}.\r\n\r\n--b${i}.\r\n${deep}\r\n--b${i}.--`;
    await assert.rejects(openFile(file(mht(deep), "deep.mht"), io), refused("webArchive"), "parts nested past any real archive");
    const cut = `Content-Type: text/html\r\nContent-Transfer-Encoding: base64\r\n\r\n${btoa("<html><body><p>Page</p></body></html>").replace(/=+$/, "")}`;
    for (const stray of ["A", "AA", "AAA", "AAAA"]) assert.match((await openFile(file(mht(cut + stray), "cut.mht"), io)).text, /^Page/, `base64 cut short, ${stray}`);
    const mail = "MIME-Version: 1.0\nContent-Type: text/plain\n\nA plain message.";
    assert.equal((await openFile(file(mail, "mail.txt"), io)).text, mail, "no page in it");
    const letter = "MIME-Version: 1.0 is a line of this letter.\nSecond line.";
    assert.equal((await openFile(file(letter, "letter.txt"), io)).text, letter);
    const about = "Content-Type: text/html\n\n<p>is how a page starts</p>";
    assert.equal((await openFile(file(about, "about.txt"), io)).text, about);
  }));

const ODF = 'xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0" xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0"';
const FACES = `<office:font-face-decls><style:font-face style:name="F1" svg:font-family="&apos;Nudi 01 e&apos;"/><style:font-face style:name="F2" svg:font-family="Shree-Kan-0851"/></office:font-face-decls>`;
const odtStyle = (name: string, family: string, font: string, parent = "") =>
  `<style:style style:name="${name}" style:family="${family}"${parent && ` style:parent-style-name="${parent}"`}>${font && `<style:text-properties style:font-name="${font}"/>`}</style:style>`;
const odt = (styles: string, text: string, manifest = "", pages = "") =>
  writeZip([
    ["mimetype", "application/vnd.oasis.opendocument.text"],
    ["styles.xml", `<office:document-styles ${ODF}>${FACES}<office:styles><style:default-style style:family="paragraph"><style:text-properties style:font-name="Arial"/></style:default-style>${odtStyle("Standard", "paragraph", "")}${odtStyle("Kan", "paragraph", "F1", "Standard")}</office:styles>${pages}</office:document-styles>`],
    ["content.xml", `<office:document-content ${ODF}>${FACES}<office:automatic-styles>${styles}</office:automatic-styles><office:body><office:text>${text}</office:text></office:body></office:document-content>`],
    ["META-INF/manifest.xml", `<manifest:manifest>${manifest}</manifest:manifest>`],
  ]);

test("an .odt opens converted by its fonts, which styles take from the styles they are based on", async () => {
  const styles = odtStyle("P1", "paragraph", "", "Kan") + odtStyle("T1", "text", "Arial") + odtStyle("T2", "text", "F2") + odtStyle("T3", "text", "F1");
  const text =
    `<text:tracked-changes><text:changed-region><text:deletion><text:p>gone</text:p></text:deletion></text:changed-region></text:tracked-changes>` +
    `<text:h text:style-name="P1">PÀ£ÀßqÀ<text:note><text:note-citation>1</text:note-citation><text:note-body><text:p>A note</text:p></text:note-body></text:note><text:span text:style-name="T1"> on<text:s text:c="2"/>12\n   March</text:span> £ÁqÀÄ</text:h>` +
    `<text:p text:style-name="Standard">\n  café<text:tab/><text:span text:style-name="T3">PÀ</text:span><text:line-break/>next<office:annotation><text:p>comment</text:p></office:annotation></text:p><text:p/>` +
    `<table:table><table:table-row><table:table-cell><text:p text:style-name="P1">PÀ</text:p></table:table-cell><table:table-cell><text:p text:style-name="Standard"><text:span text:style-name="T2">PÜ®Ü°vÜ</text:span></text:p></table:table-cell></table:table-row></table:table>`;
  const bytes = await odt(styles, text);
  for (const name of ["letter.odt", "letter.docx", "letter"]) {
    const opened = await openFile(file(bytes, name), io);
    assert.equal(opened.text, "ಕನ್ನಡ on  12 March ನಾಡು\ncafé\tಕ\nnext\n\nಕ\nPÜ®Ü°vÜ\n\nA note", name);
    assert.deepEqual(opened.keptFonts, ["Shree-Kan-0851"]);
    assert.equal(await openRich(file(bytes, name), io), null, "openFile reads it");
  }
  const named = '<style:style style:name="T4" style:family="text"><style:text-properties fo:font-family="Nudi 01 e"/></style:style>';
  const bold = '<style:style style:name="T5" style:family="text"><style:text-properties fo:font-weight="bold"/></style:style>';
  const read = async (own: string) => (await openFile(file(await odt(odtStyle("P1", "paragraph", "F1") + odtStyle("P1", "text", "Arial") + named + bold, own), "a.odt"), io)).text;
  assert.equal(await read('<text:p><text:span text:style-name="T4">PÀ</text:span></text:p>'), "ಕ", "a font named in the style itself");
  assert.equal(await read('<text:p text:style-name="P1">PÀ<text:span text:style-name="T5">£À</text:span></text:p>'), "ಕನ", "a span that sets no font keeps the paragraph's");
  assert.equal(await read('<text:p text:style-name="P1">PÀ</text:p>'), "ಕ", "a text style of the same name is another style");
  assert.equal(await read("<text:p>One<draw:frame><draw:text-box><text:p>Box</text:p></draw:text-box></draw:frame>Two</text:p>"), "One\nBox\nTwo", "text goes on below a frame");
  assert.equal(await read('<text:p>a<text:s text:c="99999999"/>b</text:p>'), `a${" ".repeat(1000)}b`, "spaces that would fill the memory");
  const plain = await odt('<style:default-style style:family="paragraph"><style:text-properties style:font-name="F1"/></style:default-style>', '<text:p text:style-name="Standard">PÀ</text:p>');
  assert.equal((await openFile(file(plain, "plain.odt"), io)).text, "ಕ", "a style that sets no font takes the document's default");
});

test("an .odt's headers and footers come after its text, in the fonts of their own styles", async () => {
  const page = (own: string) => `<style:master-page style:name="Standard">${own}</style:master-page>`;
  const header = '<text:p text:style-name="P1">PÀ£ÀßqÀ</text:p>';
  const own = `<office:automatic-styles>${odtStyle("P1", "paragraph", "F1")}</office:automatic-styles><office:master-styles>${page(
    `<style:header>${header}</style:header><style:header-left>${header}</style:header-left><style:footer><text:p>Office<text:note><text:note-citation>1</text:note-citation></text:note></text:p></style:footer><style:footer-first/><style:footer-left><text:p>Left</text:p></style:footer-left><style:header-first><text:p>First</text:p></style:header-first>`,
  )}${page("<style:footer><text:p>Page <text:page-number>1</text:page-number></text:p></style:footer>")}</office:master-styles>`;
  const bytes = await odt(odtStyle("P1", "paragraph", "Arial"), '<text:p text:style-name="P1">PÀ, a letter</text:p>', "", own);
  assert.equal((await openFile(file(bytes, "letter.odt"), io)).text, "PÀ, a letter\n\nHeader: ಕನ್ನಡ\nHeader: First\nFooter: Office\nFooter: Left");
});

test("an .odt with a password or with no document in it says so", async () => {
  await assert.rejects(openFile(file(await odt("", "<text:p>x</text:p>", '<manifest:encryption-data manifest:checksum=""/>'), "secret.odt"), io), refused("locked"));
  await assert.rejects(openFile(file(await writeZip([["photo.txt", "hello"]]), "photos.odt"), io), /damaged or incomplete/);
});
