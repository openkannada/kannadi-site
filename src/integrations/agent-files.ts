// After the build: a markdown mirror next to every page, llms.txt,
// llms-full.txt, robots.txt, _redirects and, once the site has a URL, sitemap.xml.
// A library text is only in the sitemap: thousands of mirrors would pass the host's file limit.
import { readdir, readFile, writeFile } from "node:fs/promises";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

import type { AstroIntegration } from "astro";

import { chartPath } from "../content/charts.ts";
import { FONTS } from "../content/fonts.ts";
import { isLibraryPath, isUnlisted } from "../content/literature/shelves.ts";
import { PAGES } from "../content/pages.ts";
import { ORG, SITE, pagePath } from "../content/site.ts";
import { redirectsFile } from "../lib/edge.ts";
import { alternates } from "../lib/seo.ts";
import { contentHash, gitIn, HASH_FILE, lastmodsOf, type PageHashes } from "../lib/freshness.ts";
import {
  type BuiltPage,
  llmsFull,
  llmsIndex,
  markdownPath,
  mirror,
  readPage,
  robots,
  sitemap,
} from "../lib/agent-text.ts";
import { PRIVATE_PAGES } from "../content/review.ts";

const SKIP = new Set<string>(["/404/", ...PRIVATE_PAGES]);

async function htmlFiles(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { recursive: true, withFileTypes: true });
  return entries
    .filter((e) => e.isFile() && e.name === "index.html")
    .map((e) => join(e.parentPath, e.name))
    .sort();
}

/** A library page that shows 1 text, rather than a list of them. */
export function isLibraryText(html: string): boolean {
  return /<article[^>]*\sdata-poem[\s>]/.test(html);
}

/** "/nudi-to-unicode/" for dist/nudi-to-unicode/index.html, relative to the site base. */
function pathOf(dist: string, file: string): string {
  const dir = relative(dist, file).split(sep).slice(0, -1).join("/");
  return dir ? `/${dir}/` : "/";
}

export function agentFiles(): AstroIntegration {
  let site: URL | undefined;
  let root: URL;
  return {
    name: "kannadi-agent-files",
    hooks: {
      "astro:config:done": ({ config }) => {
        site = config.site ? new URL(config.base, config.site) : undefined;
        root = config.root;
      },
      "astro:build:done": async ({ dir, logger }) => {
        const dist = fileURLToPath(dir);
        const url = (path: string) => (site ? new URL(path.replace(/^\//, ""), site).href : path);
        const pages: BuiltPage[] = [];
        const texts: BuiltPage[] = [];
        for (const file of await htmlFiles(dist)) {
          const path = pathOf(dist, file);
          if (SKIP.has(path) || isUnlisted(path)) continue;
          const html = await readFile(file, "utf8");
          const page = readPage(html, path);
          if (isLibraryPath(path) && isLibraryText(html)) {
            texts.push(page);
            continue;
          }
          await writeFile(join(dist, markdownPath(path)), mirror(page, url(path)));
          pages.push(page);
        }
        pages.sort((a, b) => (a.path === "/" ? -1 : b.path === "/" ? 1 : a.path.localeCompare(b.path)));
        const info = {
          name: ORG.name,
          summary:
            `Free, open-source tools so that Kannada works properly on computers. The first is kannadi, a Kannada editor in the browser at /editor/: it converts text typed in the Nudi, Baraha and Akruti fonts to Unicode, types Kannada from English letters, marks what could not be converted, and saves Word, web, text and Nudi files. It runs on the visitor's device with the open-source kannadi library compiled to WebAssembly. /fonts/ has ${FONTS.length} free Kannada fonts to preview and download, among them our Neha Sans, Neha Serif and Gari, with a page per font. Spell check (/spell-check/), an English to Kannada dictionary (/dictionary/) and OCR for old print (/ocr/) each have a page with their measured results, and /ai-benchmark/ shows what Kannada costs in AI tokenizers.`,
          details: [
            `Source of the library: ${SITE.repository} (Rust, MIT OR Apache-2.0).`,
            "Every page apart from the literature library's text pages is also served as markdown at the same path plus index.md, and on requests that accept text/markdown, except for the library's list pages after the first.",
            "In browsers with WebMCP, every editor page registers 4 read-only tools that run the library on the page: convert_legacy_to_unicode, convert_unicode_to_legacy, transliterate and count_aksharas.",
          ],
          url,
        };
        const library = pages.filter((p) => isLibraryPath(p.path));
        const rest = pages.filter((p) => !isLibraryPath(p.path));
        // The library's list pages after the first add nothing an index needs.
        await writeFile(join(dist, "llms.txt"), llmsIndex(rest, info, library.filter((p) => !/\/\d+\/$/.test(p.path))));
        await writeFile(join(dist, "llms-full.txt"), llmsFull(rest, info));
        await writeFile(join(dist, "_redirects"), redirectsFile(pages.map((p) => p.path)));
        const map = site ? url("/sitemap.xml") : null;
        await writeFile(join(dist, "robots.txt"), robots(map));
        if (site) {
          const hashes: PageHashes = JSON.parse(await readFile(new URL(HASH_FILE, root), "utf8"));
          const git = gitIn(fileURLToPath(root));
          if (git(["rev-parse", "--is-shallow-repository"]).trim() === "true") {
            const message = "Shallow git clone: every page's lastmod is the date of the newest commit. Deploy from a full clone.";
            // Workers Builds publishes this sitemap, so wrong dates there would reach search engines and IndexNow.
            if (process.env.WORKERS_CI === "1") throw new Error(message);
            logger.warn(message);
          }
          const all = [...pages, ...texts];
          const current = new Map(all.map((p) => [p.path, contentHash(p.markdown)]));
          const dates = lastmodsOf(new Set(all.filter((p) => hashes[p.path] === current.get(p.path)).map((p) => current.get(p.path)!)), git);
          const lastmod = (p: BuiltPage) => (hashes[p.path] === current.get(p.path) ? dates.get(current.get(p.path)!) : undefined);
          const base = site;
          const languages = (p: BuiltPage) => {
            const page = PAGES.find((q) => pagePath(q.slug) === p.path);
            return page ? alternates(page, PAGES, base) : [];
          };
          const image = (p: BuiltPage) => {
            const page = PAGES.find((q) => pagePath(q.slug) === p.path);
            return page?.kind === "reference" && page.chart ? url(chartPath(page.chart, "png")) : undefined;
          };
          await writeFile(join(dist, "sitemap.xml"), sitemap(all.map((p) => ({ loc: url(p.path), lastmod: lastmod(p), alternates: languages(p), image: image(p) }))));
        }
        logger.info(`${pages.length} markdown mirrors, llms.txt and llms-full.txt${site ? `, sitemap.xml with ${pages.length + texts.length} pages` : ""}`);
      },
    },
  };
}
