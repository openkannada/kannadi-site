// Tests for the literature library: the corpus parsers, the rights guard, the pages and the search: npm test
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";

import { AUTHORS, isPublicDomain, type Author } from "../src/content/literature/authors.ts";
import { HUB, PER_PAGE, SHARE_MAX, SHELVES, TEXTS, clip, heading, isLibraryPath, isUnlisted, layoutSample, routeMeta, shareText, shelfRoutes, textMeta } from "../src/content/literature/library.ts";
import { INDEXED } from "../src/content/literature/shelves.ts";
import type { Text } from "../src/content/literature/types.ts";
import { NudiOptions, aksharas, initSync, malformed, normalizeAs, toUnicode, transliterate } from "../src/editor/wasm/kannadi_wasm.js";
import { libraryJsonLd } from "../src/literature/json-ld.ts";
import { indexFiles, indexVersion, nodeAnalyzer, searchIndex } from "../src/literature/library-index.ts";
import { markRanges, search } from "../src/literature/search.ts";
import { CHUNK, buildIndex, gaps, keyFile, soundFile, ungaps } from "../src/literature/search-index.ts";
import { type Kannadi, keptRepairs, headingFits, slashes, wordList, assertPublicDomain, assertWellFormed, dedupe, repairTexts, fixVerseNumbers, mend, songStanzas, splitAtVerseNumber, vachanaText, proverb, proverbs, raga, sandhis, slugify, songs, sucane, tidy, vachanas } from "../scripts/literature/corpus.ts";
import { agentFiles } from "../src/integrations/agent-files.ts";
import { handle, redirectsFile } from "../src/lib/edge.ts";
import type { RawPage } from "../scripts/literature/fetch.ts";
import { proverbLines } from "../scripts/literature/proverb-lines.ts";
import { moves } from "../scripts/literature/moves.ts";
import { Attested, type Repair, checked, isClean, knownOnly, marks, pick, plural, sure } from "../scripts/literature/repair.ts";
import moved from "../data/literature/moved.json" with { type: "json" };
import { param, plain, stanzas } from "../scripts/literature/wikitext.ts";

initSync({ module: readFileSync(new URL("../src/editor/wasm/kannadi_wasm_bg.wasm", import.meta.url)) });
const k: Kannadi = { clean: (t) => normalizeAs(t, "legacy"), iso: (t) => transliterate(t, "kannada", "iso15919"), nudi: (t) => toUnicode(t, "nudi", new NudiOptions()).text, malformed, aksharas };
const page = (title: string, wikitext: string, categories: string[] = []): RawPage => ({ title, pageid: 1, revid: 7, timestamp: "2026-01-01T00:00:00Z", wikitext, categories });

test("plain text drops wiki headings and the edit toolbar's sample text", () => {
  assert.equal(plain("=== <big>ಎಮ್ಮವರು ಬೆಸಗೊಂಡಡೆ</big><big>ದೊಡ್ಡ ಪಠ್ಯ</big><br> ===").trim(), "ಎಮ್ಮವರು ಬೆಸಗೊಂಡಡೆ");
  assert.equal(plain("ಕೂಡಲಸಂಗಮದೇವಾ.\n=== ಶಿರೋಲೇಖ ===").trim(), "ಕೂಡಲಸಂಗಮದೇವಾ.");
  assert.equal(plain("ಒಂದು<ref>ಟಿಪ್ಪಣಿ</ref> [[ಎರಡು|ಮೂರು]] '''ನಾಲ್ಕು'''"), "ಒಂದು ಮೂರು ನಾಲ್ಕು");
});

test("a template parameter ends at the next parameter", () => {
  const wikitext = "{{PoemHeader\n|Author=ಬಸವಣ್ಣ\n|Pages=ಕಳಬೇಡ ಕೊಲಬೇಡ\n|Remarks=ಆಧುನಿಕ ಟಿಪ್ಪಣಿ\n}}";
  assert.equal(param(wikitext, "Pages")?.trim(), "ಕಳಬೇಡ ಕೊಲಬೇಡ");
  assert.equal(param(wikitext, "Remarks")?.trim(), "ಆಧುನಿಕ ಟಿಪ್ಪಣಿ");
});

test("1 blank line is a line break on pages that space every line", () => {
  assert.deepEqual(stanzas("ಒಂದು\n\nಎರಡು\n\n\nಮೂರು\n\nನಾಲ್ಕು"), [["ಒಂದು", "ಎರಡು"], ["ಮೂರು", "ನಾಲ್ಕು"]]);
  assert.deepEqual(stanzas("ಒಂದು\nಎರಡು\n\nಮೂರು"), [["ಒಂದು", "ಎರಡು"], ["ಮೂರು"]]);
});

test("slugs are short Latin paths", () => {
  assert.equal(slugify("ಛಲ ಬೇಕು ಶರಣಂಗೆ", k), "chhala-beku-sharanamge");
  assert.ok(slugify("ಎತ್ತೆತ್ತ ನೋಡಿದಡತ್ತತ್ತ ನೀನೇ ದೇವಾ ಸಕಲವಿಸ್ತಾರದ ರೂಹು ನೀನೇ ದೇವಾ", k).length <= 48);
});

test("Nudi leftovers in a vachana are mended", () => {
  assert.equal(mend("ನಿಂದವು Zõ್ಞರಾಸಿಲಕ್ಷ", k), "ನಿಂದವು ಚೌರಾಸಿಲಕ್ಷ");
  assert.equal(mend("Põ್ಞಂಡಿನ್ಯನೆಂಬ", k), "ಕೌಂಡಿನ್ಯನೆಂಬ");
  assert.equal(mend("¸õ್ಞಖ್ಯ", k), "ಸೌಖ್ಯ", "a Latin-1 Nudi consonant before the au sign");
  assert.equal(mend("ದಾಸೋ[s]ಹಂ ಸೋsಹಂ", k), "ದಾಸೋಽಹಂ ಸೋಽಹಂ");
  assert.equal(mend("ಕೂಡಲಸಂಗಮದೇವಾ. s 3", k), "ಕೂಡಲಸಂಗಮದೇವಾ. s 3");
  assert.equal(mend("ಆರೂಡಿsಯ ಮತ್ತs ತೇ[s]ಪಿ ತಥಾsಹ್ವಾನಂ", k), "ಆರೂಡಿsಯ ಮತ್ತಽ ತೇಽಪಿ ತಥಾಽಹ್ವಾನಂ", "in a word after a short vowel the s is part of a lost glyph");
  assert.equal(mend("?)ರೂಡಿs ಸ್ಥಾವರ", k), "?)ರೂಡಿs ಸ್ಥಾವರ", "after a short vowel sign at a word's end the s is a lost glyph too");
  assert.equal(mend("ಭೀಷ್ಮ್೦ ಜ್೦ಗುಳಿಯ", k), "ಭೀಷ್ಮ್ಂ ಜ್ಂಗುಳಿಯ", "the digit zero after a virama is an anusvara");
});

test("tidy sets dashes as hyphens and drops ornaments", () => {
  assert.equal(tidy("ಗುಡಿಯ ನೋಡಿರಣ್ಣ—ದೇಹದ ♦♦ ಗುಡಿಯ ♠♠♠"), "ಗುಡಿಯ ನೋಡಿರಣ್ಣ - ದೇಹದ ಗುಡಿಯ");
});

test("a vachana is its PoemHeader text, without the Remarks", () => {
  const out = vachanas([page("ಕಳಬೇಡ ಕೊಲಬೇಡ", "{{PoemHeader\n|Author=ಬಸವಣ್ಣ\n|Pages=ಕಳಬೇಡ, ಕೊಲಬೇಡ, ಹುಸಿಯ ನುಡಿಯಲು ಬೇಡ<br>ಕೂಡಲಸಂಗಮದೇವಾ.\n|Remarks=ಇದು ಆಧುನಿಕ ಟಿಪ್ಪಣಿ\n}}")], k, []);
  assert.equal(out.length, 1);
  assert.equal(out[0]!.author, "basavanna");
  assert.equal(out[0]!.stanzas[0]![0], "ಕಳಬೇಡ, ಕೊಲಬೇಡ, ಹುಸಿಯ ನುಡಿಯಲು ಬೇಡ ಕೂಡಲಸಂಗಮದೇವಾ.");
});

test("a vachana loses the edition number at its end", () => {
  const out = vachanas([page("ಎನ್ನ ಕಾಯವ", "{{PoemHeader\n|Author=ಬಸವಣ್ಣ\n|Pages=ಇವಿಲ್ಲದವರ ಕಂಡಡೆ ನಂಬೆ ಕೂಡಲಸಂಗಮದೇವಾ. 88\n}}")], k, []);
  assert.equal(out[0]!.stanzas[0]![0], "ಇವಿಲ್ಲದವರ ಕಂಡಡೆ ನಂಬೆ ಕೂಡಲಸಂಗಮದೇವಾ.");
});

test("a vachana loses a number before it, one stuck to its end, and the copy of itself after a number", () => {
  assert.equal(vachanaText("1 ನೀರ ಕಂಡಲ್ಲಿ ಮುಳುಗುವರಯ್ಯಾ."), "ನೀರ ಕಂಡಲ್ಲಿ ಮುಳುಗುವರಯ್ಯಾ.");
  assert.equal(vachanaText("ನಾರೆ ಕೆನ್ನೆಗೆ ತೆರೆ ಪೂಜಿಸು ಕೂಡಲಸಂಗಮದೇವನ161"), "ನಾರೆ ಕೆನ್ನೆಗೆ ತೆರೆ ಪೂಜಿಸು ಕೂಡಲಸಂಗಮದೇವನ");
  assert.equal(vachanaText("ಬಾಗಿಲ ಕಾದಂತಹದಯ್ಯಾ.|146"), "ಬಾಗಿಲ ಕಾದಂತಹದಯ್ಯಾ.");
  assert.equal(vachanaText("ಆಸೆ ಆಮಿಷ ತಾಮಸ, ಕೂಡಲಸಂಗಮದೇವಾ. 46 ಆಸೆ ಆಮಿಷ ತಾಮಸ ಕೂಡಲಸಂಗಮದೇವಾ"), "ಆಸೆ ಆಮಿಷ ತಾಮಸ, ಕೂಡಲಸಂಗಮದೇವಾ.");
  assert.equal(vachanaText("ಹರಿ ಹತ್ತು ಭವವೆತ್ತಿದ. ಅಜ 21 ಭವವೆತ್ತಿ ಶಿರ ಕಳಕೊಂಡ."), "ಹರಿ ಹತ್ತು ಭವವೆತ್ತಿದ. ಅಜ 21 ಭವವೆತ್ತಿ ಶಿರ ಕಳಕೊಂಡ.", "a number that is part of the text stays");
  const whole = "ಉಣಲುಡಲು ಮಾರಿಯಲ್ಲದೆ, ಕೊಲಲು ಕಾಯಲು ಮಾರಿಯೆ ತನ್ನ ಮಗನ ಜವನೊಯ್ದಲ್ಲಿ ಅಂದೆತ್ತ ಹೋದಳು ಮಾರಿಕವ್ವೆ.";
  assert.equal(vachanaText(`${whole} ಉಣಲುಡಲು ಮಾರಿಯಲ್ಲದೆ ಕೊಲಲು ಕಾಯಲು ಮಾರಿಯೆ ತನ್ನ ಮಗನ ಜವನೊಯ್ದಲ್ಲಿ ಅಂದೆತ್ತ ಹೋದಳು ಮಾರಿಕವ್ವೆ.`), whole, "a second copy, punctuated differently, goes");
  assert.equal(vachanaText(`${whole} ಕೊಲಲು ಕಾಯಲು ಮಾರಿಯೆ ತನ್ನ ಮಗನ ಜವನೊಯ್ದಲ್ಲಿ ಅಂದೆತ್ತ ಹೋದಳು ಮಾರಿಕವ್ವೆ`), whole, "so does a copy that lacks the opening words");
  const refrain = "ಕಲ್ಲ ನಾಗರ ಕಂಡರೆ ಹಾಲನೆರೆಯೆಂಬರು, ದಿಟದ ನಾಗರ ಕಂಡರೆ ಕೊಲ್ಲೆಂಬರಯ್ಯಾ. ಕೂಡಲಸಂಗಮದೇವಾ";
  assert.equal(vachanaText(refrain), refrain, "a short ending that echoes a phrase stays");
});

test("a song's stanza number ends its stanza, and a cue after it stays with it", () => {
  assert.deepEqual(
    songStanzas([["ಭಾಗ್ಯದ ಲಕ್ಷ್ಮೀ ಬಾರಮ್ಮ॥ ಪ॥", "ಹೆಜ್ಜೆಯ ಮೇಲೆ", "ಬೆಣ್ಣೆಯಂತೆ॥ ೧॥", "ಭಾಗ್ಯ ದ ಲಕ್ಷ್ಮೀ ಬಾರಮ್ಮ", "ಕನಕವೃಷ್ಟಿಯ", "ಬೇಗ ಬಾರಮ್ಮ॥ ೨॥", "ಭಾಗ್ಯದ ಲಕ್ಷ್ಮೀ ಬಾರಮ್ಮ"]]),
    [["ಭಾಗ್ಯದ ಲಕ್ಷ್ಮೀ ಬಾರಮ್ಮ॥ ಪ॥"], ["ಹೆಜ್ಜೆಯ ಮೇಲೆ", "ಬೆಣ್ಣೆಯಂತೆ", "ಭಾಗ್ಯ ದ ಲಕ್ಷ್ಮೀ ಬಾರಮ್ಮ"], ["ಕನಕವೃಷ್ಟಿಯ", "ಬೇಗ ಬಾರಮ್ಮ", "ಭಾಗ್ಯದ ಲಕ್ಷ್ಮೀ ಬಾರಮ್ಮ"]],
  );
  assert.deepEqual(
    songStanzas([["ಮೋಸ ಹೋದೆನಲ್ಲಾ|| ಪ||", "ಕ್ಲೇಶಪಾಶವನು", "ಸ್ಮರಿಸದೆ|| ೧|| -ಮೋಸ ಹೋದೆನಲ್ಲಾ", "ಕಾಯದಾಶೆಯಿಂದ", "ಧ್ಯಾನಮಾಡದೇ|| ೨||"]]),
    [["ಮೋಸ ಹೋದೆನಲ್ಲಾ|| ಪ||"], ["ಕ್ಲೇಶಪಾಶವನು", "ಸ್ಮರಿಸದೆ -ಮೋಸ ಹೋದೆನಲ್ಲಾ"], ["ಕಾಯದಾಶೆಯಿಂದ", "ಧ್ಯಾನಮಾಡದೇ"]],
  );
  assert.deepEqual(
    songStanzas([["ಕೋಡಗನ ಕೋಳಿ ನುಂಗಿತ್ತಾ||ಪಲ್ಲ||"], ["ಆಡು ಆನೆಯ ನುಂಗಿ", "ಪಾದ ನುಂಗಿತ್ತಾ||೧||", "(ಗುರುವಿನ ಪಾದ ನುಂಗಿತ್ತಾ||೧||)", "ಕೋಡಗನ ಕೋಳಿ ನುಂಗಿತ್ತಾ||"]]),
    [["ಕೋಡಗನ ಕೋಳಿ ನುಂಗಿತ್ತಾ||ಪಲ್ಲ||"], ["ಆಡು ಆನೆಯ ನುಂಗಿ", "ಪಾದ ನುಂಗಿತ್ತಾ", "(ಗುರುವಿನ ಪಾದ ನುಂಗಿತ್ತಾ)", "ಕೋಡಗನ ಕೋಳಿ ನುಂಗಿತ್ತಾ||"]],
    "a variant in brackets and the refrain cue stay with their stanza",
  );
});

test("a repeat mark is not a stanza number, and a page's misnumbered or unnumbered stanzas still split", () => {
  const repeat = [["ಗಜವದನ ಬೇಡುವೆ|೨|", "ಗಜವದನ ಬೇಡುವೆ ಗೌರಿ ತನಯ|೩|", "ತ್ರಿಜಗ ವಂದಿತನೆ"]];
  assert.deepEqual(songStanzas(repeat), repeat);
  assert.deepEqual(songStanzas([["ಏನು ಬೇಡಲಿ /ಪ/", "ಅರಿತು ಪೆಳುವೆನಯ್ಯಾ /ಅ.ಪ/", "ತಪವಮಾಡಲು ಬಹುದು/", "ಬಿಡಲಾಗದು", "ಇರಬಹುದು/", "ಅಡಿಯ ಬಿಡಲಾಗದು /೨/"]]), [
    ["ಏನು ಬೇಡಲಿ /ಪ/", "ಅರಿತು ಪೆಳುವೆನಯ್ಯಾ /ಅ.ಪ/"],
    ["ತಪವಮಾಡಲು ಬಹುದು/", "ಬಿಡಲಾಗದು", "ಇರಬಹುದು/", "ಅಡಿಯ ಬಿಡಲಾಗದು"],
  ]);
  assert.deepEqual(songStanzas([["ರಂಗ ಬಾರೋ ||೧||||ಪಲ್ಲವಿ||", "ರವದಿಂದ ||೨||", "ಬಾರೋ || ೩ ||"]]), [["ರಂಗ ಬಾರೋ||ಪಲ್ಲವಿ||"], ["ರವದಿಂದ"], ["ಬಾರೋ"]]);
  assert.deepEqual(songStanzas([["ನೀರು ಹರಿಯಿತು 7"]]), [["ನೀರು ಹರಿಯಿತು 7"]], "a bare number out of sequence stays");
  assert.deepEqual(songStanzas([["ಮಾಳಿಗಿ.||ಪಲ್ಲವಿ||"], ["ಹೋಗಲಾರೆ. ೧||ಪಲ್ಲವಿ||", "ಮುಂದಿನ"]]), [["ಮಾಳಿಗಿ.||ಪಲ್ಲವಿ||"], ["ಹೋಗಲಾರೆ. ||ಪಲ್ಲವಿ||"], ["ಮುಂದಿನ"]]);
});

test("verses run together at a number are split, and verse numbers are put back in sequence", () => {
  assert.deepEqual(splitAtVerseNumber("ಮುಹೂರ್ತದಲಿ|| (೨)ಪಾಂಡುವಿಗೆ ಅರಸಿಯನು"), ["ಮುಹೂರ್ತದಲಿ|| (೨)", "ಪಾಂಡುವಿಗೆ ಅರಸಿಯನು"]);
  assert.deepEqual(splitAtVerseNumber("ಕರ್ಣನಾರೆಂದ ೨೬ ಋಷಿಗಳನುಮತದಿಂದ"), ["ಕರ್ಣನಾರೆಂದ ೨೬", "ಋಷಿಗಳನುಮತದಿಂದ"]);
  assert.deepEqual(splitAtVerseNumber("ಜಾಯಿಲನ ಜ್೦ಗುಳಿಯ"), ["ಜಾಯಿಲನ ಜ್೦ಗುಳಿಯ"], "a ೦ inside a word is not a number");
  const six = (w: string) => [w, "ಎ", "ಏ", "ಐ", "ಒ", "ಓ"];
  const v = (n: number, w = `ಪದ${String.fromCharCode(0x0c95 + (n % 30))}`) => ({ n, lines: six(w) });
  assert.deepEqual(fixVerseNumbers([v(60), v(2, "ಬೇರೆ"), v(62)]).map((x) => x.n), [60, 61, 62]);
  assert.deepEqual(fixVerseNumbers([v(10), v(11), v(11), v(12)]).map((x) => x.n), [10, 11, 12]);
  assert.deepEqual(fixVerseNumbers([v(1), v(3), v(3), v(4)]).map((x) => x.n), [1, 2, 4], "a copy of a misnumbered verse goes too");
  assert.deepEqual(fixVerseNumbers([v(10), v(11), { n: 11, lines: six("ಬೇರೆ") }, v(12)]).map((x) => x.n), [10, 11, 11, 12], "a different verse with the same number stays");
  const run = fixVerseNumbers([v(27), { n: 29, lines: [...six("ಅ"), ...six("ಬ")] }, v(30)]);
  assert.deepEqual(run.map((x) => [x.n, x.lines[0]]), [[27, "ಪದರ"], [28, "ಅ"], [29, "ಬ"], [30, "ಪದಕ"]]);
});

test("a sandhi finds a verse number stuck to the word, in English digits, or before bars", () => {
  const body = [verse("ಒಂದನೆಯ", "೧").replace("ಆರು ೧", "ಆರು೧"), verse("ಎರಡನೆಯ", "||2"), verse("ಮೂರನೆಯ", "(೩) ||"), verse("ನಾಲ್ಕನೆಯ", "||೪").replace("||೪", "||4"), verse("ಐದನೆಯ", "೫")].join("\n\n");
  const [out] = sandhis([page("ಸಭಾಪರ್ವ: ೦೧. ಮೊದಲನೆಯ ಸಂಧಿ", body)], k, []);
  assert.deepEqual(out!.verses!.map((v) => v.n), [1, 2, 3, 4, 5]);
  assert.ok(out!.verses!.flatMap((v) => v.lines).every((l) => !/[0-9೦-೯|॥]/.test(l)), JSON.stringify(out!.verses));
});

test("a ೦ after a virama at a line's end is an anusvara, not a verse number", () => {
  const body = [verse("ಒಂದನೆಯ", "೧").replace("ಎರಡು", "ಮುನೀಂದ್ರ ಭೀಷ್ಮ್೦"), verse("ಎರಡನೆಯ", "೨"), verse("ಮೂರನೆಯ", "೩"), verse("ನಾಲ್ಕನೆಯ", "೪"), verse("ಐದನೆಯ", "೫")].join("\n\n");
  const [out] = sandhis([page("ಸಭಾಪರ್ವ: ೦೧. ಮೊದಲನೆಯ ಸಂಧಿ", body)], k, []);
  assert.deepEqual(out!.verses!.map((v) => v.n), [1, 2, 3, 4, 5]);
  assert.equal(out!.verses![0]!.lines[1], "ಮುನೀಂದ್ರ ಭೀಷ್ಮ್ಂ");
});

test("a sandhi reads \"|}\" inside a line as \"||\", splits a line at a verse number, and drops leading semicolons and repeated oms", () => {
  const runOn = `${verse(";ಎರಡನೆಯ", "").trimEnd()}|| (೨)ಮೂರನೆಯ\nಎರಡು\nಮೂರು\nನಾಲ್ಕು\nಐದು\nಆರು ೩`;
  const body = ["---ॐॐॐ---", verse("ಒಂದನೆಯ", "|} ೧||"), runOn, verse("ನಾಲ್ಕನೆಯ", "೪"), verse("ಐದನೆಯ", "೫")].join("\n\n");
  const [out] = sandhis([page("ಸಭಾಪರ್ವ: ೦೧. ಮೊದಲನೆಯ ಸಂಧಿ", body)], k, []);
  assert.deepEqual(out!.verses!.map((v) => v.n), [1, 2, 3, 4, 5]);
  assert.equal(out!.verses![0]!.lines[0], "ಒಂದನೆಯ");
  assert.equal(out!.verses![0]!.lines[5], "ಆರು");
  assert.equal(out!.verses![1]!.lines[0], "ಎರಡನೆಯ");
  assert.equal(out!.verses![1]!.lines[5], "ಆರು");
  assert.equal(out!.verses![2]!.lines[0], "ಮೂರನೆಯ", "a verse that runs on after a number starts its own");
});

test("ಂ typed as virama and the digit ೦ is mended, but not after ರ, where the virama is a misplaced repha", () => {
  assert.equal(sure("ಜಾಯಿಲನ ಜ್೦ಗುಳಿಯ ಭೀಷ್ಮ್೦", "t", []), "ಜಾಯಿಲನ ಜಂಗುಳಿಯ ಭೀಷ್ಮಂ");
  assert.equal(sure("ಸವಾರ್ಂಗವು", "t", []), "ಸವಾರ್ಂಗವು", "ಸರ್ವಾಂಗವು needs a person");
});

test("a repair is recorded as the whole words it touches, and an import repair only for a kept text", () => {
  const found: Repair[] = [];
  sure("ಕಾರಣ ನಿಷೆ*, ತ್ರೆ ೈಜಗ ಇದು", "t", found);
  assert.deepEqual(found.map((r) => [r.from, r.to]), [["ತ್ರೆ ೈಜಗ", "ತ್ರೆೈಜಗ"], ["ನಿಷೆ*,", "ನಿಷ್ಠೆ,"], ["ತ್ರೆೈಜಗ", "ತ್ರೈಜಗ"]]);
  const mended: Repair[] = [];
  mend("ನಿಂದವು Zõ್ಞರಾಸಿಲಕ್ಷ ದಾಸೋ[s]ಹಂ", k, "ಒಂದು", mended);
  assert.deepEqual(mended.map((r) => [r.rule, r.from, r.to]), [["au in Nudi glyphs", "Zõ್ಞರಾಸಿಲಕ್ಷ", "ಚೌರಾಸಿಲಕ್ಷ"], ["avagraha typed as s", "ದಾಸೋ[s]ಹಂ", "ದಾಸೋಽಹಂ"]]);
  const text = { source: { title: "ಎರಡು" } } as Text;
  assert.deepEqual(keptRepairs([...mended, { title: "ಎರಡು", rule: "r", from: "a", to: "b" }], { vachana: [text] }).map((r) => r.title), ["ಎರಡು"]);
});

test("a garbled copy is left out before duplicates are, so the clean copy is kept", () => {
  const d = (title: string, line: string) => ({ base: "vachanagalu/basavanna", slug: title, kind: "vachana" as const, author: "basavanna", title, stanzas: [[line]], source: { wiki: "kn.wikisource.org", title, revid: 1 } });
  const dropped: { title: string; why: string }[] = [];
  const out = dedupe([d("ಒಂದು", "ಕಳಬೇಡ Zõ ಕೊಲಬೇಡ"), d("ಎರಡು", "ಕಳಬೇಡ ಕೊಲಬೇಡ")], dropped);
  assert.deepEqual(out.map((t) => t.title), ["ಎರಡು"]);
});

test("a tripadi's number leaves its first line and its heading", () => {
  const out = vachanas([page("ಸರ್ವಜ್ಞನ ವಚನಗಳು", "{{PoemHeader\n|Author=ಸರ್ವಜ್ಞ\n}}\n೯೨೩. ಜೀವಿ ಜೀವಿಯ ತಿಂದು। ಜೀವಿಪುದು ಜಗವೆಲ್ಲ।\nಜೀವದಿಂ ಹೊರಗೆ ಶಿಂಬವರ ನಾ ಕಾಣೆ।\nಜೀವವೀ ಜಗವು ಸರ್ವಜ್ಞ॥\n")], k, []);
  assert.equal(out.length, 1);
  assert.equal(out[0]!.n, 923);
  assert.equal(out[0]!.title, "ಜೀವಿ ಜೀವಿಯ ತಿಂದು। ಜೀವಿಪುದು ಜಗವೆಲ್ಲ");
  assert.equal(out[0]!.stanzas[0]![0], "ಜೀವಿ ಜೀವಿಯ ತಿಂದು। ಜೀವಿಪುದು ಜಗವೆಲ್ಲ।");
});

test("a song keeps its raga and tala apart and drops its credit line", () => {
  assert.equal(raga("ರಾಗ: ಮುಖಾರಿ ತಾಳ: ಅಟ್ಟ"), "ರಾಗ ಮುಖಾರಿ, ತಾಳ ಅಟ್ಟ");
  assert.equal(raga("ರಾಗ: ಶಂಕರಾಭರಣ; ತಾಳ: ಆದಿ;"), "ರಾಗ ಶಂಕರಾಭರಣ, ತಾಳ ಆದಿ");
  const out = songs([page("ಶ್ರೀನಿವಾಸ ಎನ್ನ ಬಿಟ್ಟು", "<poem>\nರಚನೆ: ಶ್ರೀ ಪುರಂದರದಾಸರು\n:ರಾಗ: ಮೋಹನ ತಾಳ: ಅಟ್ಟ\n\nಶ್ರೀನಿವಾಸ ಎನ್ನ ಬಿಟ್ಟು ನೀನಗಲದೆ\n</poem>", ["ಪುರಂದರದಾಸ ಸಾಹಿತ್ಯ"])], k, []);
  assert.equal(out.length, 1);
  assert.equal(out[0]!.music, "ರಾಗ ಮೋಹನ, ತಾಳ ಅಟ್ಟ");
  assert.deepEqual(out[0]!.stanzas, [["ಶ್ರೀನಿವಾಸ ಎನ್ನ ಬಿಟ್ಟು ನೀನಗಲದೆ"]]);
});

const verse = (first: string, n: string) => `${first}\nಎರಡು\nಮೂರು\nನಾಲ್ಕು\nಐದು\nಆರು ${n}`;

test("a sandhi drops a reference that runs over lines and a capital I typed for a bar, and keeps a line with stray Latin letters", () => {
  const body = [
    "<big>ಸೂಚನೆ: ಸಭೆಯೊಳೋಲಗದೊಳು\nವಿರಿಂಚಿ\nಸಂಧಿಯ ಸಾರ</big> <ref>ಕರ್ನಾಟ ಭಾರತ ಕಥಾಮಂಜರಿ- ಸಂಪಾದಿತ.\n</ref>",
    verse("Iಒಂದನೆಯ", "I (೧)"),
    verse("ಎರಡನೆಯ", "೨"),
    verse("ಮೂರನೆಯ", "೩").replace("ಮೂರು\n", "ಮೂviರು\n"),
    verse("ನಾಲ್ಕನೆಯ", "೪"),
    verse("ಐದನೆಯ", "೫"),
  ].join("\n\n");
  const [out] = sandhis([page("ಸಭಾಪರ್ವ: ೦೧. ಮೊದಲನೆಯ ಸಂಧಿ", body)], k, []);
  assert.deepEqual(out!.stanzas, [["ಸಭೆಯೊಳೋಲಗದೊಳು", "ವಿರಿಂಚಿ", "ಸಂಧಿಯ ಸಾರ"]]);
  assert.deepEqual(out!.verses!.map((v) => v.n), [1, 2, 3, 4, 5]);
  assert.equal(out!.verses![0]!.lines[0], "ಒಂದನೆಯ");
  assert.equal(out!.verses![0]!.lines[5], "ಆರು");
  assert.equal(out!.verses![2]!.lines[2], "ಮೂviರು", "the build leaves the sandhi out for a person to read");
});

test("a song finds its raga above the poem block", () => {
  assert.equal(raga("ರಾಗ: ನಾದನಾಮಕ್ರಿಯೆ.   ತಾಳ: ಆದಿ."), "ರಾಗ ನಾದನಾಮಕ್ರಿಯೆ, ತಾಳ ಆದಿ");
  const out = songs([page("ಯಾಕೆ ಮೂರ್ಖನಾದ್ಯೋ ಮನುಜ", "===ಯಾಕೆ ಮೂರ್ಖನಾದ್ಯೋ ಮನುಜ===\n:ರಾಗ: ನಾದನಾಮಕ್ರಿಯೆ.   ತಾಳ: ಆದಿ.\n<poem>\nಯಾಕೆ ಮೂರ್ಖನಾದ್ಯೋ ಮನುಜ\n</poem>", ["ಪುರಂದರದಾಸ ಸಾಹಿತ್ಯ"])], k, []);
  assert.equal(out[0]!.music, "ರಾಗ ನಾದನಾಮಕ್ರಿಯೆ, ತಾಳ ಆದಿ");
});

test("a sandhi's verses end with their numbers, and quoted shlokas and ornaments go", () => {
  const body = [
    "ಸೂ. ಸಭೆಯೊಳೋಲಗದೊಳು\nವಿರಿಂಚಿ\nಸಂಧಿಯ ಸಾರ",
    verse("ಒಂದನೆಯ", "೧"),
    "~~ಓಂ~~",
    "ಶ್ಲೋಕ -\nಮಾನಮೇವಾಭಿರಕ್ಷತು\nಮಾನಮಾಚಂದ್ರತಾರಕಂ = ೨",
    verse("ಎರಡನೆಯ", "೨"),
    verse("ಮೂರನೆಯ", "||(೩)").replace(" ||(೩)", "||(೩)").replace("ಮೂರು", "ಮೂರು||"),
    verse("ನಾಲ್ಕನೆಯ", "ಪದ (೪"),
    "~~ಓಂ~~",
    verse("ಐದನೆಯ", "೫"),
  ].join("\n\n");
  const [out] = sandhis([page("ಸಭಾಪರ್ವ: ೦೧. ಮೊದಲನೆಯ ಸಂಧಿ", body)], k, []);
  assert.ok(out);
  assert.deepEqual(out.stanzas, [["ಸಭೆಯೊಳೋಲಗದೊಳು", "ವಿರಿಂಚಿ", "ಸಂಧಿಯ ಸಾರ"]]);
  assert.deepEqual(out.verses!.map((v) => v.n), [1, 2, 3, 4, 5]);
  assert.ok(out.verses!.every((v) => v.lines.length === 6), JSON.stringify(out.verses));
  assert.equal(out.verses![2]!.lines[5], "ಆರು");
  assert.ok(out.verses!.flatMap((v) => v.lines).every((l) => !/[|॥]$/.test(l)));
});

test("a sucane is found marked before, marked after, or by a 9-line first verse", () => {
  const nine = ["ಅ", "ಆ", "ಇ", "ಈ", "ಉ", "ಊ", "ಎ", "ಏ", "ಐ"];
  const after = { n: 1, lines: ["ಅ", "ಆ", "ಇ", "ಈ|| ಸೂಚನೆ||", "ಉ", "ಊ", "ಎ", "ಏ", "ಐ", "ಒ"] };
  assert.deepEqual(sucane([after]), ["ಅ", "ಆ", "ಇ", "ಈ"]);
  assert.equal(after.lines.length, 6);
  const plainNine = { n: 1, lines: [...nine] };
  assert.deepEqual(sucane([plainNine]), ["ಅ", "ಆ", "ಇ"]);
  const marked = { n: 1, lines: ["ಸೂಚನೆ: ಅ", "ಆ", "ಇ", "ಈ", "ಉ", "ಊ", "ಎ"] };
  assert.deepEqual(sucane([marked]), ["ಅ", "ಆ", "ಇ"]);
  const none = { n: 1, lines: nine.slice(0, 6) };
  assert.deepEqual(sucane([none]), []);
  assert.equal(none.lines.length, 6);
});

test("a proverb loses its gloss, and a page's sources are not proverbs", () => {
  assert.equal(proverb("* ಅತಿ ಆಸೆ ಗತಿಗೇಡು (ಆಸೆ = ಬಯಕೆ, ಗತಿ = ದಾರಿ)"), "ಅತಿ ಆಸೆ ಗತಿಗೇಡು");
  const wikitext = "* ಅತಿ ಆಸೆ ಗತಿಗೇಡು\n* [https://example.org ಕೊಂಡಿ ಇರುವ ಸಾಲು ಇದು]\n== ಆಕರಗಳು ==\n* ಗಿಳಿಬಾಗಿಲು ಬ್ಲಾಗ್ - ಲಕ್ಷ್ಮೀ ಜಿ ಪ್ರಸಾದ";
  const out = proverbs([page("ಮಳೆ ಗಾದೆಗಳು", wikitext)], k, []);
  assert.deepEqual(out.map((t) => t.title), ["ಅತಿ ಆಸೆ ಗತಿಗೇಡು"]);
});

test("a proverb loses every gloss, and a 0 typed for ಂ is mended", () => {
  assert.equal(proverb("* ಇಷ್ಟು ಕ0ಡ್ಯಾ (ಕಂಡೆಯಾ) ವಿಷ್ಣು ಭಟ್ಟ"), "ಇಷ್ಟು ಕಂಡ್ಯಾ ವಿಷ್ಣು ಭಟ್ಟ");
  assert.equal(proverb("* ಸಮಯಕ್ಕಿಲ್ಲದ ನೆರವು ಸಾವಿರ ಇದ್ದರೂ ಎರವು (ಅನ್ಯ)"), "ಸಮಯಕ್ಕಿಲ್ಲದ ನೆರವು ಸಾವಿರ ಇದ್ದರೂ ಎರವು");
  assert.equal(proverb("* ೧೦ ಕೊಟ್ಟರೂ ಸಾಲದು"), "೧೦ ಕೊಟ್ಟರೂ ಸಾಲದು");
});

test("new sayings added below a proverb list are left out", () => {
  const wikitext = "<poem>\n* ಅತಿ ಆಸೆ ಗತಿಗೇಡು\n* ಪಾಪಿ ಚುನಾವಣೆಗೆ ನಿಂತರೆ ಮೂರೇ ಓಟು\n* ಹಳೆಯ ಕೋಟು ಧರಿಸಿ, ಹೊಸ ಪುಸ್ತಕ ಕೊಳ್ಳಿ\n* </poem>\n* '''ಹೊಸಾ ಎಲೆಕ್ಟ್ರಾನಿಕ್ ಗಾದೆಗಳು!'''\n* * ಫ್ಲಾಪಿ ಕದ್ದರೂ ಕಳ್ಳ, ಡಿಸ್ಕ್ ಕದ್ದರೂ ಕಳ್ಳ\n==ಅ==\n* ಅಂಕೆ ಇಲ್ಲದ ಚತುರೆ, ಲಗಾಮು ಇಲ್ಲದ ಕುದುರೆ";
  const out = proverbs([page("ಮಳೆ ಗಾದೆಗಳು", wikitext)], k, []);
  assert.deepEqual(out.map((t) => t.title), ["ಅತಿ ಆಸೆ ಗತಿಗೇಡು", "ಅಂಕೆ ಇಲ್ಲದ ಚತುರೆ, ಲಗಾಮು ಇಲ್ಲದ ಕುದುರೆ"]);
});


test("an author is in the public domain from the 61st January after their death", () => {
  const author = (died: number): Author => ({ ...AUTHORS[0]!, died });
  assert.equal(isPublicDomain(author(1965), 2026), true);
  assert.equal(isPublicDomain(author(1966), 2026), false);
  assert.equal(isPublicDomain(author(1966), 2027), true);
  for (const a of AUTHORS) assert.ok(isPublicDomain(a), a.id);
});

test("the corpus build refuses a text by an author still in copyright", () => {
  const kailasam = AUTHORS.find((a) => a.id === "kailasam")!;
  const poem: Text = { id: "kavanagalu/kailasam/x", kind: "poem", author: "kailasam", title: "ಕವನ", stanzas: [["ಕವನ"]], source: { wiki: "kn.wikisource.org", title: "ಕವನ", revid: 1 } };
  const proverb: Text = { id: "gadegalu/x", kind: "proverb", title: "ಗಾದೆ", stanzas: [["ಗಾದೆ"]], source: { wiki: "kn.wikiquote.org", title: "ಗಾದೆಗಳು", revid: 1 } };
  assert.doesNotThrow(() => assertPublicDomain([poem, proverb]));
  assert.throws(() => assertPublicDomain([poem], kailasam.died + 60), /kailasam is not in the public domain/);
});

test("letters a Nudi conversion split or misdrew are put back", () => {
  const fix = (line: string) => sure(line, "t", []);
  assert.equal(fix("ತೇಗಿದಡೆ ಂಗೈಯಲೆರಗುವುದು"), "ತೇಗಿದಡೆ ಂಗೈಯಲೆರಗುವುದು", "ಂ after a space may begin a word that lost its vowel");
  assert.equal(fix("ಸೂಕ್ಷ ್ಮ ಸತ್ಕಿ ್ರಯಾ"), "ಸೂಕ್ಷ್ಮ ಸತ್ಕಿ್ರಯಾ", "after a vowel sign the subscript could be a lost ಯ, so a checked rule reads it");
  assert.equal(fix("ಸ್ಮ ೃತಿ ಪಾತಕೈ ಃ"), "ಸ್ಮೃತಿ ಪಾತಕೈಃ");
  assert.equal(fix("ತ್ರೆ ೈಜಗ ಅದ್ವೆೈತ"), "ತ್ರೈಜಗ ಅದ್ವೈತ");
  assert.equal(fix("ನಿಷೆ* ಶ್ರೇಷೊ*ೀ ನಿಷೆ*ೈ ಕುಷ*"), "ನಿಷ್ಠೆ ಶ್ರೇಷ್ಠೋ ನಿಷ್ಠೈ ಕುಷ್ಠ");
  assert.equal(fix("ಸತ್ಕ್ರಿೀಯ ಪ್ರಾಪ್ತೆ ೀ"), "ಸತ್ಕ್ರೀಯ ಪ್ರಾಪ್ತೇ");
  assert.equal(fix("ಜ್ಂಗಮ ಇದ್ದರ\u200Dೇ ಕÀಂಠ [Àಅದು] ಗುಹೇಶ್ವರÀ[ನ]"), "ಜಂಗಮ ಇದ್ದರೇ ಕಂಠ [ಅದು] ಗುಹೇಶ್ವರ[ನ]");
  assert.equal(fix("ಕÀಠಪಾವಡ ಪಿÀಠವೇಕೆ"), "ಕÀಠಪಾವಡ ಪಿÀಠವೇಕೆ", "À before a consonant marks a lost glyph");
  assert.equal(fix("ಯಜ್ನ‘ದ ನಿಮ್ಮನುಜ್ನೆ‘ಯಲಿ"), "ಯಜ್ಞದ ನಿಮ್ಮನುಜ್ಞೆಯಲಿ");
  assert.equal(fix("ವರ್ಣರ\u200D್ದ"), "ವರ್ಣರ\u200D್ದ", "a ZWJ before a virama is a valid arkavattu");
});

test("a lost glyph is read only as the letter clean texts attest, and a text that stays unsettled is left out", () => {
  const attested = new Attested(["ಕಂಡಂತಾಯಿತ್ತು ಕಂಡಂತಾಯಿತ್ತು ಆಯಿತ್ತು ಆಯಿತ್ತು ಭಕ್ತಿಯಿಲ್ಲ ಭಕ್ತಿಯಿಲ್ಲ", "ಕೊಳ್ಳದೆ ಕೊಳ್ಳದೆ ಕೊಳ್ಳ", "ಕಾಯ್ದು ಕಾಯ್ದು ಕ್ರೌಂಚ ಕ್ರೌಂಚ", "ಮೀರಿ ಮೀರಿ", "ಜ್ಞಾನ ಅಜ್ಞಾನ ಅಜ್ಞಾನ", "ಕಾಯಿ ಕಾಮಿ ಕಾಯಿ ಕಾಮಿ", "ಚಂದ್ರಮೌಳಿ ಚಂದ್ರಮೌಳಿ", "ಜಂಗಮೇಶ ಜಂಗಮೇಶ", "ಸನ್ನಿಧಿಯಿಂದ ಸನ್ನಿಧಿಯಿಂದ", "ಸತ್ಕ್ರಿಯಾ ಸತ್ಕ್ರಿಯಾ", ...Array(50).fill("ಜಂಗಮವ")], k);
  const fix = (line: string) => checked(line, "t", k, attested, []);
  assert.equal(fix("ಕಂಡಂತಾುತ್ತು ಭಕ್ತಿುಲ್ಲ"), "ಕಂಡಂತಾಯಿತ್ತು ಭಕ್ತಿಯಿಲ್ಲ");
  assert.equal(fix("ಕೊ?್ಳದೆ ಕಾ್ದು ಕೌ್ರಂಚ ವಿೂರಿ"), "ಕೊಳ್ಳದೆ ಕಾಯ್ದು ಕ್ರೌಂಚ ಮೀರಿ");
  assert.equal(fix("ಅಜಾÕನ"), "ಅಜ್ಞಾನ");
  assert.equal(fix("ಅಜಾÕನ ಸ್ಮøತಿ"), null, "ಸ್ಮೃತಿ is not attested here");
  assert.equal(fix("ಕಾುಗೆ"), null, "ಕಾಯಿ and ಕಾಮಿ are both words");
  assert.equal(fix("ವಿವರ್ಜಿತಃ± ಉಮಾ"), null, "± between verses is not ಶ");
  assert.equal(fix("ಜಂಗಮೇ± ತಲ್ಲಿಂಗ"), null, "± at the end of a word is not ಶ, even where ಜಂಗಮೇಶ is a word");
  assert.equal(fix("ಚಂದ್ರವರಿõ್ಞಳಿ"), "ಚಂದ್ರಮೌಳಿ");
  assert.equal(fix("ಸನ್ನಿಧಿ?ುಂದ"), "ಸನ್ನಿಧಿಯಿಂದ", "?ು can be a lost ಯಿ");
  assert.equal(fix(sure("ಸತ್ಕಿ ್ರಯಾ", "t", [])), "ಸತ್ಕ್ರಿಯಾ");
  assert.equal(fix("ಬಗ?ುವ"), null, "a common run (ಗಮವ, from ಜಂಗಮವ) cannot make ಬಗಮವ a word");
  assert.equal(checked("ತಪ್ಪಿ ಬಗ?ುವ", "t", k, new Attested(["ಬಗಳುವ ಬಗಳುವ", ...Array(50).fill("ಜಂಗಮವ")], k), []), "ತಪ್ಪಿ ಬಗಳುವ");
  assert.equal(fix("ಕೊ?್ಳದೆ x"), null, "a line with a Latin letter is not clean");
  assert.equal(checked("ಸಂಗªುದೇವಾ", "t", k, new Attested([...Array(9).fill("ಸಂಗ ಗವು ವುದೇ ದೇವಾ")], k), []), null, "ª and ು may be ಮ");

  const d = (title: string, line: string) => ({ base: "vachanagalu/basavanna", slug: title, kind: "vachana" as const, author: "basavanna", title, stanzas: [[line]], source: { wiki: "kn.wikisource.org", title, revid: 1 } });
  const dropped: { title: string; why: string }[] = [];
  const repairs: Repair[] = [];
  const out = repairTexts([d("ಒಂದು", "ನಿಷೆ* ಆುತ್ತು"), d("ಎರಡು", "ನಿಷೆ* ಕಾುಗೆ")], k, attested, dropped, repairs);
  assert.deepEqual(out.map((t) => t.stanzas[0]![0]), ["ನಿಷ್ಠೆ ಆಯಿತ್ತು"]);
  assert.deepEqual(dropped, [{ title: "ಎರಡು", why: "letters a person must read: ನಿಷ್ಠೆ ಕಾುಗೆ" }]);
  assert.deepEqual(repairs.map((r) => r.title), ["ಒಂದು", "ಒಂದು"], "a left-out text's repairs are not recorded");
});

test("a reading must be attested at least twice and 4 times as well as the next, by words, then runs of 3, then runs of 2", () => {
  const words = (counts: Record<string, number>) => new Attested(Object.entries(counts).flatMap(([w, n]) => Array(n).fill(w)), k);
  assert.equal(pick(["ಕ", "ಗ"], "ಅ", "", words({ ಅಕ: 8, ಅಗ: 2 })), "ಕ");
  assert.equal(pick(["ಕ", "ಗ"], "ಅ", "", words({ ಅಕ: 7, ಅಗ: 2 })), null, "under 4 times as well");
  assert.equal(pick(["ಕ", "ಗ"], "ಅ", "", words({ ಅಕ: 1 })), null, "attested once");
  assert.equal(pick(["ಮ", "ಗ"], "ಸಕ", "", words({ ಕಮಲ: 2 })), "ಮ", "only runs of 2 attest either reading");
});

test("layout marks go, and quotes and brackets are set in pairs", () => {
  assert.equal(marks("ಇಂತೀ_ಗುರು ಖಳನಳಿದು \\"), "ಇಂತೀ ಗುರು ಖಳನಳಿದು");
  assert.equal(marks("\u200D*ತರಗು ಲಡ್ಡಿಗೆ"), "ತರಗು ಲಡ್ಡಿಗೆ");
  assert.equal(marks("- ಟಿ. ಪಿ. ಕೈಲಾಸಂ*"), "- ಟಿ. ಪಿ. ಕೈಲಾಸಂ");
  assert.equal(marks("ಕಾರಣ `ಓಂ ನಮಃಶಿವಾಯ' ಎಂದು ``ಅಸ್ಥಿರ' ಎಂಬ"), "ಕಾರಣ ‘ಓಂ ನಮಃಶಿವಾಯ’ ಎಂದು “ಅಸ್ಥಿರ” ಎಂಬ");
  assert.equal(marks(`'ಕೋ' ಅನ್ನೋದು "ಸುಖಂ" ಎಂದು`), "‘ಕೋ’ ಅನ್ನೋದು “ಸುಖಂ” ಎಂದು");
  assert.equal(marks("ಯತಿಗಳ’ಸುರರ `ವೇದ"), "ಯತಿಗಳಸುರರ ವೇದ");
  assert.equal(marks("`ಹಿತವಾಗದೆ'ಂದೂ"), "ಹಿತವಾಗದೆಂದೂ");
  assert.equal(marks("'ಹಿತವಾಗದೆ'ಂದೂ"), "ಹಿತವಾಗದೆಂದೂ");
  assert.equal(marks("`ಅವನು \"ಬಾ\" ಎಂದ'"), "‘ಅವನು “ಬಾ” ಎಂದ’");
  assert.equal(marks(`"ಅವನು 'ಬಾ' ಎಂದ"`), "“ಅವನು ‘ಬಾ’ ಎಂದ”");
  assert.equal(marks("ಬಾ' ಎಂದ 'ಹೋಗು'"), "ಬಾ ಎಂದ ‘ಹೋಗು’", "a straight quote before a space opens nothing");
  assert.equal(marks("`ಅವನು 'ಬಾ' ಎಂದ'"), "‘ಅವನು ‘ಬಾ’ ಎಂದ’", "a quote inside a quote of its own kind");
  assert.equal(marks("ಅವ'ನು 'ಬಾ' ಎಂದ"), "ಅವನು ‘ಬಾ’ ಎಂದ");
  assert.equal(marks("ನಾಯಿ ಹೆಸರು'ಸಂಪಿಗೆ'ಅಂತ"), "ನಾಯಿ ಹೆಸರು‘ಸಂಪಿಗೆ’ಅಂತ");
  assert.equal(marks("`ಅವನು ಬಾ'ಎಂದ"), "‘ಅವನು ಬಾ’ಎಂದ", "inside a quote, a straight quote after a letter closes it");
  assert.equal(marks("ಶಿವಭಕ್ತ [ಅಲ್ಲ] ನೆರೆವಳು [ಇದು"), "ಶಿವಭಕ್ತ [ಅಲ್ಲ] ನೆರೆವಳು ಇದು");
  assert.equal(plain("ಎಂಬ ``ವಿಯೋಗೇ ಮರಣಂ'' ಎಂದು '''ದಪ್ಪ'''"), "ಎಂಬ “ವಿಯೋಗೇ ಮರಣಂ” ಎಂದು ದಪ್ಪ");
});

test("the corpus build refuses a text with a malformed akshara or a layout mark", () => {
  const t = (line: string) => ({ id: "vachanagalu/basavanna/x", kind: "vachana" as const, author: "basavanna", title: "ಕ", stanzas: [[line]], source: { wiki: "kn.wikisource.org", title: "ಕ", revid: 1 } }) as Text;
  assert.doesNotThrow(() => assertWellFormed([t("ಕಳಬೇಡ ಕೊಲಬೇಡ [ಅಲ್ಲ] ‘ಓಂ’ ಕರ್ಣರ\u200D್ದ")], k));
  for (const bad of ["ಕಂಡಂತಾುತ್ತು", "ಮಡಕೆ? ೆಸುಟ್ಟ", "ಪೂಜಕಃ ೀ ಶ್ವಾನ", "ನಿಷೆ*", "ಇಂತೀ_ಗುರು", "`ಓಂ", "ಜಾÕನ"]) assert.throws(() => assertWellFormed([t(bad)], k), /broken letters or marks/, bad);
});

test("a sandhi is a duplicate only when its verses repeat another's", () => {
  const s = (title: string, line: string) => ({ base: "kumaravyasa-bharata/adi-parva", slug: title, kind: "sandhi" as const, author: "kumaravyasa", title, stanzas: [], verses: [{ n: 1, lines: [line] }], source: { wiki: "kn.wikisource.org", title, revid: 1 } });
  assert.equal(dedupe([s("1", "ಶ್ರೀ ವನಿತೆಯರಸನೆ"), s("2", "ಕೇಳು ಜನಮೇಜಯ")], []).length, 2);
});

test("every text in the data is clean, credited and unique", () => {
  const ids = new Set<string>();
  for (const t of TEXTS) {
    assert.ok(!ids.has(t.id), t.id);
    ids.add(t.id);
    assert.ok(t.source.revid > 0 && t.source.title, t.id);
    const words = [t.title, ...t.stanzas.flat(), ...(t.verses ?? []).flatMap((v) => v.lines)].join("\n");
    assert.doesNotMatch(words, /[A-Za-z=♠♣♥♦❖✦—<>{}_`*\\'"]|ದೊಡ್ಡ ಪಠ್ಯ|ಶಿರೋಲೇಖ|[ಀ-೿]0|0[ಀ-೿]/, t.id);
    for (const line of words.split("\n")) assert.ok(isClean(line, k), `${t.id} has broken letters: ${line}`);
    if (t.kind === "proverb") assert.doesNotMatch(words, /[()]/, `${t.id} keeps a gloss`);
    assert.doesNotMatch(words, /[ಕ-ಹಾ-್]೦/u, `${t.id} has ೦ for ಂ`);
    if (t.kind === "vachana") assert.doesNotMatch(words, /^[0-9೦-೯]|[0-9೦-೯][.।॥|]*$/, `${t.id} keeps an edition number`);
    if (t.verses) assert.doesNotMatch(words, /[0-9೦-೯]/, `${t.id} keeps a verse number`);
    if (t.kind === "pada" || t.kind === "tatvapada") assert.doesNotMatch(words.replace(/(?<![|॥/])\|[0-9೦-೯]+\|(?![|॥/])/g, ""), /[0-9೦-೯]/, `${t.id} keeps a stanza number`);
  }
});

test("every library page has a path of its own, and list pages never take a text's path", () => {
  const paths = new Set<string>([HUB]);
  for (const shelf of SHELVES) {
    for (const { path } of shelfRoutes(shelf)) {
      assert.ok(!paths.has(path), path);
      paths.add(path);
      assert.ok(isLibraryPath(path), path);
    }
  }
  assert.equal(paths.size, 1 + SHELVES.reduce((n, s) => n + shelfRoutes(s).length, 0));
  assert.ok(TEXTS.every((t) => !/\/\d+$/.test(t.id) || t.id.startsWith("kumaravyasa-bharata/")));
  assert.ok(!isLibraryPath("/editor/") && !isLibraryPath("/literature-x/"));
});

test("list pages hold 100 texts and link to their neighbors", () => {
  const gade = SHELVES.find((s) => s.id === "gadegalu")!;
  const routes = shelfRoutes(gade);
  const lists = routes.filter((r) => r.route.type === "shelf");
  assert.equal(lists[0]!.path, "/gadegalu/");
  assert.equal(lists[1]!.path, "/gadegalu/2/");
  assert.ok(lists.every((r) => r.route.type === "shelf" && r.route.items.length <= PER_PAGE));
  const texts = routes.flatMap((r) => (r.route.type === "text" ? [r.route] : []));
  assert.equal(texts[0]!.prev, undefined);
  assert.equal(texts[1]!.prev?.id, texts[0]!.text.id);
  assert.equal(texts[0]!.next?.id, texts[1]!.text.id);
});

test("titles and descriptions are unique, and descriptions are 70 to 160 characters", () => {
  const seg = new Intl.Segmenter("kn", { granularity: "grapheme" });
  const len = (s: string) => [...seg.segment(s)].length;
  const titles = new Set<string>();
  const descriptions = new Set<string>();
  for (const shelf of SHELVES) {
    for (const { path, route } of shelfRoutes(shelf)) {
      const meta = routeMeta(route);
      assert.ok(len(meta.description) >= 70 && len(meta.description) <= 160, `${path}: ${meta.description}`);
      assert.ok(!titles.has(meta.title), `${path}: ${meta.title}`);
      assert.ok(!descriptions.has(meta.description), `${path}: ${meta.description}`);
      titles.add(meta.title);
      descriptions.add(meta.description);
    }
  }
});

test("a text that starts like another is numbered in its heading and description", () => {
  const base: Text = { id: "vachanagalu/basavanna/kalabeda", kind: "vachana", author: "basavanna", title: "ಕಳಬೇಡ", stanzas: [["ಕಳಬೇಡ ಕೊಲಬೇಡ"]], source: { wiki: "kn.wikisource.org", title: "ಕಳಬೇಡ", revid: 1 } };
  const again = { ...base, id: `${base.id}-2` };
  assert.equal(heading(base), "ಕಳಬೇಡ");
  assert.equal(heading(again), "ಕಳಬೇಡ (2)");
  assert.notEqual(textMeta(base).description, textMeta(again).description);
  assert.equal(clip("ಒಂದು ಎರಡು ಮೂರು ನಾಲ್ಕು", 10), "ಒಂದು ಎರಡು…");
});

test("the library is listed, all but the held proverb shelf, in the sitemap, llms.txt and the fingerprints", () => {
  assert.equal(INDEXED, true);
  assert.equal(isUnlisted("/vachanagalu/basavanna/"), false);
  for (const shelf of SHELVES.filter((s) => s.id !== "gadegalu")) for (const { path } of shelfRoutes(shelf)) assert.equal(isUnlisted(path), false, path);
  assert.equal(isUnlisted("/gadegalu/"), true);
  assert.equal(isUnlisted(HUB), false);
  assert.equal(isLibraryPath(HUB), true);
  assert.equal(isLibraryPath("/editor/"), false);
});

test("once indexed, a held shelf stays unlisted, lists and all, and a lists-only shelf lists only its list pages", () => {
  const proverbs = SHELVES.find((s) => s.id === "gadegalu")!;
  assert.ok(proverbs.held && proverbs.listsOnly, "the proverbs wait for a reading, and a proverb is too short for a page in search");
  assert.ok(SHELVES.every((s) => !s.listsOnly || !s.byAuthor), "lists-only reads list pages by their path, which only a shelf of texts has");
  assert.equal(isUnlisted(HUB, true), false);
  assert.equal(isUnlisted("/vachanagalu/", true), false);
  assert.equal(isUnlisted("/vachanagalu/basavanna/2/", true), false);
  assert.equal(isUnlisted("/kumaravyasa-bharata/adi-parva/1/", true), false);
  assert.equal(isUnlisted("/gadegalu/", true), true);
  assert.equal(isUnlisted("/gadegalu/3/", true), true);
  const reviewed = SHELVES.map((s) => (s === proverbs ? { ...s, held: undefined } : s));
  assert.equal(isUnlisted("/gadegalu/", true, reviewed), false);
  assert.equal(isUnlisted("/gadegalu/3/", true, reviewed), false);
  assert.equal(isUnlisted("/gadegalu/kalla-bamdu/", true, reviewed), true);
  assert.equal(isUnlisted("/editor/", true, reviewed), false);
  assert.equal(isUnlisted("/gadegalu", false), true, "a path without its last slash");
  assert.equal(isUnlisted("/gadegalu/kalla-bamdu", true, reviewed), true);
  for (const { path, route } of shelfRoutes(proverbs)) assert.equal(isUnlisted(path, true, reviewed), route.type === "text", path);
  for (const { path } of shelfRoutes(SHELVES.find((s) => s.id === "kumaravyasa-bharata")!)) assert.equal(isUnlisted(path, true), false, path);
});

test("the layout sample covers the hub, every shelf, a long author list and each kind of text page, in at most 30 pages", () => {
  const sample = layoutSample();
  assert.ok(sample.includes(HUB));
  for (const shelf of SHELVES) assert.ok(sample.includes(`/${shelf.id}/`), shelf.id);
  assert.ok(sample.some((p) => p.startsWith("/kumaravyasa-bharata/") && /\/\d+\/$/.test(p)));
  assert.ok(sample.some((p) => /^\/vachanagalu\/[a-z-]+\/\d+\/$/.test(p)), "the last page of a long author list");
  assert.ok(sample.length <= 30, `${sample.length} pages`);
});

test("index gaps round-trip and files are named by key prefix", () => {
  assert.deepEqual(gaps([3, 7, 8, 20]), [3, 4, 1, 12]);
  assert.deepEqual(ungaps(gaps([3, 7, 8, 20])), [3, 7, 8, 20]);
  assert.equal(keyFile("ಬಸವಣ್ಣ"), "k-0cac-0cb8");
  assert.equal(soundFile("basavana"), "s-bas");
  assert.equal(soundFile(""), "s-_");
});

const MINI: Text[] = [
  { id: "vachanagalu/basavanna/kalabeda", kind: "vachana", author: "basavanna", title: "ಕಳಬೇಡ ಕೊಲಬೇಡ", stanzas: [["ಕಳಬೇಡ ಕೊಲಬೇಡ, ನೀರು ಕುಡಿಯಲು ಬೇಡ, ಕೂಡಲಸಂಗಮದೇವಾ."]], source: { wiki: "kn.wikisource.org", title: "ಕಳಬೇಡ", revid: 1 } },
  { id: "vachanagalu/akka-mahadevi/vanavella", kind: "vachana", author: "akka-mahadevi", title: "ವನವೆಲ್ಲ ನೀವೆ", stanzas: [["ವನವೆಲ್ಲ ನೀವೆ, ನೀರಿನ ಮೇಲೆ ನೀವೆ, ಚೆನ್ನಮಲ್ಲಿಕಾರ್ಜುನಾ."]], source: { wiki: "kn.wikisource.org", title: "ವನ", revid: 2 } },
  { id: "gadegalu/male-banda", kind: "proverb", title: "ಮಳೆ ಬಂದರೆ ಕೆರೆ ತುಂಬೀತು", stanzas: [["ಮಳೆ ಬಂದರೆ ಕೆರೆ ತುಂಬೀತು."]], source: { wiki: "kn.wikiquote.org", title: "ಮಳೆ ಗಾದೆಗಳು", revid: 3 } },
];
const files = indexFiles(MINI);
const load = async (name: string) => files.get(name) ?? null;
const analyzer = nodeAnalyzer();
const found = async (q: string) => (await search(q, analyzer, load)).hits.map((h) => h.doc[0]);

test("search finds a word in Kannada, in English letters, and in its other forms", async () => {
  assert.deepEqual(await found("ನೀರು"), ["vachanagalu/basavanna/kalabeda", "vachanagalu/akka-mahadevi/vanavella"]);
  assert.deepEqual(await found("neeru"), await found("ನೀರು"));
  assert.deepEqual(await found("ಮಳೆ"), ["gadegalu/male-banda"]);
  assert.deepEqual(await found("male"), ["gadegalu/male-banda"]);
  assert.deepEqual(await found("kudala sangama deva"), ["vachanagalu/basavanna/kalabeda"]);
});

test("a long word also finds the longer words it starts, in Kannada and in English letters", async () => {
  assert.deepEqual(await found("ಕೂಡಲಸಂಗಮ"), ["vachanagalu/basavanna/kalabeda"]);
  assert.deepEqual(await found("kudala sangama"), ["vachanagalu/basavanna/kalabeda"]);
  assert.deepEqual(await found("ಚೆನ್ನಮಲ್ಲಿ"), ["vachanagalu/akka-mahadevi/vanavella"]);
  assert.deepEqual(await found("ನೀ"), []);
});

test("every word of a query must match, unless no text has them all", async () => {
  assert.deepEqual(await found("ನೀರು ಕಳಬೇಡ"), ["vachanagalu/basavanna/kalabeda"]);
  assert.deepEqual(await found("ನೀರು ಬೆಂಕಿ"), ["vachanagalu/basavanna/kalabeda", "vachanagalu/akka-mahadevi/vanavella"]);
});

test("author and shelf names filter the results and are not searched as words", async () => {
  const r = await search("akka mahadevi neeru", analyzer, load);
  assert.deepEqual(r.authors.map((a) => a.id), ["akka-mahadevi"]);
  assert.deepEqual(r.hits.map((h) => h.doc[0]), ["vachanagalu/akka-mahadevi/vanavella"]);
  const g = await search("kannada gadegalu", analyzer, load);
  assert.deepEqual(g.shelves.map((s) => s.id), ["gadegalu"]);
  assert.equal(g.total, 0);
  assert.deepEqual(await found("ವಚನ ನೀರು"), ["vachanagalu/basavanna/kalabeda", "vachanagalu/akka-mahadevi/vanavella"]);
});

test("the index lists each text once per key and maps sounds to keys", () => {
  const index = buildIndex([{ id: "a", heading: "ಒಂದು", body: "ನೀರು ನೀರು ನೀರಿನ" }], [], analyzer);
  const keys = [...index.keys.values()].reduce((a, b) => ({ ...a, ...b }), {});
  assert.deepEqual(keys["ನೀರ್"], [0]);
  const sounds = [...index.sounds.values()].reduce((a, b) => ({ ...a, ...b }), {});
  assert.ok(sounds[analyzer.sound("ನೀರು")]?.includes("ನೀರ್"));
});

test("words in English letters also match the compound they make", async () => {
  const texts: Text[] = [
    { ...MINI[0]!, id: "vachanagalu/basavanna/apart", stanzas: [["ಕೂಡಲ ಸಂಗಮದ ಹೊಳೆಯಲ್ಲಿ ಮಿಂದು ಬಂದೆ."]] },
    { ...MINI[0]!, id: "vachanagalu/basavanna/joined", stanzas: [["ಕರಗಿಸಿ ಎರೆದು ಕೂಡಲಸಂಗಮದೇವಾ."]] },
  ];
  const own = indexFiles(texts);
  const r = await search("kudala sangama", analyzer, async (name) => own.get(name) ?? null);
  assert.deepEqual(r.hits.map((h) => h.doc[0]).sort(), ["vachanagalu/basavanna/apart", "vachanagalu/basavanna/joined"]);
});

const fixture = (id: string, author: string | undefined, title: string, body: string): Text => ({
  id,
  kind: author ? "vachana" : "proverb",
  ...(author ? { author } : {}),
  title,
  stanzas: [[body]],
  source: { wiki: "kn.wikisource.org", title, revid: 1 },
});

test("every match is ranked before the list is cut, so Show more only adds to it", async () => {
  const texts = [1, 2, 3, 4, 5, 6].map((n) => fixture(`vachanagalu/basavanna/t${n}`, "basavanna", n === 6 ? "ಹಾವು ಬಂತು" : `ಒಂದು ಮಾತು ${n}`, "ಹಾವು ಹರಿಯಿತು ಮನೆಯಲ್ಲಿ."));
  const own = indexFiles(texts);
  const get = async (name: string) => own.get(name) ?? null;
  const first = await search("ಹಾವು", analyzer, get, 1);
  assert.equal(first.hits[0]!.doc[0], "vachanagalu/basavanna/t6");
  const all = await search("ಹಾವು", analyzer, get, 30);
  assert.deepEqual(all.hits.slice(0, 1).map((h) => h.doc[0]), first.hits.map((h) => h.doc[0]));
  assert.equal(all.total, 6);
});

test("an author filter keeps the texts with most words when that author has none with all", async () => {
  const texts = [fixture("vachanagalu/basavanna/a", "basavanna", "ನೀರು ಬೆಂಕಿ", "ನೀರು ಬೆಂಕಿ ಒಂದಾಗಿ."), fixture("vachanagalu/akka-mahadevi/b", "akka-mahadevi", "ನೀರು ಹರಿಯಿತು", "ನೀರು ಹರಿಯಿತು ವನದಲ್ಲಿ.")];
  const own = indexFiles(texts);
  const r = await search("akka mahadevi ನೀರು ಬೆಂಕಿ", analyzer, async (name) => own.get(name) ?? null);
  assert.deepEqual(r.hits.map((h) => h.doc[0]), ["vachanagalu/akka-mahadevi/b"]);
});

test("an author card links the author's page, or the shelf when it has no author pages", () => {
  const texts = [fixture("vachanagalu/basavanna/a", "basavanna", "ನೀರು", "ನೀರು ಹರಿಯಿತು."), { ...fixture("kumaravyasa-bharata/adi-parva/1", "kumaravyasa", "ಆದಿಪರ್ವ", "ಕೇಳು ಜನಮೇಜಯ"), kind: "sandhi" as const }];
  const meta = indexFiles(texts).get("meta") as { authors: { id: string; path: string }[] };
  const path = (id: string) => meta.authors.find((a) => a.id === id)?.path;
  assert.equal(path("basavanna"), "/vachanagalu/basavanna/");
  assert.equal(path("kumaravyasa"), "/kumaravyasa-bharata/");
});

test("an author on 2 shelves links the first and counts the texts on both", () => {
  const texts = [fixture("vachanagalu/basavanna/a", "basavanna", "ನೀರು", "ನೀರು ಹರಿಯಿತು."), { ...fixture("dasara-padagalu/basavanna/b", "basavanna", "ಹಾಡು", "ಹಾಡು ಹಾಡಿದ."), kind: "pada" as const }];
  const meta = indexFiles(texts).get("meta") as { authors: { id: string; path: string; count: number }[] };
  const basavanna = meta.authors.find((a) => a.id === "basavanna")!;
  assert.equal(basavanna.count, 2);
  assert.equal(basavanna.path, "/vachanagalu/basavanna/");
});

test("search asks only for index files that exist", async () => {
  const asked: string[] = [];
  const meta = files.get("meta") as { files: string[] };
  await search("ಝಝಝಝ zzzz ನೀರು", analyzer, async (name) => (asked.push(name), files.get(name) ?? null));
  const missing = asked.filter((n) => /^[ks]-/.test(n) && !meta.files.includes(n));
  assert.deepEqual(missing, []);
  assert.ok(asked.some((n) => n.startsWith("k-")));
});

test("search fetches the files it needs at once, not 1 after another", async () => {
  const most = { k: 0, d: 0 };
  const open = { k: 0, d: 0 };
  const slow = async (name: string) => {
    const kind = name.startsWith("d-") ? "d" : name.startsWith("k-") ? "k" : null;
    if (kind) most[kind] = Math.max(most[kind], ++open[kind]);
    await new Promise((r) => setTimeout(r, 1));
    if (kind) open[kind]--;
    return null;
  };
  const many: Text[] = Array.from({ length: 2 * CHUNK + 1 }, (_, i) => ({ ...MINI[0]!, id: `vachanagalu/basavanna/${i}` }));
  const big = indexFiles(many);
  const slowBig = async (name: string) => (await slow(name), big.get(name) ?? null);
  const { total } = await search("ಕೂಡಲಸಂಗಮ", analyzer, slowBig);
  assert.equal(total, many.length);
  assert.equal(most.d, 3, "all 3 chunks of texts at once");
  assert.ok(most.k > 1, "the key files at once");
});

test("the index is named by a fingerprint of its content", () => {
  const { version, files: named } = searchIndex();
  assert.match(version, /^[0-9a-f]{10}$/);
  assert.equal(version, indexVersion(indexFiles()));
  assert.equal(indexVersion(indexFiles(MINI)), indexVersion(indexFiles(MINI)));
  assert.notEqual(indexVersion(indexFiles(MINI)), indexVersion(indexFiles(MINI.slice(1))));
  assert.ok(named.has("meta"));
  const hub = readFileSync(new URL("../src/pages/literature/index.astro", import.meta.url), "utf8");
  assert.match(hub, /data-index=\{version\}/);
  assert.match(readFileSync(new URL("../src/literature/search-ui.ts", import.meta.url), "utf8"), /dataset\.index\}-\$\{name\}/);
});

test("a range is marked once when 2 tokens share it", () => {
  assert.deepEqual(markRanges(["ನೀರ್", "ನೀರ್", "ಬೆಂಕಿ"], [0, 4, 0, 4, 5, 10], new Set(["ನೀರ್", "ಬೆಂಕಿ"])), [[0, 4], [5, 10]]);
  assert.deepEqual(markRanges(["ನೀರ್"], [0, 4], new Set()), []);
});

test("a share link carries a short text whole, a long one clipped, and a sandhi by its name", () => {
  const short = fixture("vachanagalu/basavanna/a", "basavanna", "ಕಳಬೇಡ", "ಕಳಬೇಡ ಕೊಲಬೇಡ.");
  assert.equal(shareText(short), "ಕಳಬೇಡ ಕೊಲಬೇಡ.");
  assert.equal(shareText({ ...short, music: "ರಾಗ ಮೋಹನ, ತಾಳ ಅಟ್ಟ" }), "ರಾಗ ಮೋಹನ, ತಾಳ ಅಟ್ಟ\n\nಕಳಬೇಡ ಕೊಲಬೇಡ.");
  const seg = new Intl.Segmenter("kn", { granularity: "grapheme" });
  for (const t of TEXTS) assert.ok([...seg.segment(shareText(t))].length <= SHARE_MAX, t.id);
  const sandhi = TEXTS.find((t) => t.verses)!;
  assert.equal(shareText(sandhi), `${heading(sandhi)}\nKumaravyasa's sandhi`);
});

test("a text page's JSON-LD names the text, its author, source and license, and its trail ends at the page", () => {
  const url = (p: string) => new URL(p.slice(1), "https://example.org/kannada/").href;
  const trail = [{ name: "Home", path: "/" }, { name: "Literature", path: HUB }, { name: "Vachanas", path: "/vachanagalu/" }, { name: "ಕಳಬೇಡ", lang: "kn" as const }];
  const source = "https://kn.wikisource.org/w/index.php?oldid=299471";
  const graph = libraryJsonLd({ path: "/vachanagalu/basavanna/kalabeda/", title: "t", description: "d", trail, work: { name: "ಕಳಬೇಡ", author: "Basavanna", source } }, url)["@graph"] as Record<string, any>[];
  const node = (type: string) => graph.find((n) => n["@type"] === type)!;
  assert.equal(node("WebPage").mainEntity["@id"], node("CreativeWork")["@id"]);
  assert.deepEqual([node("CreativeWork").author.name, node("CreativeWork").isBasedOn, node("CreativeWork").inLanguage], ["Basavanna", source, "kn"]);
  assert.match(node("CreativeWork").license, /by-sa\/4\.0/);
  const items = node("BreadcrumbList").itemListElement;
  assert.deepEqual(items.map((i: any) => i.position), [1, 2, 3, 4]);
  assert.deepEqual([items[0].item, items.at(-1).item], ["https://example.org/kannada/", "https://example.org/kannada/vachanagalu/basavanna/kalabeda/"]);
  const proverbGraph = libraryJsonLd({ path: "/gadegalu/x/", title: "t", description: "d", trail, work: { name: "x", source } }, url)["@graph"] as Record<string, any>[];
  assert.equal(proverbGraph.find((n) => n["@type"] === "CreativeWork")!.author, undefined, "a proverb has no author");
  const shelf = libraryJsonLd({ path: "/vachanagalu/", title: "t", description: "d", trail: trail.slice(0, 3) }, url)["@graph"] as Record<string, any>[];
  assert.deepEqual(shelf.map((n) => n["@type"]), ["CollectionPage", "BreadcrumbList"]);
});

test("a vachana whose heading is not its text's takes its title from its opening words", () => {
  const out = vachanas([page("ಎಲ್ಲರ ಪ್ರಾಣಲಿಂಗ ಒಂದೆ ಕಂಡಯ್ಯಾ", "{{PoemHeader\n|Author=ಬಸವಣ್ಣ\n|Pages=ಎರದೆಲೆಯಂತೆ ಒಳಗೊಂದು ಹೊರಗೊಂದಾದಡೆ ಮೆಚ್ಚುವನೆ, ಕೂಡಲಸಂಗಮದೇವಾ.\n}}")], k, []);
  assert.equal(out[0]!.title, "ಎರದೆಲೆಯಂತೆ ಒಳಗೊಂದು ಹೊರಗೊಂದಾದಡೆ");
  assert.equal(out[0]!.slug, "eradeleyamte-olagomdu-horagomdadade");
  const kept = vachanas([page("ಕಳಬೇಡ ಕೊಲಬೇಡ", "{{PoemHeader\n|Author=ಬಸವಣ್ಣ\n|Pages=ಕಳಬೇಡ, ಕೊಲಬೇಡ, ಹುಸಿಯ ನುಡಿಯಲು ಬೇಡ, ಕೂಡಲಸಂಗಮದೇವಾ.\n}}")], k, []);
  assert.equal(kept[0]!.title, "ಕಳಬೇಡ ಕೊಲಬೇಡ", "a heading made of the text's words stays");
});

test("a page with another vachana's heading and that vachana's text is left out as a copy", () => {
  const text = "ಆರತವಡಗಿತ್ತೆನ್ನ, ಬಯಕೆ ಸಮನಿಸಿತ್ತೆನ್ನ, ಸಂಕಲ್ಪ ಸಮನಿಸಿತ್ತೆನ್ನ, ಕೂಡಲಸಂಗಮದೇವಾ.";
  const dropped: { title: string; why: string }[] = [];
  const out = vachanas([page("ಆರತವಡಗಿತ್ತೆನ್ನ", `{{PoemHeader\n|Author=ಬಸವಣ್ಣ\n|Pages=${text.replace("ಆ", "ಅ")}\n}}`), page("ಆದಿಯಲಾಗಲಿ", `{{PoemHeader\n|Author=ಬಸವಣ್ಣ\n|Pages=${text}\n}}`)], k, dropped);
  assert.deepEqual(out.map((t) => t.source.title), ["ಆರತವಡಗಿತ್ತೆನ್ನ"]);
  assert.match(dropped[0]!.why, /over the text of ಆರತವಡಗಿತ್ತೆನ್ನ/);
});

test("a ? between 2 Kannada letters is a lost letter, read as clean texts attest it, and the address follows the title", () => {
  const attested = new Attested(["ಒಡಲೊಳಗೆ ಒಡಲೊಳಗೆ ಕೊಳಲಾಗದು ಕೊಳಲಾಗದು", ...Array(50).fill("ಜಂಗಮವ")], k);
  const fix = (line: string) => checked(line, "t", k, attested, []);
  assert.equal(isClean("ಒಡಲೊ?ಗೆ", k), false, "the ? makes the line suspect");
  assert.equal(fix("ಒಡಲೊ?ಗೆ ಕೊ?ಲಾಗದು"), "ಒಡಲೊಳಗೆ ಕೊಳಲಾಗದು");
  assert.equal(fix("ಸೀತಾ?ಮಂ"), null, "a reading clean texts do not settle holds the text");
  assert.equal(sure("ವಿರಕ್ತನೆ?ಅಲ್ಲ.", "t", []), "ವಿರಕ್ತನೆ? ಅಲ್ಲ.", "a ? before a vowel letter is a question missing its space");
  const d = { base: "vachanagalu/chennabasavanna", slug: slugify("ಈರೇಳುಭುವನವನು ಒಡಲೊ?ಗೆ ಇಂಬಿಟ್ಟುಕೊಂಡು", k), kind: "vachana" as const, author: "chennabasavanna", title: "ಈರೇಳುಭುವನವನು ಒಡಲೊ?ಗೆ ಇಂಬಿಟ್ಟುಕೊಂಡು", stanzas: [["ಈರೇಳುಭುವನವನು ಒಡಲೊ?ಗೆ ಇಂಬಿಟ್ಟುಕೊಂಡು ಇದ್ದ"]], source: { wiki: "kn.wikisource.org", title: "t", revid: 1 } };
  const [out] = repairTexts([d], k, new Attested(["ಈರೇಳುಭುವನವನು ಈರೇಳುಭುವನವನು ಒಡಲೊಳಗೆ ಒಡಲೊಳಗೆ ಇಂಬಿಟ್ಟುಕೊಂಡು ಇಂಬಿಟ್ಟುಕೊಂಡು"], k), [], []);
  assert.equal(out!.title, "ಈರೇಳುಭುವನವನು ಒಡಲೊಳಗೆ ಇಂಬಿಟ್ಟುಕೊಂಡು");
  assert.equal(out!.slug, "irelubhuvanavanu-odalolage-imbittukomdu");
  const cut = { ...d, slug: slugify("ದ್ವೈತಿಯಲ್ಲ ಅದ್ವೆ", k), title: "ದ್ವೈತಿಯಲ್ಲ ಅದ್ವೆ", stanzas: [["ದ್ವೈತಿಯಲ್ಲ ಅದ್ವೈತಿಯಲ್ಲ ಕಾಣಿಭೋ ಶರಣ. ದ್ವೈತಾದ್ವೈತವೆಂಬ ಉಭಯ ಕಲ್ಪನೆಯನಳಿದುಳಿದ"]] };
  const [whole] = repairTexts([cut], k, new Attested([], k), [], []);
  assert.equal(whole!.title, "ದ್ವೈತಿಯಲ್ಲ ಅದ್ವೈತಿಯಲ್ಲ ಕಾಣಿಭೋ", "a heading cut short in the source gives way to the opening words");
  assert.equal(whole!.slug, "dvaitiyalla-advaitiyalla-kanibho");
});

test("a word ending in ಗ? is a question when the word is known, a plural ending in ಳ when the readings settle, and held otherwise", () => {
  const attested = new Attested(["ಲಿಂಗ ಲಿಂಗ ಪುರಾಣಂಗಳ ಪುರಾಣಂಗಳ ಪುರಾಣಂಗಳ", ...Array(50).fill("ಜಂಗಮವ")], k);
  const repairs: Repair[] = [];
  assert.equal(plural("ಇದೇ ಲಿಂಗ?", "t", attested, repairs), "ಇದೇ ಲಿಂಗ?");
  assert.equal(plural("ಪುರಾಣಂಗ? ಓದಿ", "t", attested, repairs), "ಪುರಾಣಂಗಳ ಓದಿ");
  assert.deepEqual(repairs.map((r) => r.rule), ["plural ending as ?"]);
  assert.equal(plural("ನರಜೀವಿಗ? ಏನು", "t", attested, repairs), null);
  assert.equal(new Attested(["ಪುರಾಣಂಗ? ಪುರಾಣಂಗ?"], k).word("ಪುರಾಣಂಗ"), 0, "a word with a lost ending does not attest itself as a question");
});

test("ra after its cluster and dha as da and tha are repaired only where the corrected word is known", () => {
  const known = (w: string) => ["ಊರ್ಧ್ವ", "ಮರ್ತ್ಯ", "ವಿಧಿ", "ದಾರಿದ್ರ್ಯ"].includes(w);
  const repairs: Repair[] = [];
  const unsettled: Repair[] = [];
  assert.equal(knownOnly("ಊಧ್ರ್ವ ಮತ್ರ್ಯ ವಿದ್ಥಿ", "t", known, repairs, unsettled), "ಊರ್ಧ್ವ ಮರ್ತ್ಯ ವಿಧಿ");
  assert.deepEqual(repairs.map((r) => r.rule), ["ra moved after its cluster", "ra moved after its cluster", "dha as da and tha"]);
  assert.equal(knownOnly("ಸಾಮಥ್ರ್ಯವಿಲ್ಲದೆ", "t", known, repairs, unsettled), "ಸಾಮಥ್ರ್ಯವಿಲ್ಲದೆ", "an unknown word stays");
  assert.deepEqual(unsettled.map((r) => r.to), ["ಸಾಮರ್ಥ್ಯವಿಲ್ಲದೆ"], "and is listed for a reader");
  assert.equal(knownOnly("ದಾರಿದ್ರ್ಯ", "t", known, repairs, unsettled), "ದಾರಿದ್ರ್ಯ", "a known word is not changed");
  assert.equal(unsettled.length, 1, "nor listed");
  assert.equal(knownOnly("ಊಧ್ರ್ವನೊಬ್ಬ", "t", known, repairs, unsettled), "ಊರ್ಧ್ವನೊಬ್ಬ", "a known stem past the change is enough");
  assert.equal(knownOnly("ಮತ್ರ್ಯ", "t", (w) => w === "ಮ" || w === "ಮತ್ರ್ಯ", repairs, unsettled), "ಮತ್ರ್ಯ", "a stem that stops before the change is not");
  assert.deepEqual([...wordList("# words\nಊರ್ಧ್ವ\t12\nವಿಧಿ\t9\n")], ["ಊರ್ಧ್ವ", "ವಿಧಿ"]);
});

test("slashes around a refrain cue become bars, a slash ending a half line goes, and a vachana keeps none", () => {
  assert.equal(slashes("ತೊರೆದು ಜೀವಿಸಬಹುದೆ ಹರಿ ನಿನ್ನ ಚರಣಗಳ /ಪ/"), "ತೊರೆದು ಜೀವಿಸಬಹುದೆ ಹರಿ ನಿನ್ನ ಚರಣಗಳ||ಪ||");
  assert.equal(slashes("ಬರಿದೆ ಮಾತೆಗಿನ್ನು ಅರಿತು ಪೆಳುವೆನಯ್ಯಾ /ಅ.ಪ/"), "ಬರಿದೆ ಮಾತೆಗಿನ್ನು ಅರಿತು ಪೆಳುವೆನಯ್ಯಾ||ಅ.ಪ||");
  assert.equal(slashes("ದಾಯಾದಿ ಬಂಧುಗಳ ಬಿಡಲು ಬಹುದು/"), "ದಾಯಾದಿ ಬಂಧುಗಳ ಬಿಡಲು ಬಹುದು");
  assert.equal(vachanaText("ಆದಿಯೆ ಲಿಂಗವು/; ಅನಾದಿಯೇ ಜಂಗಮವು."), "ಆದಿಯೆ ಲಿಂಗವು; ಅನಾದಿಯೇ ಜಂಗಮವು.");
  assert.equal(proverb("ಇದ್ದಿಯ ಮುಳುಗಿದವನಿಗೆ ಚಳಿಯೇನು?ಮಳೆಯೇನು"), "ಇದ್ದಿಯ ಮುಳುಗಿದವನಿಗೆ ಚಳಿಯೇನು? ಮಳೆಯೇನು", "a typed proverb's ? is a question");
});

test("a text that left its address points to where it went: its new address, a near copy, or the list it was on", () => {
  const t = (id: string, source: string, line: string): Text => ({ id, kind: "vachana", author: "basavanna", title: source, stanzas: [[line]], source: { wiki: "kn.wikisource.org", title: source, revid: 1 } });
  const p = (id: string, ...lines: string[]): Text => ({ id, kind: "proverb", title: lines[0]!, stanzas: [lines], source: { wiki: "kn.wikiquote.org", title: "ಗಾದೆಗಳು", revid: 1 } });
  const previous = [
    t("vachanagalu/basavanna/matryaloka", "ಮತ್ರ್ಯಲೋಕ", "ಮತ್ರ್ಯಲೋಕವೆಂಬುದು ಕರ್ತಾರನ ಕಮ್ಮಟವಯ್ಯಾ"),
    t("vachanagalu/basavanna/adiyalagali", "ಆದಿಯಲಾಗಲಿ", "ಆರತವಡಗಿತ್ತೆನ್ನ ಬಯಕೆ ಸಮನಿಸಿತ್ತೆನ್ನ ಸಂಕಲ್ಪ"),
    t("vachanagalu/basavanna/held", "ಹಿಡಿದ", "ಓದಬೇಕಾದ ಅಕ್ಷರಗಳು"),
    t("vachanagalu/basavanna/stays", "ಇರುವ", "ಇರುವುದು ಇಲ್ಲೇ"),
    t("vachanagalu/basavanna/refrain-old", "ಎರಡನೆಯ", "ಕೂಡಲಸಂಗಮದೇವಾ ನೀನೇ ಗತಿ ನೀನೇ ಮತಿ"),
    p("gadegalu/tanage-illadava-pararige-mamdige-enu", "ತನಗೇ ಇಲ್ಲದವ ಪರರಿಗೆ/ಮಂದಿಗೆ ಏನು ಕೊಟ್ಟಾನು"),
  ];
  const next = [
    t("vachanagalu/basavanna/refrain-other", "ಮೊದಲನೆಯ", "ಕೂಡಲಸಂಗಮದೇವಾ ನೀನೇ ಗತಿ ನೀನೇ ಮತಿ"),
    t("vachanagalu/basavanna/refrain-new", "ಎರಡನೆಯ", "ಕೂಡಲಸಂಗಮದೇವಾ ನೀನೇ ಗತಿ ನೀನೇ ಮತಿ"),
    p("gadegalu/tanage-illadava-pararige-enu", "ತನಗೇ ಇಲ್ಲದವ ಪರರಿಗೆ ಏನು ಕೊಟ್ಟಾನು", "ತನಗೇ ಇಲ್ಲದವ ಮಂದಿಗೆ ಏನು ಕೊಟ್ಟಾನು"),
    // Its second reading is also a proverb of its own, which opens the same way.
    p("gadegalu/tanage-illadava-mamdige-enu", "ತನಗೇ ಇಲ್ಲದವ ಮಂದಿಗೆ ಏನು ಕೊಟ್ಟಾನು"),
    t("vachanagalu/basavanna/martyaloka", "ಮತ್ರ್ಯಲೋಕ", "ಮರ್ತ್ಯಲೋಕವೆಂಬುದು ಕರ್ತಾರನ ಕಮ್ಮಟವಯ್ಯಾ"),
    t("vachanagalu/basavanna/aratavadagittenna", "ಆರತವಡಗಿತ್ತೆನ್ನ", "ಅರತವಡಗಿತ್ತೆನ್ನ ಬಯಕೆ ಸಮನಿಸಿತ್ತೆನ್ನ ಸಂಕಲ್ಪ"),
    t("vachanagalu/basavanna/stays", "ಇರುವ", "ಇರುವುದು ಇಲ್ಲೇ"),
  ];
  assert.deepEqual(moves(previous, next, { "/vachanagalu/basavanna/older/": "/vachanagalu/basavanna/matryaloka/", "/vachanagalu/basavanna/stays/": "/vachanagalu/basavanna/" }), {
    "/vachanagalu/basavanna/adiyalagali/": "/vachanagalu/basavanna/aratavadagittenna/",
    "/vachanagalu/basavanna/held/": "/vachanagalu/basavanna/",
    "/vachanagalu/basavanna/matryaloka/": "/vachanagalu/basavanna/martyaloka/",
    "/vachanagalu/basavanna/older/": "/vachanagalu/basavanna/martyaloka/",
    "/gadegalu/tanage-illadava-pararige-mamdige-enu/": "/gadegalu/tanage-illadava-pararige-enu/",
    "/vachanagalu/basavanna/refrain-old/": "/vachanagalu/basavanna/refrain-new/",
  });
});

test("every text in the library is whole and clean: no repeated copy, lost-letter ?, slash or heading from another text", () => {
  const letters = (s: string) => s.replace(/[^\u0C80-\u0CE5\u0CF0-\u0CFF]/g, "");
  // Real questions written without a space, each read in the source.
  const questions = new Set(["vachanagalu/akka-mahadevi/bayalu-limgavembene", "vachanagalu/akka-mahadevi/virakti-virakti-embaru", "vachanagalu/allama-prabhu/jaladolagirda-kichchu-jalava", "vachanagalu/chennabasavanna/shriguru-sahityasambamdhava-maduvalli"]);
  const problems: string[] = [];
  for (const t of TEXTS) {
    const lines = [...t.stanzas.flat(), ...(t.verses ?? []).flatMap((v) => v.lines)];
    const body = letters(lines.join(" "));
    const half = body.slice(Math.floor(body.length / 2));
    if (t.kind === "vachana" && half.length >= 20 && body.slice(0, body.length - half.length).endsWith(half)) problems.push(`${t.id} repeats itself`);
    if (!questions.has(t.id) && [t.title, ...lines].some((l) => /[\u0C80-\u0CFF]\?[\u0C80-\u0CFF]/u.test(l))) problems.push(`${t.id} has a ? between letters`);
    if ([t.title, ...lines].some((l) => l.includes("/"))) problems.push(`${t.id} has a slash`);
    if (t.kind === "vachana" && !headingFits(t.title, lines.join(" "))) problems.push(`${t.id} has a heading from another text`);
  }
  assert.deepEqual(problems, []);
});

test("every moved address points at a page that exists, and no page that exists is moved", () => {
  const ids = new Set(TEXTS.map((t) => `/${t.id}/`));
  const lists = new Set(TEXTS.map((t) => `/${t.id.split("/").slice(0, -1).join("/")}/`));
  for (const [from, to] of Object.entries(moved as Record<string, string>)) {
    assert.ok(!ids.has(from), `${from} is still a text`);
    assert.ok(ids.has(to) || lists.has(to), `${from} points at ${to}, which is not a page`);
  }
  assert.ok(Object.keys(moved).length > 0);
});

const workerRules: string[] = JSON.parse(readFileSync(new URL("../wrangler.jsonc", import.meta.url), "utf8").replace(/^\s*\/\/.*$/gm, "")).assets.run_worker_first;
const skipsWorker = (path: string) => workerRules.some((r) => r.startsWith("!") && new RegExp(`^${r.slice(1).split("*").map(RegExp.escape).join(".*")}$`).test(path));

test("every library text skips the Worker, and the hub, the shelves and each author's first page run it", () => {
  for (const t of TEXTS) {
    assert.ok(skipsWorker(`/${t.id}/`), `/${t.id}/ runs the Worker`);
    for (const path of [`/${t.id}`, `/${t.id}/index.md`]) assert.ok(!skipsWorker(path), `${path} skips the Worker`);
  }
  const lists = SHELVES.flatMap((s) => [`/${s.id}/`, ...(s.byAuthor ? TEXTS.filter((t) => t.id.startsWith(`${s.id}/`)).map((t) => `/${t.id.split("/").slice(0, 2).join("/")}/`) : [])]);
  for (const path of [HUB, ...new Set(lists)]) assert.ok(!skipsWorker(path), `${path} skips the Worker`);
});

test("a moved text redirects the same way from _redirects, which its own address needs, as from the Worker", async () => {
  const rules = redirectsFile().trimEnd().split("\n").map((line) => line.split(" "));
  assert.ok(rules.length <= 2000, "Cloudflare reads at most 2,000 static redirects");
  assert.deepEqual(rules.map(([from]) => from), Object.keys(moved));
  assert.deepEqual(new Set(rules.map(([, , status]) => status)), new Set(["301", "302"]));
  const none = { fetch: async () => new Response(null, { status: 404 }) };
  for (const [from, to, status] of rules) {
    assert.ok(skipsWorker(from!) && !skipsWorker(from!.slice(0, -1)) && !skipsWorker(`${from}index.md`), from);
    const worker = await handle(new Request(`https://openkannada.org${from}`), none, { host: "openkannada.org", launched: true });
    assert.deepEqual([worker.headers.get("location"), String(worker.status)], [to, status], from);
  }
});

test("the build writes _redirects next to the pages", async () => {
  const dist = mkdtempSync(join(tmpdir(), "dist-"));
  try {
    const done = agentFiles().hooks["astro:build:done"] as unknown as (o: object) => Promise<void>;
    await done({ dir: pathToFileURL(`${dist}/`), logger: { info() {} } });
    assert.equal(readFileSync(join(dist, "_redirects"), "utf8"), redirectsFile());
  } finally {
    rmSync(dist, { recursive: true });
  }
});

test("each shelf's search description ends where a sentence ends, not cut off", () => {
  for (const shelf of SHELVES) {
    const meta = routeMeta({ type: "shelf", shelf, page: 1 } as Parameters<typeof routeMeta>[0]);
    assert.ok(!meta.description.endsWith("…"), `${shelf.id}: ${meta.description}`);
  }
});

test("a text page's links to its neighbors stay out of its mirror, so removing 1 text does not re-date the 2 beside it", () => {
  assert.match(readFileSync(new URL("../src/layouts/LibraryRoute.astro", import.meta.url), "utf8"), /<nav class="neighbors" aria-label="More texts" data-md-skip>/);
});

test("a proverb's slash gives each reading a full line of its own, and a slash at the end goes", () => {
  assert.deepEqual(proverbLines("ತನಗೇ ಇಲ್ಲದವ ಪರರಿಗೆ/ಮಂದಿಗೆ ಏನು ಕೊಟ್ಟಾನು"), ["ತನಗೇ ಇಲ್ಲದವ ಪರರಿಗೆ ಏನು ಕೊಟ್ಟಾನು", "ತನಗೇ ಇಲ್ಲದವ ಮಂದಿಗೆ ಏನು ಕೊಟ್ಟಾನು"]);
  assert.deepEqual(proverbLines("ಕೋಲು ಕೊಟ್ಟು ಹೊಡೆಸಿಕೊಂಡಂತೆ/ಹಗ್ಗ ಕೊಟ್ಟು ಕೈ ಕಾಲು ಕಟ್ಟಿಹಾಕಿಸಿಕೊಂಡಂತೆ."), ["ಕೋಲು ಕೊಟ್ಟು ಹೊಡೆಸಿಕೊಂಡಂತೆ", "ಹಗ್ಗ ಕೊಟ್ಟು ಕೈ ಕಾಲು ಕಟ್ಟಿಹಾಕಿಸಿಕೊಂಡಂತೆ."], "2 whole sayings");
  assert.deepEqual(proverbLines("ಕುನ್ನಿಗೆ ಕೆಲಸವಿಲ್ಲ ಕುಳಿತುಕೊಳ್ಳಲು ಪುರಸೊತ್ತಿಲ್ಲ/"), ["ಕುನ್ನಿಗೆ ಕೆಲಸವಿಲ್ಲ ಕುಳಿತುಕೊಳ್ಳಲು ಪುರಸೊತ್ತಿಲ್ಲ"]);
  assert.deepEqual(proverbLines("ಹಾಸಿಗೆ ಇದ್ದಷ್ಟು ಕಾಲು ಚಾಚು"), ["ಹಾಸಿಗೆ ಇದ್ದಷ್ಟು ಕಾಲು ಚಾಚು"]);
});
