// Nudi 4 to Nudi 6 and back, with the real library: npm test
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { PAGES } from "../src/content/pages.ts";
import { openFile } from "../src/editor/files.ts";
import { bestLayout, convertLegacy, decodeWindows1252, drawsKannadaDigits, fontLayout, isLegacyFont, readPdf, readWord, syllableStarts, toNudi } from "../src/editor/kannadi.ts";
import type { Layout } from "../src/editor/text.ts";
import { initSync } from "../src/editor/wasm/kannadi_wasm.js";
import { writeZip } from "../src/editor/zip.ts";

initSync({ module: readFileSync(new URL("../src/editor/wasm/kannadi_wasm_bg.wasm", import.meta.url)) });

const io = { convert: (text: string, layout: Layout | "auto", kannadaDigits?: boolean) => convertLegacy(text, { layout, kannadaDigits }), bestLayout, decodeWindows1252, drawsKannadaDigits, fontLayout, isLegacyFont, syllableStarts, readWord, readPdf };
const back = (nudi: string) => convertLegacy(nudi, { layout: "nudi" }).text;
const words = readFileSync(new URL("../data/words.tsv", import.meta.url), "utf8").split("\n").map((l) => l.split("\t")[0]!).filter((w) => /[ಀ-೿]/.test(w));

/** A Word file with a paragraph of runs, each [font, text]. */
const docx = async (runs: [string, string][]) => {
  const body = runs.map(([font, text]) => `<w:r><w:rPr><w:rFonts w:ascii="${font}" w:hAnsi="${font}"/></w:rPr><w:t xml:space="preserve">${text}</w:t></w:r>`).join("");
  const xml = `<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p>${body}</w:p></w:body></w:document>`;
  const bytes = await writeZip([["word/document.xml", xml]]);
  return new File([bytes as BlobPart], "file.docx");
};

test("the 30,000 commonest words come back the same from Nudi 4", () => {
  assert.equal(words.length, 30_000);
  const changed = words.filter((w) => {
    const { text, unencodable } = toNudi(w);
    return unencodable.length > 0 || /[ಀ-೿]/.test(text) || back(text).normalize("NFC") !== w.normalize("NFC");
  });
  assert.deepEqual(changed, []);
});

test("English words don't come back from Nudi 4, as the page says", () => {
  const { text } = toNudi("ನಮಸ್ಕಾರ Word ABC");
  assert.equal(text, "£ÀªÀÄ¸ÁÌgÀ Word ABC");
  assert.equal(back(text), "ನಮಸ್ಕಾರ ಘಠಡಿಜ ಂಃಅ");
  const answer = PAGES.find((p) => p.slug === "nudi-4-to-nudi-6")!.faq.find((f) => f.q.includes("both ways"))!.a;
  assert.match(answer, /^Kannada words do\./);
  assert.match(answer, /English words don't, because/);
});

test("Kannada digits are stored as 0 to 9 in Nudi 4, and a k font draws them back", () => {
  assert.equal(toNudi("೦೧೨೩೪೫೬೭೮೯").text, "0123456789");
  assert.equal(convertLegacy("0123456789", { layout: "nudi", kannadaDigits: true }).text, "೦೧೨೩೪೫೬೭೮೯");
});

test("a halant with a joiner after it stays visible in Nudi 4", () => {
  // Written with a ZWJ in the help file of Nudi 6.5.
  for (const word of ["ಯೂನಿಕೋಡ್\u200Dಗೆ", "ಯೂನಿಕೋಡ್\u200Dನಲ್ಲಿ"]) {
    const { text, unencodable } = toNudi(word);
    assert.deepEqual(unencodable, []);
    assert.equal(back(text), word.replace("\u200D", "\u200C"));
  }
  assert.equal(back(toNudi("ಆರ\u200D್ಯ").text), "ಆರ\u200D್ಯ");
});

test("the fonts of Nudi 6 are Unicode, and the old ones beside them are not", () => {
  for (const f of ["NudiParijatha", "Nudi Parijatha", "NudiUni01e", "NUDI UNI 03 E", "NUDI UC 01 E "]) assert.ok(!isLegacyFont(f), f);
  for (const f of ["Nudi 01 e", "Nudi 05 k", "Nudi 28 k", "Nudi Akshar", "Nudi Akshara-01"]) assert.ok(isLegacyFont(f), f);
});

test("a Nudi 6 Word file keeps its English, and a file with both kinds converts only the old text", async () => {
  const six = await openFile(await docx([["NudiParijatha", "ಸಂಕೇತ ASCII"], ["NudiUni01e", " ನುಡಿ 6.5"]]), io);
  assert.equal(six.text, "ಸಂಕೇತ ASCII ನುಡಿ 6.5");
  assert.equal(six.converted, 0);
  const both = await openFile(await docx([["Nudi 01 e", "PÀ£ÀßqÀ"], ["NudiParijatha", " ನಾಡು ABC"]]), io);
  assert.equal(both.text, "ಕನ್ನಡ ನಾಡು ABC");
});

test("the page names only fonts the converter reads the way it says", () => {
  const answer = PAGES.find((p) => p.slug === "nudi-4-to-nudi-6")!.faq.find((f) => f.q.includes("which one"))!.a;
  const [old, unicode] = [/^.*?font name\. (.*?) are old fonts/, /old fonts\. (.*?) and names with Uni/].map((re) => answer.match(re)![1]!.split(/, | and /));
  assert.ok(old!.length === 3 && old!.every((f) => isLegacyFont(f)));
  assert.ok(unicode!.every((f) => !isLegacyFont(f)) && answer.includes("NudiUni01e"));
});
