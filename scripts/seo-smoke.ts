// Checks the built site the way a search engine and an agent read it:
// node scripts/seo-smoke.ts [dist] [site URL the build used]
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join, relative, sep } from "node:path";

import { parseHTML } from "linkedom";

import { HUB, INDEXED, SHELVES, isLibraryPath, isUnlisted, shelfRoutes } from "../src/content/literature/library.ts";
import { chartPath } from "../src/content/charts.ts";
import { PAGES, isDraft, isHome, type Page } from "../src/content/pages.ts";
import { PRIVATE_PAGES } from "../src/content/review.ts";
import { AUTHOR, LIVE, pagePath } from "../src/content/site.ts";
import { fmt } from "../src/i18n/core.ts";
import { SITE_STRINGS } from "../src/i18n/site.ts";
import { ASSISTANTS } from "../src/lib/ask-ai.ts";
import { markdownPath, readPage } from "../src/lib/agent-text.ts";
import { matchesGlobs } from "../src/lib/edge.ts";
import { withInlineScriptHashes } from "../src/lib/docs-csp.ts";
import { contentHash, HASH_FILE, type PageHashes, staleHashes } from "../src/lib/freshness.ts";
import { graphemes, plainText, twinProblems } from "../src/lib/seo.ts";

const dist = process.argv[2] ?? "dist";
const site = process.argv[3] ? new URL(process.argv[3]) : null;
const base = site ? site.pathname.replace(/\/$/, "") : "";
const problems: string[] = [];
const fail = (where: string, what: string) => problems.push(`${where}: ${what}`);
const file = (path: string) => join(dist, path.replace(/^\//, ""));
const NEEDED = ["WebPage", "BreadcrumbList", "Person"];
const titles = new Map<string, string>();
const descriptions = new Map<string, string>();
const authorIds = new Set<string>();
const hreflangs = new Map<string, string[]>();
const hashes: { path: string; hash: string }[] = [];
const isDocs = (path: string) => path === "/docs/" || path.startsWith("/docs/");

/** Width and height of a PNG file, read from its header. */
function pngSize(path: string): [number, number] | null {
  const b = readFileSync(path);
  return b.toString("latin1", 1, 4) === "PNG" ? [b.readUInt32BE(16), b.readUInt32BE(20)] : null;
}
const BY_KIND: Record<Page["kind"], string[]> = { tool: ["WebApplication", "HowTo"], practice: ["WebApplication", "HowTo"], reference: ["LearningResource"], guide: ["HowTo"], info: ["Organization"], home: ["Organization", "WebSite"], project: [], scorecard: ["Dataset"], fonts: ["ItemList"], font: ["CreativeWork"] };

/** The dist file a site link points at, or null for links that leave the site. */
function target(href: string, from: string): string | null {
  const url = new URL(href, `http://site${from}`);
  if (url.host !== "site") return null;
  let path = url.pathname;
  if (base && !path.startsWith(`${base}/`)) return `missing base: ${path}`;
  path = path.slice(base.length);
  return path.endsWith("/") ? `${path}index.html` : path;
}

// Each English converter page's direction: a link to it, in menus and footers too, never names another one.
const DIRECTIONS = new Map<string, string>(
  PAGES.flatMap((p) => (p.kind === "tool" && p.converter && (p.lang ?? "en") === "en" ? [[`${pagePath(p.slug)}index.html`, `${p.converter.from} to ${p.converter.to}`] as const] : [])),
);

for (const page of PAGES) {
  const path = pagePath(page.slug);
  const where = path;
  const htmlFile = file(`${path}index.html`);
  if (!existsSync(htmlFile)) {
    fail(where, "page was not built");
    continue;
  }
  const html = readFileSync(htmlFile, "utf8");
  const { document } = parseHTML(html);

  const title = document.querySelector("title")?.textContent ?? "";
  if (title !== page.title) fail(where, `title is "${title}"`);
  const description = document.querySelector('meta[name="description"]')?.getAttribute("content") ?? "";
  if (graphemes(description) < 70 || graphemes(description) > 160) fail(where, `description is ${graphemes(description)} characters`);
  const h1 = document.querySelectorAll("h1");
  if (h1.length !== 1) fail(where, `${h1.length} h1 elements`);

  const csp = document.querySelector('meta[http-equiv="content-security-policy"]')?.getAttribute("content") ?? "";
  if (!csp.includes("default-src 'none'")) fail(where, "no strict Content-Security-Policy");
  if (document.querySelector("[style]")) fail(where, "an inline style attribute, which the CSP blocks");

  const canonical = document.querySelector('link[rel="canonical"]')?.getAttribute("href") ?? null;
  const expected = site ? new URL(path.slice(1), site).href : null;
  if (canonical !== expected) fail(where, `canonical is ${canonical}, expected ${expected}`);
  const ogImage = document.querySelector('meta[property="og:image"]')?.getAttribute("content");
  if (site && !ogImage?.startsWith(site.origin)) fail(where, `og:image is ${ogImage}`);
  if (ogImage && !existsSync(file(new URL(ogImage).pathname.slice(base.length)))) fail(where, `${ogImage} is missing`);

  const scripts = [...document.querySelectorAll('script[type="application/ld+json"]')];
  if (scripts.length !== 1) fail(where, `${scripts.length} JSON-LD scripts`);
  const graph = JSON.parse(scripts[0]?.textContent ?? "{}")["@graph"] ?? [];
  const types = graph.map((n: { "@type": string }) => n["@type"]);
  const faqNeeded = page.kind === "tool" || page.kind === "reference" || page.faq.length ? ["FAQPage"] : [];
  const subject = page.kind === "project" ? [page.schema] : [];
  const library = page.slug === "editor" ? ["SoftwareSourceCode"] : [];
  for (const t of [...NEEDED, ...faqNeeded, ...BY_KIND[page.kind], ...subject, ...library]) if (!types.includes(t)) fail(where, `JSON-LD lacks ${t}`);
  if (page.kind === "tool" && page.converter) {
    const input = document.querySelector("textarea.conv-in")?.textContent;
    const result = document.querySelector(".conv-out")?.textContent;
    if (input !== page.converter.sample || result !== page.converter.result) fail(where, "the converter boxes and their sample are not in the page before script runs");
    const measured = document.querySelector(".conv-measured");
    if (!measured?.textContent?.startsWith(page.converter.measured.text) || measured.querySelector("a")?.getAttribute("href") !== page.converter.measured.method) fail(where, "the converter's measured result or its method link is missing");
  }
  const faq = graph.find((n: { "@type": string }) => n["@type"] === "FAQPage")?.mainEntity ?? [];
  // A lesson's self-test looks the same, and is not marked up as an FAQ.
  const faqOnPage = "[aria-labelledby=faq-heading] .faq details";
  const visible = [...document.querySelectorAll(`${faqOnPage} > summary`)].map((s) => plainText(s.innerHTML));
  const marked = faq.map((q: { name: string }) => q.name);
  if (JSON.stringify(visible) !== JSON.stringify(marked)) fail(where, "FAQ questions on the page and in JSON-LD differ");
  const answers = [...document.querySelectorAll(`${faqOnPage} > p`)].map((p) => plainText(p.innerHTML));
  const markedAnswers = faq.map((q: { acceptedAnswer: { text: string } }) => q.acceptedAnswer.text);
  if (JSON.stringify(answers) !== JSON.stringify(markedAnswers)) fail(where, "FAQ answers on the page and in JSON-LD differ");

  const trail = [...document.querySelectorAll("nav.crumbs li")].map((li) => li.textContent?.trim());
  const crumbs = graph.find((n: { "@type": string }) => n["@type"] === "BreadcrumbList")?.itemListElement?.map((i: { name: string }) => i.name) ?? [];
  if (!isHome(page) && JSON.stringify(trail) !== JSON.stringify(crumbs)) fail(where, `visible breadcrumbs ${JSON.stringify(trail)} differ from JSON-LD ${JSON.stringify(crumbs)}`);
  if (isHome(page) && (trail.length || crumbs.length !== 1)) fail(where, "a home page shows a breadcrumb trail");
  const ask = document.querySelector("#ask-ai-menu [data-copy-markdown]")?.getAttribute("href");
  if (!isHome(page) && !ask) fail(where, "no Ask AI menu");
  if (isHome(page) && document.querySelector("#ask-ai-menu")) fail(where, "a home page shows the Ask AI menu");
  if (ask && !existsSync(file(ask.slice(base.length)))) fail(where, `Ask AI copies ${ask}, which is missing`);
  const asks = [...document.querySelectorAll("#ask-ai-menu a[target]")].map((a) => new URL(a.getAttribute("href") ?? ""));
  const prompt = ask ? fmt(SITE_STRINGS[page.lang ?? "en"].askAi.prompt, { url: new URL(ask, site ?? `${LIVE.origin}/`).href }) : "";
  if (!isHome(page) && JSON.stringify(asks.map((u) => u.origin)) !== JSON.stringify(ASSISTANTS.map((a) => new URL(a.url("")).origin))) fail(where, "Ask AI links go to the wrong assistants");
  for (const u of asks) if (u.searchParams.get("q") !== prompt) fail(where, `${u.origin} gets the prompt "${u.searchParams.get("q")}"`);
  for (const n of graph.filter((n: { "@type": string; name?: string }) => n["@type"] === "Person" && n.name === AUTHOR.name)) authorIds.add(n["@id"]);

  for (const [seen, value, what] of [[titles, title, "title"], [descriptions, description, "description"]] as const) {
    if (seen.has(value)) fail(where, `same ${what} as ${seen.get(value)}`);
    seen.set(value, where);
  }
  const og = (name: string) => document.querySelector(`meta[property="og:${name}"]`)?.getAttribute("content");
  if (og("description") !== description) fail(where, "og:description differs from the meta description");
  if (og("title") !== page.h1 && og("title") !== title) fail(where, `og:title is "${og("title")}"`);
  if (document.querySelector('meta[name="keywords"]')) fail(where, "a meta keywords tag");
  if (document.documentElement.getAttribute("lang") !== (page.lang ?? "en")) fail(where, `html lang is ${document.documentElement.getAttribute("lang")}`);
  const card = file(`/og/${page.slug || "home"}.png`);
  // A draft is read in a local build only; its card is made when it is published.
  if (!isDraft(page) && (!existsSync(card) || pngSize(card)?.join("x") !== "1200x630")) fail(where, "Open Graph card is not a 1200x630 PNG");
  if (!og("image:alt") && og("image")) fail(where, "og:image has no alt text");
  for (const img of document.querySelectorAll("img")) {
    const src = img.getAttribute("src") ?? "";
    if (!img.hasAttribute("alt")) fail(where, `image ${src} has no alt attribute`);
    const t = src.endsWith(".png") ? target(src, path) : null;
    const [w, h] = [Number(img.getAttribute("width")), Number(img.getAttribute("height"))];
    const size = t && existsSync(file(t)) ? pngSize(file(t)) : null;
    if (size && w && h && Math.abs(w / h - size[0] / size[1]) > 0.01) fail(where, `image ${src} is ${w}x${h} in the page but ${size.join("x")} in the file`);
  }
  hreflangs.set(path, [...document.querySelectorAll("link[rel=alternate][hreflang]")].map((l) => l.getAttribute("href") ?? ""));
  // A draft gets its fingerprint when it is published; a local KANNADA_DRAFTS=1 build only reads it.
  if (!isDraft(page)) hashes.push({ path, hash: contentHash(readPage(html, path).markdown) });

  const md = document.querySelector('link[rel="alternate"][type="text/markdown"]')?.getAttribute("href");
  const mdTarget = md ? target(md, path) : null;
  if (!mdTarget || !existsSync(file(mdTarget))) fail(where, `markdown mirror ${md} is missing`);
  else if (!readFileSync(file(mdTarget), "utf8").includes(`# ${page.h1}`)) fail(where, "markdown mirror lacks the heading");

  for (const a of document.querySelectorAll("a[href], link[href], script[src], img[src]")) {
    const ref = a.getAttribute("href") ?? a.getAttribute("src") ?? "";
    if (ref.startsWith("#") || ref.startsWith("data:")) continue;
    const t = target(ref, path);
    if (t && !existsSync(file(t))) fail(where, `broken link ${ref}`);
    const direction = t && a.tagName === "A" && (page.lang ?? "en") === "en" ? DIRECTIONS.get(t) : undefined;
    const name = `${a.textContent} ${a.getAttribute("aria-label") ?? ""} ${a.getAttribute("title") ?? ""}`.replace(/\s+/g, " ");
    const named = [...DIRECTIONS.values()].filter((d) => name.toLowerCase().includes(d.toLowerCase()));
    if (direction && named.length && !named.includes(direction)) fail(where, `a link to ${ref} reads "${name.trim()}", which names another converter`);
  }
}

if (authorIds.size !== 1) fail("JSON-LD", `the author has ${authorIds.size} different @id values`);
for (const p of twinProblems(PAGES)) fail("PAGES", p);
for (const [path, links] of hreflangs) {
  for (const href of links) {
    const other = site ? new URL(href).pathname.slice(base.length) : href;
    if (other !== path && !hreflangs.get(other)?.includes(new URL(path.slice(1), site ?? "http://site/").href)) fail(path, `hreflang ${href} does not link back`);
  }
}

const llms = existsSync(file("/llms.txt")) ? readFileSync(file("/llms.txt"), "utf8") : "";
const sitemapXml = existsSync(file("/sitemap.xml")) ? readFileSync(file("/sitemap.xml"), "utf8") : "";
const libraryPaths = [HUB, ...SHELVES.flatMap((s) => shelfRoutes(s).map((r) => r.path))];
const full = existsSync(file("/llms-full.txt")) ? readFileSync(file("/llms-full.txt"), "utf8") : "";
for (const page of PAGES) {
  const mdPath = `${base}${pagePath(page.slug)}index.md`;
  if (!llms.includes(`${site ? site.origin : ""}${mdPath})`)) fail("/llms.txt", `does not list ${mdPath}`);
  if (!full.includes(`# ${page.h1}`)) fail("/llms-full.txt", `lacks ${page.h1}`);
}
const robots = existsSync(file("/robots.txt")) ? readFileSync(file("/robots.txt"), "utf8") : "";
if (!robots.includes("Allow: /")) fail("/robots.txt", "does not allow crawling");
if (site !== null) {
  if (!robots.includes(`Sitemap: ${new URL("sitemap.xml", site).href}`)) fail("/robots.txt", "does not name the sitemap");
  const map = sitemapXml;
  for (const page of PAGES) {
    const loc = new URL(pagePath(page.slug).slice(1), site).href;
    if (!new RegExp(`<loc>${loc.replace(/[.?*+^$[\]\\(){}|-]/g, "\\$&")}</loc><lastmod>\\d{4}-\\d{2}-\\d{2}T[^<]+</lastmod>`).test(map)) fail("/sitemap.xml", `lacks ${loc} with its lastmod; a lastmod needs ${HASH_FILE} committed with the page's current fingerprint`);
  }
  const locs = [...map.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1] ?? "");
  const docsCount = readdirSync(dist, { recursive: true }).filter((n) => /^docs[/\\](.+[/\\])?index\.html$/.test(String(n))).length;
  for (const page of PAGES) {
    const chart = page.kind === "reference" && page.chart ? new URL(chartPath(page.chart, "png").slice(1), site).href : null;
    if (chart && !map.includes(`<image:loc>${chart}</image:loc>`)) fail("/sitemap.xml", `lacks the chart ${chart}`);
  }
  const expected = PAGES.length + docsCount + libraryPaths.filter((p) => !isUnlisted(p)).length;
  if (locs.length !== expected) fail("/sitemap.xml", `${locs.length} URLs for ${expected} pages`);
  for (const loc of locs) if (/\.md$|\/404/.test(loc)) fail("/sitemap.xml", `lists ${loc}, which is not an indexable page`);
  // Over the daily Worker limit, a path that runs the Worker answers an error instead of the page.
  const workerFirst: string[] = JSON.parse(readFileSync(new URL("../wrangler.jsonc", import.meta.url), "utf8").replace(/^\s*\/\/.*$/gm, "")).assets.run_worker_first;
  for (const loc of locs) if (matchesGlobs(new URL(loc).pathname, workerFirst)) fail("/sitemap.xml", `lists ${loc}, which runs the Worker first`);
} else if (existsSync(file("/sitemap.xml"))) {
  fail("/sitemap.xml", "written without a site URL");
}

for (const css of readdirSync(join(dist, "_astro")).filter((n) => n.endsWith(".css"))) {
  for (const [, ref] of readFileSync(join(dist, "_astro", css), "utf8").matchAll(/url\(["']?([^"')]+)["']?\)/g)) {
    if (!ref || ref.startsWith("data:") || ref.startsWith("#")) continue;
    const t = target(ref, "/_astro/");
    if (t && !existsSync(file(t))) fail(`/_astro/${css}`, `broken url(${ref})`);
  }
}

const htmlFiles = readdirSync(dist, { recursive: true, withFileTypes: true }).filter((e) => e.isFile() && e.name.endsWith(".html"));
for (const e of htmlFiles) {
  const where = `/${relative(dist, join(e.parentPath, e.name)).split(sep).join("/")}`;
  const markup = readFileSync(join(e.parentPath, e.name), "utf8").replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/g, "");
  if (markup.includes("<!--")) fail(where, "an HTML comment, which reads as build notes in the page source");
  // A noindex page has no canonical, so an og:url could only name another page, such as the home page.
  if (markup.includes('<meta name="robots" content="noindex"') && markup.includes('property="og:url"')) fail(where, "og:url on a noindex page");
}

const built = htmlFiles
  .filter((e) => e.name === "index.html")
  .map((e) => `/${relative(dist, e.parentPath).split(sep).join("/")}/`.replace("//", "/"));
// Pages for invited people only must say noindex in their own markup.
for (const path of PRIVATE_PAGES) {
  const file = join(dist, path, "index.html");
  if (existsSync(file) && !readFileSync(file, "utf8").includes('<meta name="robots" content="noindex"')) fail(path, "private page without noindex");
}
for (const path of built) if (!isDocs(path) && !isLibraryPath(path) && !(PRIVATE_PAGES as readonly string[]).includes(path) && !PAGES.some((p) => pagePath(p.slug) === path)) fail(path, "built page with no entry in PAGES");

// The literature library: 1 page per text, its shelves and authors, and the hub; an unlisted page is noindex and in no index.
for (const path of built) if (isLibraryPath(path) && !libraryPaths.includes(path)) fail(path, "a library page the library does not list");
for (const path of libraryPaths) {
  const htmlFile = file(`${path}index.html`);
  if (!existsSync(htmlFile)) {
    fail(path, "library page was not built");
    continue;
  }
  const { document } = parseHTML(readFileSync(htmlFile, "utf8"));
  const title = document.querySelector("title")?.textContent ?? "";
  const description = document.querySelector('meta[name="description"]')?.getAttribute("content") ?? "";
  if (graphemes(description) < 70 || graphemes(description) > 160) fail(path, `description is ${graphemes(description)} characters`);
  for (const [seen, value, what] of [[titles, title, "title"], [descriptions, description, "description"]] as const) {
    if (seen.has(value)) fail(path, `same ${what} as ${seen.get(value)}`);
    seen.set(value, path);
  }
  if (document.querySelectorAll("h1").length !== 1) fail(path, `${document.querySelectorAll("h1").length} h1 elements`);
  if (!(document.querySelector('meta[http-equiv="content-security-policy"]')?.getAttribute("content") ?? "").includes("default-src 'none'")) fail(path, "no strict Content-Security-Policy");
  if (document.querySelector("[style]")) fail(path, "an inline style attribute, which the CSP blocks");
  const noindex = !!document.querySelector('meta[name="robots"][content="noindex"]');
  const unlisted = isUnlisted(path);
  if (noindex !== unlisted) fail(path, unlisted ? "an unlisted library page without noindex" : "noindex on a listed library page");
  if (unlisted && document.querySelector('link[rel="canonical"], script[type="application/ld+json"]')) fail(path, "canonical or JSON-LD on an unlisted page");
  if (!unlisted) {
    const graph: { "@type": string }[] = JSON.parse(document.querySelector('script[type="application/ld+json"]')?.textContent ?? "{}")["@graph"] ?? [];
    const types = graph.map((n) => n["@type"]);
    const text = !!document.querySelector("article[data-poem]");
    for (const t of [text ? "WebPage" : "CollectionPage", "BreadcrumbList", ...(text ? ["CreativeWork"] : [])]) if (!types.includes(t)) fail(path, `JSON-LD lacks ${t}`);
  }
  if (unlisted) {
    if (existsSync(file(markdownPath(path)))) fail(path, "a markdown mirror of an unlisted page");
    if (llms.includes(markdownPath(path))) fail("/llms.txt", `lists the unlisted ${path}`);
    if (full.includes(`Source: ${site ? new URL(path.slice(1), site).href : path}\n`)) fail("/llms-full.txt", `holds the unlisted ${path}`);
    if (sitemapXml.includes(`${path}</loc>`)) fail("/sitemap.xml", `lists the unlisted ${path}`);
  } else {
    const text = !!document.querySelector("article[data-poem]");
    // A text is only in the sitemap; the hub, shelves and author lists also have a mirror.
    if (existsSync(file(markdownPath(path))) === text) fail(path, text ? "a markdown mirror of a library text" : "no markdown mirror");
    hashes.push({ path, hash: contentHash(readPage(readFileSync(htmlFile, "utf8"), path).markdown) });
    if (site && !new RegExp(`<loc>${new URL(path.slice(1), site).href.replace(/[.?*+^$[\]\\(){}|-]/g, "\\$&")}</loc><lastmod>`).test(sitemapXml)) fail("/sitemap.xml", `lacks ${path} with its lastmod`);
  }
  for (const a of document.querySelectorAll("a[href], link[href], script[src], img[src]")) {
    const ref = a.getAttribute("href") ?? a.getAttribute("src") ?? "";
    if (ref.startsWith("#") || ref.startsWith("data:")) continue;
    const t = target(ref, path);
    if (t && !existsSync(file(t))) fail(path, `broken link ${ref}`);
  }
}
const indexVersion = parseHTML(existsSync(file(`${HUB}index.html`)) ? readFileSync(file(`${HUB}index.html`), "utf8") : "").document.querySelector("[data-search]")?.getAttribute("data-index");
if (!indexVersion || !existsSync(file(`/literature/search/${indexVersion}-meta.json`))) fail(HUB, "the search index the page names is missing");
for (const path of [HUB, ...SHELVES.map((s) => `/${s.id}/`)].filter((p) => !isUnlisted(p))) if (!llms.includes(`${base}${markdownPath(path)})`)) fail("/llms.txt", `does not list ${path}`);
// A listed library is linked from the home pages and from every page's header menu and footer.
if (INDEXED) {
  const homes = PAGES.filter((p) => p.kind === "home").map((p) => pagePath(p.slug));
  for (const path of [...homes, "/editor/", HUB, `/${SHELVES[0]!.id}/`]) {
    const { document } = parseHTML(readFileSync(file(`${path}index.html`), "utf8"));
    const link = `a[href="${base}${HUB}"]`;
    if (!document.querySelector(`#nav-more ${link}`) || !document.querySelector(`#nav-all ${link}`)) fail(path, "the header menu does not link the library");
    if (!document.querySelector(`.footer-nav ${link}`)) fail(path, "the footer does not link the library");
    if (homes.includes(path) && !document.querySelector(`.tool-band ${link}`)) fail(path, "the home page does not link the library");
    const expected = path === HUB ? "page" : isLibraryPath(path) ? "true" : null;
    if (document.querySelector(`#nav-more ${link}`)!.getAttribute("aria-current") !== expected) fail(path, `the header menu's library link is not marked ${expected ?? "unmarked"}`);
  }
}

const recorded: PageHashes = JSON.parse(readFileSync(HASH_FILE, "utf8"));
for (const path of staleHashes(recorded, hashes)) fail(path, `text changed since ${HASH_FILE}; run npm run build, then npm run page-hashes, and commit it`);

// The developer docs are Starlight pages with their own layout, so they get the checks that apply to any page.
const docsPages = built.filter(isDocs);
for (const path of docsPages) {
  const html = readFileSync(file(`${path}index.html`), "utf8");
  const { document } = parseHTML(html);
  if (withInlineScriptHashes(html) !== html) fail(path, "an inline script whose hash the CSP lacks");
  const title = document.querySelector("title")?.textContent ?? "";
  if (!title.endsWith("| Open Kannada docs")) fail(path, `title is "${title}"`);
  const description = document.querySelector('meta[name="description"]')?.getAttribute("content") ?? "";
  if (graphemes(description) < 70 || graphemes(description) > 160) fail(path, `description is ${graphemes(description)} characters`);
  for (const [seen, value, what] of [[titles, title, "title"], [descriptions, description, "description"]] as const) {
    if (seen.has(value)) fail(path, `same ${what} as ${seen.get(value)}`);
    seen.set(value, path);
  }
  if (document.querySelectorAll("h1").length !== 1) fail(path, `${document.querySelectorAll("h1").length} h1 elements`);
  if (document.documentElement.getAttribute("lang") !== "en") fail(path, `html lang is ${document.documentElement.getAttribute("lang")}`);
  const csp = document.querySelector('meta[http-equiv="content-security-policy"]')?.getAttribute("content") ?? "";
  if (!csp.includes("default-src 'none'")) fail(path, "no strict Content-Security-Policy");
  for (const img of document.querySelectorAll("img")) if (!img.hasAttribute("alt")) fail(path, `image ${img.getAttribute("src")} has no alt attribute`);
  for (const a of document.querySelectorAll("a[href], link[href], script[src], img[src]")) {
    const ref = a.getAttribute("href") ?? a.getAttribute("src") ?? "";
    if (ref.startsWith("#") || ref.startsWith("data:")) continue;
    const t = target(ref, path);
    if (t && !existsSync(file(t))) fail(path, `broken link ${ref}`);
  }
}

if (problems.length) {
  console.error(problems.join("\n"));
  process.exit(1);
}
console.log(`SEO smoke: ${PAGES.length} pages${docsPages.length ? `, ${docsPages.length} docs pages` : ""} and ${libraryPaths.length} library pages${site ? ` at ${site.href}` : ""} look right.`);
