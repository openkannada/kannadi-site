// Tests for the printable charts: npm test
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { CHART_SIZE, chartPath, previewPath } from "../src/content/charts.ts";
import { CONSONANTS, DIGITS, SIGNS, VOWELS, YOGAVAHAS } from "../src/content/letters.ts";
import { HOME, PAGES, type ReferencePage } from "../src/content/pages.ts";
import { sitemap } from "../src/lib/agent-text.ts";
import { chartHash, chartHtml, CHARTS } from "../src/lib/charts.ts";
import { jsonLd } from "../src/lib/seo.ts";
import { SAY_KEY } from "../src/lib/spell.ts";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url));
const pages = PAGES.filter((p): p is ReferencePage => p.kind === "reference" && !!p.chart);
const letters = (html: string) => [...html.matchAll(/<span lang="kn">([^<]+)<\/span>/g)].map((m) => m[1]);

test("the charts in public/charts are drawn from today's letters, layout and fonts", () => {
  const drawn = JSON.parse(read("data/charts.json").toString());
  const now = Object.fromEntries(Object.keys(CHARTS).map((file) => [file, chartHash(file)]));
  assert.deepEqual(drawn, now, "run node scripts/charts.ts and commit public/charts and data/charts.json");
});

test("every chart is on a page, as a PNG of the size the page gives and a PDF of 1 A4 page", () => {
  assert.deepEqual(pages.map((p) => p.chart!.file).sort(), Object.keys(CHARTS).sort());
  for (const { chart } of pages) {
    const png = read(`public${chartPath(chart!, "png")}`);
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [CHART_SIZE.width, CHART_SIZE.height], chart!.file);
    const pdf = read(`public${chartPath(chart!, "pdf")}`).toString("latin1");
    assert.equal(pdf.match(/\/Type\s*\/Page\b/g)?.length, 1, `${chart!.file}.pdf is 1 page`);
    const [, width, height] = /\/MediaBox\s*\[0 0 ([\d.]+) ([\d.]+)\]/.exec(pdf)!;
    assert.deepEqual([Math.round(Number(width)), Math.round(Number(height))], [595, 842], `${chart!.file}.pdf is A4`);
  }
});

test("the page shows a small copy of the chart, not the 274 KB print image", () => {
  for (const { chart } of pages) assert.ok(read(`public${previewPath(chart!)}`).length < 80_000, chart!.file);
  const component = read("src/components/PrintableChart.astro").toString();
  assert.match(component, /<img src=\{href\(previewPath\(chart\)\)\}/);
});

test("the chart comes after the letters, with a link to it above them", () => {
  const layout = read("src/layouts/ReferencePage.astro").toString();
  const at = (text: string) => layout.lastIndexOf(text);
  assert.ok(at("<PrintableChart") > at("<NumbersTable") && at("<PrintableChart") > at("<KagunitaTable") && at("<PrintableChart") < at("<Faq"));
  assert.ok(at('href="#chart-heading"') > 0 && at('href="#chart-heading"') < at("<AlphabetTables"));
  assert.match(read("src/components/PrintableChart.astro").toString(), /<h2 id="chart-heading">/);
});

test("the kagunita chart has every consonant with every sign, and the alphabet chart every letter and digit", () => {
  const grid = CONSONANTS.flatMap((c) => SIGNS.map((s) => c + s));
  assert.deepEqual(letters(chartHtml("kannada-kagunita-chart").split("<tbody>")[1]!), grid);
  const shown = letters(chartHtml("kannada-alphabet-chart"));
  for (const k of [...VOWELS, ...YOGAVAHAS, ...CONSONANTS, ...DIGITS]) assert.ok(shown.includes(k), k);
});

test("every chart says how to read its English letters, so ಚ is not read as ka", () => {
  for (const file of ["kannada-alphabet-chart", "kannada-kagunita-chart"]) assert.match(chartHtml(file), /<span class="key">[^<]*c is said ch/, file);
  const words = chartHtml("kannada-ottakshara-chart");
  assert.ok(words.includes(`<p class="key">${SAY_KEY}</p>`));
  assert.match(words, /ಚಿತ್ರ<\/span><small>chitra, picture/);
  assert.match(words, /ಪಶ್ಚಿಮ<\/span><small>pashchima, west/);
});

test("a chart's image is in the sitemap and in the page's structured data with its license", () => {
  const xml = sitemap([{ loc: "https://example.org/a/", image: "https://example.org/charts/a.png" }, { loc: "https://example.org/b/" }]);
  assert.match(xml, /xmlns:image="http:\/\/www\.google\.com\/schemas\/sitemap-image\/1\.1"/);
  assert.equal(xml.match(/<image:image><image:loc>https:\/\/example\.org\/charts\/a\.png<\/image:loc><\/image:image><\/url>/g)?.length, 1);
  assert.equal(xml.match(/<image:image>/g)?.length, 1);
  for (const page of pages) {
    const graph = jsonLd(page, new URL("https://example.org/"), HOME)["@graph"] as Record<string, any>[];
    const node = graph.find((n) => n["@type"] === "LearningResource")!;
    assert.equal(node.image.contentUrl, `https://example.org${chartPath(page.chart!, "png")}`);
    assert.equal(node.image.license, "https://creativecommons.org/licenses/by/4.0/");
    assert.equal(node.encoding.contentUrl, `https://example.org${chartPath(page.chart!, "pdf")}`);
  }
});
