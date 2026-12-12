// Tests for the literature library: the corpus parsers, the rights guard, the pages and the search: npm test
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { AUTHORS, isPublicDomain, type Author } from "../src/content/literature/authors.ts";
import { HUB, PER_PAGE, SHARE_MAX, SHELVES, TEXTS, clip, heading, isLibraryPath, isUnlisted, layoutSample, routeMeta, shareText, shelfRoutes, textMeta } from "../src/content/literature/library.ts";
import { INDEXED } from "../src/content/literature/shelves.ts";
import type { Text } from "../src/content/literature/types.ts";
import { NudiOptions, initSync, normalizeAs, toUnicode, transliterate } from "../src/editor/wasm/kannadi_wasm.js";
import { indexFiles, nodeAnalyzer } from "../src/literature/library-index.ts";
import { markRanges, search } from "../src/literature/search.ts";
import { buildIndex, gaps, keyFile, soundFile, ungaps } from "../src/literature/search-index.ts";
import { type Kannadi, assertPublicDomain, mend, proverb, proverbs, raga, sandhis, slugify, songs, sucane, tidy, vachanas } from "../scripts/literature/corpus.ts";
import type { RawPage } from "../scripts/literature/fetch.ts";
import { param, plain, stanzas } from "../scripts/literature/wikitext.ts";

initSync({ module: readFileSync(new URL("../src/editor/wasm/kannadi_wasm_bg.wasm", import.meta.url)) });
const k: Kannadi = { clean: (t) => normalizeAs(t, "legacy"), iso: (t) => transliterate(t, "kannada", "iso15919"), nudi: (t) => toUnicode(t, "nudi", new NudiOptions()).text };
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
  assert.equal(mend("ದಾಸೋ[s]ಹಂ ಸೋsಹಂ", k), "ದಾಸೋಽಹಂ ಸೋಽಹಂ");
  assert.equal(mend("ಕೂಡಲಸಂಗಮದೇವಾ. s 3", k), "ಕೂಡಲಸಂಗಮದೇವಾ. s 3");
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

test("every text in the data is clean, credited and unique", () => {
  const ids = new Set<string>();
  for (const t of TEXTS) {
    assert.ok(!ids.has(t.id), t.id);
    ids.add(t.id);
    assert.ok(t.source.revid > 0 && t.source.title, t.id);
    const words = [t.title, ...t.stanzas.flat(), ...(t.verses ?? []).flatMap((v) => v.lines)].join("\n");
    assert.doesNotMatch(words, /[A-Za-z=♠♣♥♦❖✦—<>{}]|ದೊಡ್ಡ ಪಠ್ಯ|ಶಿರೋಲೇಖ|[ಀ-೿]0|0[ಀ-೿]/, t.id);
    if (t.kind === "proverb") assert.doesNotMatch(words, /[()]/, `${t.id} keeps a gloss`);
    assert.doesNotMatch(words, /[ಕ-ಹಾ-ೌ]೦/u, `${t.id} has ೦ for ಂ`);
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

test("the library stays unlisted until it is indexed", () => {
  assert.equal(INDEXED, false);
  assert.equal(isUnlisted("/vachanagalu/basavanna/"), true);
  assert.equal(isUnlisted(HUB), true);
  assert.equal(isUnlisted("/editor/"), false);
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

test("search asks only for index files that exist", async () => {
  const asked: string[] = [];
  const meta = files.get("meta") as { files: string[] };
  await search("ಝಝಝಝ zzzz ನೀರು", analyzer, async (name) => (asked.push(name), files.get(name) ?? null));
  const missing = asked.filter((n) => /^[ks]-/.test(n) && !meta.files.includes(n));
  assert.deepEqual(missing, []);
  assert.ok(asked.some((n) => n.startsWith("k-")));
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
