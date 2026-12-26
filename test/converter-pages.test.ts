// Tests that each converter page says which way it converts, in its copy, its links and its structured data: npm test
import assert from "node:assert/strict";
import { test } from "node:test";

import { CONVERTERS } from "../src/content/converters.ts";
import { EDITOR, HOME, PAGES, type ConverterBoxes, type ToolPage } from "../src/content/pages.ts";
import { jsonLd } from "../src/lib/seo.ts";

const plain = (html: string) => html.replace(/<[^>]+>/g, "");
const converterPages = PAGES.filter((p): p is ToolPage & { converter: ConverterBoxes } => p.kind === "tool" && !!p.converter);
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
