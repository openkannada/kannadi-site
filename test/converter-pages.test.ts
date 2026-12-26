// Tests that each converter page says which way it converts, in its copy, its links and its structured data: npm test
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

import { CONVERTERS } from "../src/content/converters.ts";
import { parseHTML } from "linkedom";

import { ALL_PAGES, EDITOR, HOME, PAGES, type ConverterBoxes, type ToolPage } from "../src/content/pages.ts";
import { CONVERTER_EN, CONVERTER_KN } from "../src/i18n/converter.ts";
import { EDITOR_KN } from "../src/i18n/editor.kn.ts";
import { pageStrings } from "../src/editor/strings.ts";
import { jsonLd } from "../src/lib/seo.ts";

const plain = (html: string) => html.replace(/<[^>]+>/g, "");
type BoxPage = ToolPage & { converter: ConverterBoxes };
const isBoxPage = (p: (typeof ALL_PAGES)[number]): p is BoxPage => p.kind === "tool" && !!p.converter;
// English only: the Kannada twins name their direction in Kannada, and stay drafts until they are read.
const converterPages = PAGES.filter(isBoxPage).filter((p) => !p.lang);
type Node = Record<string, unknown>;
const app = (page: (typeof PAGES)[number]) => ((jsonLd(page, null, HOME) as { "@graph": Node[] })["@graph"]).find((n) => n["@type"] === "WebApplication")!;

test("a converter page's title, heading, description and intro name its own direction and never the reverse", () => {
  assert.equal(converterPages.length, CONVERTERS.slugs.length);
  for (const { slug, title, h1, description, intro, converter: { from, to } } of converterPages) {
    const forward = `${from} to ${to}`.toLowerCase();
    const reverse = `${to} to ${from}`.toLowerCase();
    for (const [what, text] of [["title", title], ["h1", h1]]) assert.ok(text.toLowerCase().includes(forward), `${slug}: the ${what} lacks "${forward}"`);
    for (const [what, text] of [["title", title], ["h1", h1], ["description", description], ["intro", plain(intro)]]) {
      const lower = text.toLowerCase();
      assert.ok(!lower.includes(reverse), `${slug}: the ${what} says "${reverse}"`);
      if (what === "description" || what === "intro") {
        assert.ok(lower.indexOf(from.toLowerCase()) >= 0 && lower.indexOf(from.toLowerCase()) < lower.indexOf(to.toLowerCase()), `${slug}: the ${what} names ${to} before ${from}`);
      }
    }
  }
});

test("every link to a converter page names that page's direction, not the reverse", () => {
  const copy = JSON.stringify(PAGES) + JSON.stringify(CONVERTERS);
  let seen = 0;
  for (const { slug, converter: { from, to } } of converterPages) {
    for (const [, text = ""] of copy.matchAll(new RegExp(`<a href=\\\\?"/${slug}/\\\\?"[^>]*>(.*?)</a>`, "g"))) {
      seen++;
      assert.ok(!plain(text).toLowerCase().includes(`${to} to ${from}`.toLowerCase()), `a link to /${slug}/ reads "${plain(text)}"`);
    }
  }
  assert.ok(seen >= CONVERTERS.slugs.length, "found the links to check");
});

test("each converter page's structured data lists what that converter does, under the names people search for", () => {
  const lists = new Set<string>();
  for (const page of converterPages) {
    const node = app(page);
    assert.deepEqual(node.alternateName, page.converter.aka, page.slug);
    const features = node.featureList as string[];
    assert.match(features[0]!, page.converter.direction === "to-unicode" ? new RegExp(`^Converts ${page.converter.from} text to Unicode`) : /^Converts Unicode Kannada to Nudi/, page.slug);
    lists.add(JSON.stringify(features));
  }
  assert.equal(lists.size, new Set(converterPages.map((p) => `${p.converter.direction} ${p.converter.from}`)).size, "pages that convert differently list different features");
  assert.ok(!lists.has(JSON.stringify(app(EDITOR).featureList)), "a converter page lists the editor's features");
  assert.equal(app(EDITOR).alternateName, undefined);
});

test("only the converter page puts its direction in a title, so the home page and editor do not compete for it", () => {
  for (const { slug, converter: { from, to } } of converterPages) {
    const phrase = `${from} to ${to}`.toLowerCase();
    const rivals = PAGES.filter((p) => p.slug !== slug && p.title.toLowerCase().includes(phrase)).map((p) => p.slug || "home");
    assert.deepEqual(rivals, [], `"${phrase}" is also in the title of ${rivals.join(", ")}`);
  }
});

test("the 2 Nudi pages have Kannada twins that convert the same way, with Kannada labels, and wait for a native reader", () => {
  const kannada = ALL_PAGES.filter(isBoxPage).filter((p) => p.lang === "kn");
  assert.deepEqual(kannada.map((p) => p.slug).sort(), ["kn/nudi-to-unicode", "kn/unicode-to-nudi"]);
  for (const page of kannada) {
    const english = ALL_PAGES.filter(isBoxPage).find((p) => p.slug === page.twin)!;
    assert.equal(english.twin, page.slug, `${english.slug} names its Kannada twin`);
    assert.equal(page.needsReview, true, `${page.slug} stays off the site until it is read`);
    assert.equal(page.converter.direction, english.converter.direction);
    assert.equal(page.converter.reverse, english.converter.reverse && `kn/${english.converter.reverse}`, `${page.slug}: the arrow stays in Kannada`);
    for (const label of [page.converter.from, page.converter.to]) assert.match(label, /^[\u0C80-\u0CFF\u200C\u200D ]+$/, `${page.slug}: ${label}`);
    // Counted in characters too, since a Kannada grapheme is often 2 or 3 of them.
    assert.ok([...page.description].length <= 160, `${page.slug}: ${[...page.description].length}`);
  }
});

test("the Kannada converter strings cover every English one, in Kannada", () => {
  assert.deepEqual(Object.keys(CONVERTER_KN).sort(), Object.keys(CONVERTER_EN).sort());
  for (const key of ["paste", "upload", "clear", "copy", "download", "editor", "copied", "unicode"] as const) {
    assert.match(CONVERTER_KN[key], /[\u0C80-\u0CFF]/, key);
    assert.notEqual(CONVERTER_KN[key], CONVERTER_EN[key], key);
  }
  assert.equal(CONVERTER_KN.features["to-unicode"].length, CONVERTER_EN.features["to-unicode"].length);
});

test("a converter page's file and Nudi messages come from its own strings, over English", () => {
  const { files, nudi } = EDITOR_KN;
  const { document } = parseHTML(`<html lang="kn"><body><section class="conv" data-ui-strings='${JSON.stringify({ files, nudi }).replace(/'/g, "&#39;")}'></section></body></html>`);
  const S = pageStrings(document as unknown as Document);
  assert.deepEqual(S.files, files);
  assert.deepEqual(S.nudi, nudi);
  assert.ok(S.editor, "keys the page did not give stay English");
});

test("every converter page shows a result from our own published test on real documents, and names no other converter", () => {
  const others = /aravind|nudityping|justnodu|sanchaya|sanka|kagapa|google|ascii2unicode|converter\.in/i;
  for (const page of ALL_PAGES.filter(isBoxPage)) {
    const { text, method } = page.converter.measured;
    assert.match(text, /\d{1,3}(,\d{3})+/, `${page.slug}: the result has its counts`);
    assert.match(text, /2002|2001/, `${page.slug}: the result says which documents`);
    assert.match(method, /^https:\/\/github\.com\/openkannada\//, `${page.slug}: the method is our own write-up`);
    assert.doesNotMatch(text, others, `${page.slug} names another converter`);
  }
});

test("each measured result matches the library's stored result, and says the words were also used to set up the converter", () => {
  const kannadi = process.env.KANNADI_DIR ?? new URL("../.kannadi", import.meta.url).pathname;
  const doc = (name: string) => readFileSync(join(kannadi, "docs", name), "utf8");
  const typed = doc("legacy-converter.md").match(/counted from ([\d,]+) words typed on (\d+) Karnataka government pages from (\d{4})[\s\S]*?\. On those words, ([\d,]+) encode to the exact bytes/);
  assert.ok(typed, "legacy-converter.md still states the result");
  const [, words, pages, year, exact] = typed;
  const akruti = doc("akruti.md");
  const glyphs = akruti.match(/\| Text lines and glyphs \| [\d,]+ lines, ([\d,]+) glyphs \|/)![1];
  const unknown = akruti.match(/\| Unknown glyphs \| (\d+) \|/)![1];
  const [, lines, docs] = akruti.match(/\| Fixture lines read against the page image \| (\d+) lines from (\d+) documents, all equal \|/)!;
  const english = `We used ${words} words typed on ${pages} Karnataka government pages in ${year} to set up this converter.`;
  const kannada = `${year}ರಲ್ಲಿ ${pages} ಕರ್ನಾಟಕ ಸರ್ಕಾರಿ ಪುಟಗಳಲ್ಲಿ ಟೈಪ್ ಮಾಡಿದ ${words} ಪದಗಳನ್ನು ಬಳಸಿ`;
  const unproven = { en: "This doesn't check that every Unicode letter is right.", kn: "ಯೂನಿಕೋಡ್‌ನ ಪ್ರತಿ ಅಕ್ಷರ ಸರಿಯಿದೆಯೇ ಎಂಬುದನ್ನು ಇದು ಪರೀಕ್ಷಿಸುವುದಿಲ್ಲ." };
  for (const page of ALL_PAGES.filter(isBoxPage)) {
    const { text } = page.converter.measured;
    if (page.converter.direction === "to-unicode" && /akruti/.test(page.slug)) {
      assert.ok(text.includes(`${unknown} of their ${glyphs} glyphs had no Kannada letter`), text);
      assert.ok(text.includes(`${lines} lines from ${docs} of them`), text);
      continue;
    }
    assert.ok(text.includes(page.lang === "kn" ? kannada : english), `${page.slug}: ${text}`);
    assert.ok(text.includes(exact!), `${page.slug}: ${text}`);
    assert.ok(text.includes(page.lang === "kn" ? `ಯೂನಿಕೋಡ್‌ಗೆ ಪರಿವರ್ತಿಸಿ ಮತ್ತೆ ಹಿಂದಕ್ಕೆ ತಂದಾಗ, ಅವುಗಳಲ್ಲಿ ${exact} ಪದಗಳು` : `Converted to Unicode and then to ${page.slug.startsWith("baraha") ? "Baraha" : "Nudi"} again, ${exact} of them match what was typed, byte for byte.`), `${page.slug} says it is a round trip`);
    // Going to Unicode, the round trip leaves the Unicode itself unproven, so those pages say so.
    assert.equal(text.includes(unproven[page.lang ?? "en"]), page.converter.direction === "to-unicode", `${page.slug}: ${text}`);
  }
  // Everywhere else the site gives the figure, it describes the same words the same way.
  const everywhere = [JSON.stringify(ALL_PAGES), readFileSync(new URL("../src/content/press.ts", import.meta.url), "utf8")].join("\n");
  for (const said of everywhere.match(/[^".]*9,047[^".]*/g) ?? []) assert.ok(said.includes(`${words} words typed on ${pages} Karnataka government pages in ${year}`) || said.includes(kannada), said);
  // In Kannada the words are the only object of ಬಳಸಿ, so nothing names another before them.
  for (const said of everywhere.match(/[^".]*9,047 ಪದಗಳನ್ನು[^".]*/g) ?? []) assert.match(said, new RegExp(`(^|: )${kannada}`), said);
  assert.match(readFileSync(new URL("../PRODUCT.md", import.meta.url), "utf8"), /9,047 words[^\n]*set up the converter/, "PRODUCT.md says the same words set the converter up");
  // The press facts give the Akruti result as the library's page does.
  const malformed = akruti.match(/\| Malformed syllables \| (\d+) \|/)![1];
  const press = readFileSync(new URL("../src/content/press.ts", import.meta.url), "utf8");
  assert.deepEqual([...press.matchAll(/(\d+) malformed syllables|(\d+) ತಪ್ಪು ರಚನೆಯ/g)].filter((m) => /Akruti|ಆಕೃತಿ/.test(press.slice(press.lastIndexOf("fact:", m.index), m.index))).map((m) => m[1] ?? m[2]), [malformed, malformed]);
});

test("no Kannada page promises that text with no marks converted correctly", () => {
  assert.doesNotMatch(JSON.stringify(ALL_PAGES), /ಗುರುತುಗಳಿಲ್ಲದ ಪಠ್ಯ ಸರಿಯಾಗಿ/);
});
