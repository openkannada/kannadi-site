// Tests for the self-hosted fonts, their faces and stacks, and the fonts page: npm test
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";

import { inflateRawSync } from "node:zlib";

import { FONTS, LINKED_FONTS, hasBold } from "../src/content/fonts.ts";
import { ALL_PAGES, FONT_RELEASES, PAGES, type FontPage } from "../src/content/pages.ts";
import { showCard } from "../src/lib/font-preview.ts";
import { HOME_COPY } from "../src/content/home.ts";
import { jsonLd } from "../src/lib/seo.ts";

const root = new URL("../", import.meta.url);
const read = (f: string) => readFileSync(new URL(f, root), "utf8");

// The SHA-256 digests GitHub records for the release assets.
const RELEASED: Record<string, string> = {
  "neha-sans-kannada-wght.woff2": "3b458170595b19353a9231cc6093e841243064e5ec57a69ddc77fcf64abcc17a",
  "neha-serif-kannada-wght.woff2": "324d0705f1673cbccea40e369b72e76e51cafc7bf91ed342aea601be422d10f7",
  "gari-kannada.woff2": "c9f71cde02503abeef2aaf270aa53f77556e74cd953624e1909ec43c54bfebc3",
};
const KANNADA_RANGE = "U+0C80-0CFF, U+200C-200D, U+25CC, U+0964-0965";

/** Each @font-face rule in a stylesheet as a map of its properties. */
function faces(css: string): Record<string, string>[] {
  return [...css.matchAll(/@font-face\s*\{([^}]*)\}/g)].map((m) =>
    Object.fromEntries(
      m[1]!.split(";").map((d) => d.trim()).filter(Boolean).map((d) => [d.slice(0, d.indexOf(":")).trim(), d.slice(d.indexOf(":") + 1).trim()]),
    ),
  );
}
/** A stylesheet with its local imports read in where they stand, as the build does. */
const styles = (f: string): string => read(f).replace(/@import "\.\/([^"]+)";/g, (_, name: string) => styles(`src/styles/${name}`));
const fileOf = (src: string) => src.match(/url\("?\.\.\/(?:src\/)?fonts\/([^")]+)"?\)/)?.[1];

test("the Neha and Gari files are the released files, byte for byte", () => {
  for (const [file, digest] of Object.entries(RELEASED)) {
    const sha = createHash("sha256").update(readFileSync(new URL(`src/fonts/${file}`, root))).digest("hex");
    assert.equal(sha, digest, `src/fonts/${file} is not the released file`);
  }
});

test("Kannada comes from Neha Sans, Neha Serif and Gari, and Latin from the Noto subsets", () => {
  const all = faces(styles("src/styles/global.css"));
  const kannada = all.filter((f) => f["unicode-range"]?.startsWith("U+0C80"));
  assert.deepEqual(
    kannada.map((f) => [f["font-family"], f["font-weight"], f["font-display"], f["unicode-range"], fileOf(f.src!)]),
    [
      ['"Neha Sans"', "100 900", "swap", KANNADA_RANGE, "neha-sans-kannada-wght.woff2"],
      ['"Neha Serif"', "100 900", "swap", KANNADA_RANGE, "neha-serif-kannada-wght.woff2"],
      ['"Gari"', "400", "swap", KANNADA_RANGE, "gari-kannada.woff2"],
    ],
  );
  const vedic = all.filter((f) => f["unicode-range"]?.startsWith("U+1CD0"));
  assert.deepEqual(
    vedic.map((f) => [f["font-family"], fileOf(f.src!)]),
    [
      ['"Neha Sans"', "noto-sans-kannada-kannada-wght-normal.woff2"],
      ['"Neha Serif"', "noto-serif-kannada-kannada-wght-normal.woff2"],
    ],
  );
  const fallback = all.filter((f) => f.src!.startsWith("local("));
  const latin = all.filter((f) => !kannada.includes(f) && !vedic.includes(f) && !fallback.includes(f));
  assert.deepEqual(latin.map((f) => f["font-family"]), ['"Noto Sans"', '"Noto Sans"', '"Noto Serif Kannada"']);
  for (const f of latin) assert.doesNotMatch(f["unicode-range"]!, /0C80/, `${f["font-family"]} still draws Kannada`);
  assert.deepEqual(latin.filter((f) => f["font-family"] === '"Noto Sans"').map((f) => f["font-display"]), ["optional", "swap"], "the preloaded Noto Sans never swaps in after the first paint, and its accented letters, which are not preloaded, still do");
  const used = all.filter((f) => !fallback.includes(f)).map((f) => fileOf(f.src!)).sort();
  assert.deepEqual(used, readdirSync(new URL("src/fonts/", root)).filter((n) => n.endsWith(".woff2")).sort(), "every font file has a face, and every face a file");
});

test("until Noto Sans loads, Arial or Roboto stands in at its size for every weight, so text keeps its line breaks", () => {
  const fallback = faces(styles("src/styles/global.css")).filter((f) => f.src!.startsWith("local("));
  for (const [family, fonts] of [['"Noto Sans Fallback"', /local\("Arial"\).*local\("Liberation Sans"\)/], ['"Noto Sans Fallback Roboto"', /local\("Roboto"\)/]] as const) {
    const mine = fallback.filter((f) => f["font-family"] === family);
    assert.deepEqual(mine.map((f) => f["font-weight"]), ["100 449", "450 549", "550 900"], `${family} covers every weight once`);
    assert.match(mine[0]!.src!, fonts);
    for (const f of mine) {
      const size = parseFloat(f["size-adjust"]!) / 100;
      assert.ok(size > 1 && size < 1.1, `${family} ${f["font-weight"]} is scaled up a little, as Noto Sans is wider`);
      // Noto Sans's ascent and descent are 1.069 and 0.293 of its size, and the override counts from the scaled size.
      assert.ok(Math.abs((parseFloat(f["ascent-override"]!) / 100) * size - 1.069) < 0.001, `${family} ${f["font-weight"]} ascent`);
      assert.ok(Math.abs((parseFloat(f["descent-override"]!) / 100) * size - 0.293) < 0.001, `${family} ${f["font-weight"]} descent`);
    }
  }
});

test("the sans stack starts with Neha Sans and Noto Sans, the serif stack with Neha Serif, and only Neha Sans and Latin are preloaded, plus Neha Serif on a library text", () => {
  const tokens = JSON.parse(read("design/tokens.json")).type;
  assert.match(tokens["type-sans"].$value, /^"Neha Sans", "Noto Sans", "Noto Sans Fallback", "Noto Sans Fallback Roboto", /);
  assert.match(tokens["type-serif"].$value, /^"Neha Serif", "Noto Serif Kannada", /);
  assert.match(read("src/styles/editor.css"), /:root\[data-font="serif"\] \.doc \{\s*@apply font-serif;/, "the editor's Serif typeface uses the serif stack");
  const base = read("src/layouts/Shell.astro");
  const preloads = [...base.matchAll(/import \w+ from "\.\.\/fonts\/([^"?]+)\?url"/g)].map((m) => m[1]);
  assert.deepEqual(preloads, ["neha-sans-kannada-wght.woff2", "noto-sans-latin-wght-normal.woff2"]);
  assert.equal(base.match(/rel="preload"[^>]*as="font"/g)?.length, 2);
  const library = read("src/layouts/LibraryPage.astro");
  assert.match(library, /import serifFont from "\.\.\/fonts\/neha-serif-kannada-wght\.woff2\?url";/);
  assert.match(library, /\{text && <link slot="head" rel="preload" href=\{serifFont\} as="font"/, "a library text, set in Neha Serif, preloads it");
  assert.match(read("src/layouts/LibraryRoute.astro"), /text=\{!!text\}/);
});

test("the Open Graph cards set Kannada in Neha Sans, from a file that exists", () => {
  const og = read("scripts/og.html");
  const kn = faces(og).find((f) => f["unicode-range"]?.startsWith("U+0C80"))!;
  assert.equal(kn["font-family"], '"Neha Sans"');
  assert.ok(existsSync(new URL(`src/fonts/${fileOf(kn.src!)}`, root)));
  assert.match(og, /font-family: "Neha Sans", "Noto Sans", sans-serif;/);
});

test("the Kannada fonts draft links each release, zip and repository, with a specimen in each font", () => {
  const assertReleased = (slug: string) => {
    const page = ALL_PAGES.find((p) => p.slug === slug);
    assert.ok(page?.kind === "project", slug);
    const html = JSON.stringify(page.sections);
    assert.doesNotMatch(html, /Coming soon|ಶೀಘ್ರದಲ್ಲೇ/, `${slug} still says the fonts are coming`);
    for (const r of FONT_RELEASES) {
      for (const url of [r.page, r.zip, r.source]) assert.ok(html.includes(`href=\\"${url}\\"`), `${slug} does not link ${url}`);
    }
    assert.match(page.sections.find((s) => s.id === "downloads")!.paragraphs!.join(" "), /SHA-256/);
    const specimen = page.sections.find((s) => s.id === "specimen")!.specimen!;
    assert.deepEqual(specimen.faces.map((f) => f.face), ["neha-sans", "neha-serif", "gari"]);
    assert.match(specimen.text, /^ಎಲ್ಲಾ ಮಾನವರೂ ಸ್ವತಂತ್ರರಾಗಿಯೇ ಜನಿಸಿದ್ದಾರೆ\./);
    assert.ok(specimen.clusters.split(" ").includes("ರೃ"));
    for (const id of ["based", "fixed", "limits", "license"]) assert.ok(page.sections.some((s) => s.id === id), `${slug} lacks ${id}`);
    const work = jsonLd(page, null, PAGES[0]!)["@graph"].find((n: { [k: string]: unknown }) => n["@id"] === `/${slug}/#project`);
    assert.deepEqual(work.hasPart.map((p: { encoding: { contentUrl: string } }) => p.encoding.contentUrl), FONT_RELEASES.map((r) => r.zip));
    return page;
  };
  assert.equal(assertReleased("kn/fonts").needsReview, true, "the Kannada page waits for a native reader");
  const css = read("src/layouts/ProjectPage.astro");
  for (const face of ["neha-sans", "neha-serif", "gari"]) assert.match(css, new RegExp(`\\.face-${face} \\{\\s*font-family: `), `no CSS for ${face}`);
  assert.match(css, /\.face-gari \{\s*font-family: "Gari"/);
  for (const lang of ["en", "kn"] as const) {
    assert.equal(HOME_COPY[lang].tools.items.find((t) => t.slug === "fonts")!.soon, undefined, `the ${lang} home card still says the fonts are coming`);
  }
});

/** The code points a unicode-range lists. */
function codePoints(range: string): number[] {
  return range.split(",").flatMap((part) => {
    const [lo, hi = lo] = part.trim().replace("U+", "").split("-").map((h) => parseInt(h, 16));
    return Array.from({ length: hi! - lo! + 1 }, (_, i) => lo! + i);
  });
}

test("the docs load Noto Sans with the site's faces, sized fallbacks included, so their lines hold while it loads", () => {
  const noto = (f: string) => faces(styles(f)).filter((face) => face["font-family"]!.startsWith('"Noto Sans'));
  const docs = noto("src/styles/docs.css");
  assert.deepEqual(docs, noto("src/styles/global.css"));
  assert.deepEqual([...new Set(docs.map((f) => f["font-family"]))], ['"Noto Sans"', '"Noto Sans Fallback"', '"Noto Sans Fallback Roboto"']);
});

test("every character the old Noto Kannada face drew still has a face in the sans and serif stacks", () => {
  const OLD = "U+0C80-0CFF, U+1CD0, U+1CD2-1CD3, U+1CDA, U+1CF2, U+1CF4, U+200C-200D, U+25CC, U+A830-A835";
  const all = faces(styles("src/styles/global.css"));
  for (const family of ['"Neha Sans"', '"Neha Serif"']) {
    const covered = new Set(all.filter((f) => f["font-family"] === family).flatMap((f) => codePoints(f["unicode-range"]!)));
    const missing = codePoints(OLD).filter((c) => !covered.has(c)).map((c) => `U+${c.toString(16).toUpperCase()}`);
    assert.deepEqual(missing, [], `${family} has no face for ${missing.join(", ")}`);
  }
});

// The designers' published files, served unchanged because a Reserved Font Name may not sit on a modified copy.
const UPSTREAM: Record<string, string> = {
  "badami.woff2": "b6e18448ca6b6bcc2178636ca9b745dc853830eed6fdf2a0cf4809fadc9999a3",
  "badami-700.woff2": "f2c8ef83a1ce2800af8900e69f4d4b2600e50428c826e7babeeba5c0c34384e0",
  "nanni.ttf": "c81facb01b89f39ed7e34b78e454187fadd0dbc9e5c1f1afa4385426d08e0876",
};

/** The files in a zip, by name, read from its central directory. */
function unzip(buf: Buffer): Map<string, Buffer> {
  const end = buf.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  const files = new Map<string, Buffer>();
  for (let at = buf.readUInt32LE(end + 16), i = 0; i < buf.readUInt16LE(end + 10); i++) {
    const method = buf.readUInt16LE(at + 10);
    const size = buf.readUInt32LE(at + 20);
    const nameLen = buf.readUInt16LE(at + 28);
    const local = buf.readUInt32LE(at + 42);
    const name = buf.toString("utf8", at + 46, at + 46 + nameLen);
    const start = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
    const raw = buf.subarray(start, start + size);
    files.set(name, method === 8 ? inflateRawSync(raw) : raw);
    at += 46 + nameLen + buf.readUInt16LE(at + 30) + buf.readUInt16LE(at + 32);
  }
  return files;
}
const sha = (b: Buffer) => createHash("sha256").update(b).digest("hex");

test("every font on /fonts/ has its own page, its preview face and a download that holds its files and license", () => {
  const css = read("src/styles/font-previews.css");
  const declared = faces(css);
  for (const f of FONTS) {
    const page = ALL_PAGES.find((p) => p.slug === `fonts/${f.slug}`) as FontPage | undefined;
    assert.equal(page?.kind, "font", f.slug);
    assert.equal(page.parent, "fonts");
    assert.equal(page.font, f.slug);
    assert.match(css, new RegExp(`\\.kf-${f.slug} \\{\\s*font-family: `), `no class for ${f.slug}`);
    for (const file of Object.values(f.preview).filter(Boolean)) {
      assert.ok(existsSync(new URL(`src/fonts/preview/${file}`, root)), `${f.slug}: no ${file}`);
      assert.ok(declared.some((d) => d["font-family"] === `"kf-${f.slug}"` && d.src!.includes(`/fonts/preview/${file}"`)), `${f.slug}: no face for ${file}`);
    }
    if (!f.preview[400]) assert.ok(f.ours, `${f.slug} has no preview file, and only our fonts use the site's own faces`);
    if (f.reservedName) {
      for (const file of Object.values(f.preview)) assert.equal(sha(readFileSync(new URL(`src/fonts/preview/${file}`, root))), UPSTREAM[file!], `${file} is not the designer's file`);
    }
    if (!f.zip.startsWith("/")) continue;
    const zip = unzip(readFileSync(new URL(`public${f.zip}`, root)));
    const names = [...zip.keys()].map((n) => n.slice(n.indexOf("/") + 1));
    assert.deepEqual(names.sort(), [...f.files, "OFL.txt"].sort(), `${f.slug}: the zip does not hold what its page lists`);
    assert.match(zip.get([...zip.keys()].find((n) => n.endsWith("OFL.txt"))!)!.toString(), /SIL OPEN FONT LICENSE Version 1\.1/i);
    assert.match(read("REUSE.toml"), new RegExp(`"public${f.zip.replace(/\./g, "\\.")}"`), `${f.slug}: the zip has no license annotation`);
  }
  const hosted = readdirSync(new URL("public/fonts/download/", root));
  assert.deepEqual(hosted.sort(), FONTS.filter((f) => f.zip.startsWith("/")).map((f) => f.zip.split("/").pop()!).sort(), "a zip no font lists");
  const previews = readdirSync(new URL("src/fonts/preview/", root));
  assert.deepEqual(previews.sort(), FONTS.flatMap((f) => Object.values(f.preview).filter(Boolean) as string[]).sort(), "a preview file no font lists");
});

test("the catalog lists every font in its structured data, and links out for the fonts it may not host", () => {
  const fonts = PAGES.find((p) => p.slug === "fonts")!;
  assert.equal(fonts.kind, "fonts");
  const list = jsonLd(fonts, null, PAGES[0]!)["@graph"].find((n: { [k: string]: unknown }) => n["@type"] === "ItemList");
  assert.deepEqual(list.itemListElement.map((i: { url: string }) => i.url), FONTS.map((f) => `/fonts/${f.slug}/`));
  for (const l of LINKED_FONTS) assert.match(l.href, /^https?:\/\//, `${l.name} is linked, not hosted`);
  assert.deepEqual([...new Set(LINKED_FONTS.map((l) => l.encoding))].sort(), ["legacy", "unicode"]);
});

test("the catalog filter shows the fonts that match, and the linked fonts only while no style or bold filter is on", () => {
  const all = { style: "all", encoding: "unicode", onlyBold: false };
  const serif = { style: "serif", encoding: "unicode", bold: true };
  const linked = { style: "linked", encoding: "unicode", bold: false };
  const nudi = { style: "linked", encoding: "legacy", bold: false };
  assert.ok(showCard(serif, all));
  assert.ok(showCard(serif, { ...all, style: "serif" }));
  assert.ok(!showCard(serif, { ...all, style: "sans" }));
  assert.ok(!showCard({ ...serif, bold: false }, { ...all, onlyBold: true }));
  assert.ok(showCard(serif, { ...all, onlyBold: true }));
  assert.ok(showCard(linked, all));
  assert.ok(!showCard(linked, { ...all, style: "serif" }));
  assert.ok(!showCard(linked, { ...all, onlyBold: true }));
  assert.ok(!showCard(nudi, all), "legacy fonts wait for the Nudi and Baraha filter");
  assert.ok(showCard(nudi, { ...all, encoding: "legacy" }));
  assert.ok(!showCard(serif, { ...all, encoding: "legacy" }), "no hosted font is legacy");
  assert.deepEqual(FONTS.filter(hasBold).map((f) => f.slug).filter((s) => ["hubballi", "badami", "kolar", "nanni"].includes(s)), ["kolar", "badami"]);
});

test("the font pages link and load fonts through the site base, so they work under a subpath", () => {
  for (const f of ["src/layouts/FontsPage.astro", "src/layouts/FontPage.astro", "src/components/InstallSteps.astro"]) {
    assert.doesNotMatch(read(f), /href="\/(?!\/)|href=\{`\//, `${f} links past the base`);
  }
  for (const face of faces(read("src/styles/font-previews.css"))) assert.match(face.src!, /^url\("\.\.\/fonts\/preview\//, "a preview face loads from outside the bundle");
});
