// Opening the files people have: Word, text and web pages in Nudi, and the files that cannot open, which must say why
// and leave the document as it was.
import { readFileSync } from "node:fs";
import { writeFile } from "node:fs/promises";
import { join } from "node:path";

import { expect, type Page } from "@playwright/test";

import { writeZip } from "../src/editor/zip.ts";
import { FONT_LINES } from "../test/font-lines.ts";
import { lockedPdf, noTextPdf, pageObjects, pdfFile, textPdf } from "../test/pdf-files.ts";
import { compound, rtfFile, wordDoc } from "../test/word-files.ts";
import { docText, docx, focusDoc, isPhone, newDocument, openEditor, openFile, run, save, test } from "./editor.ts";

const NUDI = "PÀ£ÀßqÀ £ÁqÀÄ"; // ಕನ್ನಡ ನಾಡು in Nudi and Baraha (BRH) fonts.
const KANNADA = "ಕನ್ನಡ ನಾಡು";
/** A line of a 2002 RDPR page in BRH Kannada, and what it converts to. */
const LINE = "¸ÀPÁðj ¥ÁæxÀ«ÄPÀ ±Á¯ÉUÀ¼À°è ²PÀëPÀjUÉ vÀgÀ¨ÉÃw ¤ÃqÀÄªÀÅzÀÄ.";
const LINE_KANNADA = "ಸರ್ಕಾರಿ ಪ್ರಾಥಮಿಕ ಶಾಲೆಗಳಲ್ಲಿ ಶಿಕ್ಷಕರಿಗೆ ತರಬೇತಿ ನೀಡುವುದು.";
const OLE = Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]);
const cp1252 = (text: string) => Buffer.from(text, "latin1");

test.beforeEach(async ({ page }) => {
  await openEditor(page);
  await focusDoc(page);
});

test.describe("real formats", () => {
  test("a Word file in BRH Kannada with English in Arial opens converted, and saves as Word that opens the same", async ({ page }) => {
    test.skip(isPhone(page), "The same code opens and saves on phones; files.spec.ts opens Word files there.");
    const defaults = `<w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="BRH Kannada" w:hAnsi="BRH Kannada"/></w:rPr></w:rPrDefault></w:docDefaults>`;
    const body = `<w:p>${run(LINE)}</w:p><w:p>${run("Ward 12, Bengaluru: ", "Arial")}${run(NUDI)}</w:p>`;
    await openFile(page, "circular.docx", Buffer.from(await docx(body, defaults)));
    const expected = `${LINE_KANNADA}\nWard 12, Bengaluru: ${KANNADA}`;
    await expect.poll(() => docText(page)).toBe(expected);
    await expect(page.locator("#toast-text")).toContainText("circular.docx");
    const saved = await save(page, "docx");
    expect(saved.name).toBe("circular.docx");
    await newDocument(page);
    await openFile(page, saved.name, saved.body);
    await expect.poll(() => docText(page)).toBe(expected);
  });

  test("a Word file in a font that cannot be read says which, and never that nothing needed converting", async ({ page }) => {
    const codes = "ÃæçñÜÃÜá D ÊÜÐÜì";
    const note = "Some text in AkrutiOfficeKannada could not be read and was left as it was.";
    await openFile(page, "order.docx", Buffer.from(await docx(`<w:p>${run(codes, "AkrutiOfficeKannada")}</w:p>`)));
    await expect.poll(() => docText(page)).toBe(codes);
    await expect(page.locator("#toast-text")).toHaveText(`Opened order.docx. ${note}`);
    await newDocument(page);
    await openFile(page, "mixed.docx", Buffer.from(await docx(`<w:p>${run(NUDI, "Nudi 01 e")}${run(` ${codes}`, "AkrutiOfficeKannada")}</w:p>`)));
    await expect.poll(() => docText(page)).toBe(`${KANNADA} ${codes}`);
    await expect(page.locator("#toast-text")).toContainText(note);
  });

  for (const { font, typed, codes, kannada } of FONT_LINES) {
    test(`a Word file and a web page in ${font} open converted, with English kept`, async ({ page }) => {
      test.skip(isPhone(page), "The same code opens them on phones.");
      const body = `<w:p>${run(typed, font)}</w:p><w:p>${run("Class 10", "Arial")}</w:p>`;
      await openFile(page, "paper.docx", Buffer.from(await docx(body)));
      await expect.poll(() => docText(page)).toBe(`${kannada}\nClass 10`);
      await newDocument(page);
      const html = Buffer.concat([
        cp1252(`<html><head><style>.k { font-family: ${font}; }</style></head><body><p class="k">`),
        codes,
        cp1252(`</p><p><font face="${font}">`),
        codes,
        cp1252("</font></p><p style='font-family: Arial'>Class 10</p></body></html>"),
      ]);
      await openFile(page, "paper.html", html, "text/html");
      await expect.poll(() => docText(page)).toBe(`${kannada}\n${kannada}\nClass 10`);
    });
  }

  test("a web page and a Word file give Kannada digits where the font draws them", async ({ page }) => {
    const expected = "ಕನ್ನಡ ೨೦೨೬\nಕನ್ನಡ 2026";
    const typed = "PÀ£ÀßqÀ 2026";
    const html = `<html><head><style>.k { font-family: 'Nudi 01 k'; }</style></head><body><p class="k">${typed}</p><p><font face="Nudi 01 e">${typed}</font></p></body></html>`;
    await openFile(page, "tender.html", cp1252(html), "text/html");
    await expect.poll(() => docText(page)).toBe(expected);
    await newDocument(page);
    await openFile(page, "tender.docx", Buffer.from(await docx(`<w:p>${run(typed, "Nudi 01 k")}</w:p><w:p>${run(typed, "Nudi 01 e")}</w:p>`)));
    await expect.poll(() => docText(page)).toBe(expected);
  });

  const texts: [string, Buffer][] = [
    ["Windows-1252", cp1252(`${NUDI}\r\n${LINE}\r\n`)],
    ["UTF-8", Buffer.from(`${NUDI}\n${LINE}\n`)],
    ["UTF-8 with a byte order mark", Buffer.from(`﻿${NUDI}\n${LINE}\n`)],
  ];
  for (const [encoding, body] of texts) {
    test(`a Nudi text file in ${encoding} opens as Kannada`, async ({ page }) => {
      await openFile(page, "old.txt", body, "text/plain");
      await expect.poll(() => docText(page)).toMatch(new RegExp(`^﻿?${KANNADA}\n${LINE_KANNADA}\n$`));
    });
  }

  test("a Unicode text file in UTF-16 opens as it is", async ({ page }) => {
    await openFile(page, "new.txt", Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(`${KANNADA}\r\nಎರಡು`, "utf16le")]), "text/plain");
    await expect.poll(() => docText(page)).toBe(`${KANNADA}\nಎರಡು`);
    await expect(page.locator("#toast-text")).toContainText("Nothing in it needed converting");
  });

  test("an old web page in Windows-1252 with a Nudi font converts", async ({ page }) => {
    const html = `<html><head><meta http-equiv="Content-Type" content="text/html; charset=windows-1252"></head><body><p><font face="Nudi 01 e">${NUDI}</font></p><p>Page 2</p></body></html>`;
    await openFile(page, "scheme.htm", cp1252(html), "text/html");
    await expect.poll(() => docText(page)).toBe(`${KANNADA}\nPage 2`);
  });

  test("a Unicode file with a Nudi line in it converts that line and leaves the rest", async ({ page }) => {
    const text = `ಕನ್ನಡ ನಾಡು ಮತ್ತು ಜನರು ಬಹಳ ಒಳ್ಳೆಯವರು\n${NUDI}\nಯೂನಿಕೋಡ್ ಸಾಲು ಇಲ್ಲಿದೆ`;
    await openFile(page, "mixed.txt", text, "text/plain");
    await expect.poll(() => docText(page)).toBe(`ಕನ್ನಡ ನಾಡು ಮತ್ತು ಜನರು ಬಹಳ ಒಳ್ಳೆಯವರು\n${KANNADA}\nಯೂನಿಕೋಡ್ ಸಾಲು ಇಲ್ಲಿದೆ`);
  });

  const FONTS = ["Times New Roman", "Nudi 01 e", "Nudi 04 k", "AkrutiKndPadma"];

  test("a Word 97-2003 .doc in Nudi with English in Times opens converted, and saves as Word that opens the same", async ({ page }) => {
    test.skip(isPhone(page), "The same code opens and saves on phones; the RTF test below opens a file there.");
    const doc = wordDoc({
      fonts: FONTS,
      body: [[{ font: 1, text: LINE }], [{ font: 0, text: "Ward 12, Bengaluru: " }, { font: 1, text: NUDI }]],
      footnotes: [[{ font: 0, text: "Page " }, { font: 2, text: "12" }]],
    });
    await openFile(page, "circular.doc", Buffer.from(doc), "application/msword");
    const expected = `${LINE_KANNADA}\nWard 12, Bengaluru: ${KANNADA}\n\nPage ೧೨`;
    await expect.poll(() => docText(page)).toBe(expected);
    await expect(page.locator("#toast-text")).toContainText("circular.doc");
    const saved = await save(page, "docx");
    expect(saved.name).toBe("circular.docx");
    await newDocument(page);
    await openFile(page, saved.name, saved.body);
    await expect.poll(() => docText(page)).toBe(expected);
  });

  test("an RTF file opens with each font converted in its layout and Unicode kept", async ({ page }) => {
    const rtf = rtfFile(FONTS, [[{ font: 1, text: NUDI }, { font: 0, text: " and " }, { font: 3, text: "dâ}â" }], [{ font: 0, text: "ಮತ್ತು 2026" }]]);
    await expect(page.locator("#file")).toHaveAttribute("accept", /(^|,)\.doc,\.rtf,/);
    await openFile(page, "letter.rtf", rtf, "application/rtf");
    await expect.poll(() => docText(page)).toBe(`${KANNADA} and ಕನ\nಮತ್ತು 2026`);
    await expect(page.locator("#toast-text")).toContainText("letter.rtf");
  });

  test("the PDF reader loads only when a PDF is opened", async ({ page }) => {
    const modules = () => page.evaluate(() => performance.getEntriesByType("resource").filter((e) => /kannadi_wasm_bg\.[^/]*\.wasm$/.test(e.name)).length);
    expect(await modules()).toBe(1);
    await openFile(page, "nudi.pdf", Buffer.from(textPdf("P\xC0\xA3\xC0\xDFq\xC0")), "application/pdf");
    await expect.poll(() => docText(page)).toBe("ಕನ್ನಡ");
    expect(await modules()).toBe(2);
  });

  test("a PDF in Nudi and Akruti fonts opens converted, with an empty line between paragraphs", async ({ page }) => {
    // LibreOffice exported it for kannadi's own tests, in the checkout scripts/build-wasm.sh builds from.
    const kannadi = process.env.KANNADI_DIR ?? join(import.meta.dirname, "../.kannadi");
    const pdf = readFileSync(join(kannadi, "crates/kannadi-cli/tests/fixtures/legacy.pdf"));
    await expect(page.locator("#file")).toHaveAttribute("accept", /(^|,)\.pdf,/);
    await openFile(page, "budget.pdf", pdf, "application/pdf");
    await expect.poll(() => docText(page)).toMatch(/^ಕಾಮಗಾರಿ ಕೈಗೊಳ್ಳವುದು\. ಸರ್ಕಾರಿ ಪ್ರೌಢಶಾಲಾ ಕಟ್ಟಡಗಳಿಗೆ ಅಗತ್ಯವಿರುವ\n\nಪೀರಿಕೆ ರಾಜ್ಯದಲ್ಲಿನ/);
    const text = await docText(page);
    expect(text).toContain("\nRural Development Department, 2002: ಸುಧಾರಣೆಯನ್ನು ಅವಲಂಬಿಸಿದ್ದು, ಮಾನವ\n");
    expect(text).toContain("\nಶಿಕ್ಷಣ, ಆರೋಗ್ಯ, ವೈದ್ಯಕೀಯ ಶಿಕ್ಷಣ, ನೀರು ಸರಬರಾಜು, ಮತ್ತು\n");
    expect(text).toMatch(/\n\nTotal\n\nEnd$/);
    await expect(page.locator("#toast-text")).toContainText("budget.pdf");
  });

  test("a PDF with some text in a font that cannot be read opens the rest and says so", async ({ page }) => {
    const shree = "\xC0\xA3\xC0\xDF\xC0 \xC0\xA3\xC0\xDF\xC0";
    const pdf = pdfFile(pageObjects(`BT /F1 12 Tf 72 700 Td (P\xC0\xA3\xC0\xDFq\xC0) Tj /F2 12 Tf 0 -14 Td (${shree}) Tj ET`));
    await openFile(page, "mixed.pdf", Buffer.from(pdf), "application/pdf");
    await expect.poll(() => docText(page)).toBe("ಕನ್ನಡ");
    await expect(page.locator("#toast-text")).toHaveText(/mixed\.pdf.* Some text in Shree-Kan-0851 could not be read and was left out\.$/);
  });

  test("a Word file marks a symbol it cannot show, and names a font it cannot read", async ({ page }) => {
    const symbols = `<w:r><w:sym w:font="Nudi 01 e" w:char="F050"/><w:sym w:font="Nudi 01 e" w:char="F0C0"/><w:sym w:font="Wingdings" w:char="F0FC"/></w:r>`;
    await openFile(page, "form.docx", Buffer.from(await docx(`<w:p>${run(NUDI, "Nudi 01 e")}${symbols}${run(" PÜ®Ü°vÜ", "Shree-Kan-0851")}</w:p>`)));
    await expect.poll(() => docText(page)).toBe(`${KANNADA}ಕ\uFFFD PÜ®Ü°vÜ`);
    await expect(page.locator("#toast-text")).toHaveText(/form\.docx.* 1 glyph to check\. Some text in Shree-Kan-0851 could not be read and was left as it was\.$/);
    await newDocument(page);
    await openFile(page, "old.docx", Buffer.from(await docx(`<w:p>${run("PÜ®Ü°vÜ", "Shree-Kan-0851")}</w:p>`)));
    await expect(page.locator("#toast-text")).toHaveText("Opened old.docx. Some text in Shree-Kan-0851 could not be read and was left as it was.");
  });

  test("a web archive and a LibreOffice file open converted", async ({ page }) => {
    const html = `<html><body><p><font face=3D"Nudi 01 e">${NUDI.replace(/[\x80-\xff]/g, (c) => `=${c.charCodeAt(0).toString(16).toUpperCase()}`)}</font> on =\r\n12 March</p></body></html>`;
    const mht = `MIME-Version: 1.0\r\nContent-Type: multipart/related; boundary="b1"\r\n\r\n--b1\r\nContent-Type: text/html; charset="windows-1252"\r\nContent-Transfer-Encoding: quoted-printable\r\n\r\n${html}\r\n--b1--\r\n`;
    await openFile(page, "page.mht", cp1252(mht), "multipart/related");
    await expect.poll(() => docText(page)).toBe(`${KANNADA} on 12 March`);
    await newDocument(page);
    const style = `<office:automatic-styles><style:style style:name="P1" style:family="paragraph"><style:text-properties style:font-name="Nudi 01 e"/></style:style></office:automatic-styles>`;
    const odt = await writeZip([
      ["mimetype", "application/vnd.oasis.opendocument.text"],
      ["content.xml", `<office:document-content>${style}<office:body><office:text><text:p text:style-name="P1">${NUDI}</text:p><text:p>12 March</text:p></office:text></office:body></office:document-content>`],
    ]);
    await openFile(page, "letter.odt", Buffer.from(odt), "application/vnd.oasis.opendocument.text");
    await expect.poll(() => docText(page)).toBe(`${KANNADA}\n12 March`);
  });
});

test.describe("files that cannot open say why and leave the document as it was", () => {
  const cases: [string, string, () => Promise<Buffer> | Buffer, RegExp][] = [
    ["a Word file cut short", "cut.docx", async () => Buffer.from(await docx(`<w:p>${run(NUDI.repeat(400))}</w:p>`)).subarray(0, 300), /cut\.docx\. The file is damaged or incomplete\.$/],
    [
      "a Word file with its text garbled",
      "garbled.docx",
      async () => {
        const bytes = Buffer.from(await docx(`<w:p>${run(NUDI.repeat(400))}</w:p>`));
        const part = bytes.indexOf("word/document.xml") + "word/document.xml".length;
        return bytes.fill(0x41, part, part + 200);
      },
      /garbled\.docx\. The file is damaged or incomplete\.$/,
    ],
    ["a ZIP named .docx with no Word document in it", "photos.docx", async () => Buffer.from(await writeZip([["photo.txt", "hello"]])), /no Word document in it/],
    ["a web archive with no page", "page.mht", () => Buffer.from("MIME-Version: 1.0\r\nContent-Type: multipart/related; boundary=b\r\n\r\n--b\r\nContent-Type: text/css\r\n\r\np{}\r\n--b--"), /the page in this web archive could not be read/],
    ["a ZIP that is not a Word file", "photos.zip", async () => Buffer.from(await writeZip([["photo.txt", "hello"]])), /not a text, HTML, Word, ODT, RTF or PDF file/],
    ["a Word file with a password", "locked.docx", () => Buffer.concat([OLE, Buffer.alloc(504), Buffer.from("EncryptedPackage", "utf16le"), Buffer.alloc(64)]), /protected with a password/],
    ["a Word 95 file", "old.doc", () => Buffer.from(wordDoc({ fonts: ["Nudi 01 e"], body: [[{ font: 0, text: NUDI }]], nFib: 0x0065 })), /^Could not open old\.doc: it is a Word 6 or Word 95 file, which cannot be opened here\. Open it in Word and save it as \.docx, then open that\.$/],
    ["a Word .doc file with a password", "secret.doc", () => Buffer.from(wordDoc({ fonts: ["Nudi 01 e"], body: [[{ font: 0, text: NUDI }]], encrypted: true })), /protected with a password/],
    ["a .doc cut short", "cut.doc", () => Buffer.from(wordDoc({ fonts: ["Nudi 01 e"], body: [[{ font: 0, text: NUDI }]] })).subarray(0, 1536), /cut\.doc\. The file is damaged or incomplete\.$/],
    ["an Excel file", "budget.xls", () => Buffer.from(compound([["Workbook", new Uint8Array(100)], ["1Table", new Uint8Array(100)]])), /not a text, HTML, Word, ODT, RTF or PDF file/],
    ["a PDF with a password", "locked.pdf", () => Buffer.from(lockedPdf()), /^Could not open locked\.pdf: the PDF is protected with a password\. Open it in a PDF reader, save a copy without the password, then open that\.$/],
    ["a scanned PDF with no text", "scan.pdf", () => Buffer.from(noTextPdf()), /^Could not open scan\.pdf: the PDF has no text, as happens with a scanned PDF\. It needs text recognition \(OCR\) before it can be opened here\.$/],
    ["a PDF in English only", "report.pdf", () => Buffer.from(textPdf("Annual report", "Arial")), /^Could not open report\.pdf: the PDF has no Kannada text\.$/],
    ["a PDF cut short", "cut.pdf", () => Buffer.from("%PDF-1.4\n1 0 obj << /Type /Catalog"), /cut\.pdf\. The file is damaged or incomplete\.$/],
    ["an empty text file", "empty.txt", () => Buffer.alloc(0), /^Could not open empty\.txt: the file is empty\.$/],
    ["an empty PDF", "empty.pdf", () => Buffer.alloc(0), /the file is empty/],
    ["an empty Word file", "empty.docx", () => Buffer.alloc(0), /the file is empty/],
    ["a picture renamed .txt", "photo.txt", () => Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]), /not a text, HTML, Word, ODT, RTF or PDF file/],
  ];
  for (const [what, name, body, message] of cases) {
    test(what, async ({ page }) => {
      await page.keyboard.type("abc");
      await openFile(page, name, await body());
      await expect(page.locator("#toast-text")).toHaveText(message);
      expect(await docText(page)).toBe("abc");
      await expectUsable(page, "abc");
    });
  }
});

test.describe("large files", () => {
  test("a 40 MB text file is refused in seconds, and the editor stays usable", async ({ page }, info) => {
    test.slow();
    await page.keyboard.type("abc");
    const path = info.outputPath("big.txt");
    const line = cp1252(`${LINE}\r\n`);
    await writeFile(path, Buffer.concat(Array.from({ length: Math.ceil((40 * 1024 * 1024) / line.length) }, () => line)));
    const started = Date.now();
    await page.locator("#file").setInputFiles(path);
    await expect(page.locator("#toast-text")).toHaveText(/big\.txt: it has more text than the editor can hold/, { timeout: 30_000 });
    const ms = Date.now() - started;
    await info.attach("timing", { body: `${ms} ms to refuse 40 MB`, contentType: "text/plain" });
    expect(ms, "ms to refuse 40 MB").toBeLessThan(15_000);
    expect(await docText(page)).toBe("abc");
    await expectUsable(page, "abc");
  });

  test("a long Nudi file under the limit opens in seconds", async ({ page }, info) => {
    test.slow();
    test.skip(isPhone(page), "Desktops open long files; the limit is the same on phones.");
    // About 1.9 million characters, just under the most a file may hold.
    const line = cp1252(`${LINE}\r\n`);
    const lines = Math.floor(1_900_000 / line.length);
    const started = Date.now();
    await openFile(page, "long.txt", Buffer.concat(Array.from({ length: lines }, () => line)), "text/plain");
    await expect(page.locator("#toast-text")).toContainText("long.txt", { timeout: 60_000 });
    const ms = Date.now() - started;
    await info.attach("timing", { body: `${ms} ms to open ${lines} lines`, contentType: "text/plain" });
    expect(await docText(page).then((t) => t.startsWith(`${LINE_KANNADA}\n`) && t.split("\n").length)).toBe(lines + 1);
    expect(ms, "ms to open").toBeLessThan(30_000);
  });
});

test.describe("Convert on text that is not in a legacy font", () => {
  /** Selects everything and presses Convert, from the toolbar or, on phones, the menu. */
  async function convertAll(page: Page): Promise<void> {
    await page.keyboard.press("ControlOrMeta+a");
    const button = page.locator("#convert");
    if (await button.isVisible()) await button.click();
    else {
      await page.locator('[popovertarget="tools-menu"]').click();
      await page.locator('[data-run="convert"]').click();
    }
  }

  test("Unicode Kannada is left alone, with a message", async ({ page }) => {
    await page.keyboard.insertText(KANNADA);
    await convertAll(page);
    await expect(page.locator("#toast-text")).toContainText(/already/i);
    expect(await docText(page)).toBe(KANNADA);
  });

  test("English is left as it is, and the message says nothing was converted", async ({ page }) => {
    await page.keyboard.insertText("Minutes of the meeting");
    await convertAll(page);
    await expect(page.locator("#toast-text")).toHaveText("Nothing to convert.");
    expect(await docText(page)).toBe("Minutes of the meeting");
  });
});

/** Types after a refused file, to show the editor still takes input where the caret was. */
async function expectUsable(page: Page, before: string): Promise<void> {
  await page.locator("#doc").focus();
  await page.keyboard.press("ControlOrMeta+End");
  await page.keyboard.type("d");
  await expect.poll(() => docText(page)).toBe(`${before}d`);
}

test("a link the pointer rests on is not prefetched, since the page's CSP refuses it", async ({ page }) => {
  test.skip(isPhone(page), "Phones have no pointer to rest on a link.");
  await openEditor(page);
  await page.locator('a[href^="/"]:visible').first().hover();
  await page.waitForTimeout(300);
  await expect(page.locator('link[rel="prefetch"]')).toHaveCount(0);
});
