// Tests for opening files with the real library: real formats, and files that are broken, empty, locked or too long: npm test
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

import { writeDocx } from "../src/editor/docx.ts";
import { MAX_TEXT, NotText, openFile, openRich, unreadNote } from "../src/editor/files.ts";
import { bestLayout, convertLegacy, decodeWindows1252, drawsKannadaDigits, readPdf, readWord, syllableStarts } from "../src/editor/kannadi.ts";
import { initSync as initPdf } from "../src/editor/pdf/kannadi_wasm.js";
import { docFont, layoutSample, notText, PDF_READER_LOAD } from "../src/editor/text.ts";
import { fontLayout, initSync } from "../src/editor/wasm/kannadi_wasm.js";
import { readZip, writeZip } from "../src/editor/zip.ts";
import { FONT_LINES } from "./font-lines.ts";
import { lockedPdf, noTextPdf, pageObjects, pdfFile, textPdf } from "./pdf-files.ts";
import { compound, rtfFile, wordDoc } from "./word-files.ts";

initSync({ module: readFileSync(new URL("../src/editor/wasm/kannadi_wasm_bg.wasm", import.meta.url)) });
// readPdf loads its own module the first time a PDF opens; set up here, it finds the module ready.
initPdf({ module: readFileSync(new URL("../src/editor/pdf/kannadi_wasm_bg.wasm", import.meta.url)) });

type Layout = Parameters<typeof convertLegacy>[1]["layout"];
const io = { convert: (text: string, layout: Layout, kannadaDigits?: boolean) => convertLegacy(text, { layout, kannadaDigits }), bestLayout, decodeWindows1252, drawsKannadaDigits, syllableStarts, readWord, readPdf };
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
  const never = { convert: () => assert.fail("not converted"), bestLayout: () => assert.fail("not judged"), decodeWindows1252, drawsKannadaDigits, syllableStarts, readWord, readPdf };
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
  const legacyLayout = (family: string) => docFont(family, drawsKannadaDigits)?.layout ?? undefined;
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
  assert.equal((await openFile(file(rtf, "letter.rtf"), io)).unread, true, "the RTF reader does not give the name");
});

test("the note names at most 3 fonts", () => {
  const words = { unread: "Some unread.", keptFonts: "Kept {fonts}." };
  assert.equal(unreadNote({}, words), "");
  assert.equal(unreadNote({ keptFonts: ["A", "B", "C"], unread: true }, words), "Kept A, B, C. Some unread.");
  assert.equal(unreadNote({ keptFonts: ["A", "B", "C", "D"] }, words), "Kept A, B, C, ....");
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

test("the .doc and RTF files LibreOffice saved for kannadi's own tests open as the text they hold", async () => {
  // In the kannadi checkout scripts/build-wasm.sh builds from, as typing-compare.test.ts reads it.
  const fixtures = join(process.env.KANNADI_DIR ?? new URL("../.kannadi", import.meta.url).pathname, "crates/kannadi-cli/tests/fixtures");
  const expected = readFileSync(join(fixtures, "legacy.expected.txt"), "utf8").replace(/\n+$/, "");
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
  assert.equal(opened.unread, true);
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
