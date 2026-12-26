// Reads and writes the site's HTML as 1 file (src/lib/live-html.ts), so a deploy does not ask the Worker for every page:
//   node scripts/live-html.ts read <site URL> [dist]     saves the live HTML of dist's pages under .deploy
//   node scripts/live-html.ts pack [dist]                puts dist's HTML in dist as the file the next deploy reads
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";

import { type Answer, fetchPages, LIVE_HTML_FILE, MAX_PACK_BYTES, NOT_FOUND, PACK_PATH, packPages, type Pages, unpackPages } from "../src/lib/live-html.ts";

const [step, ...args] = process.argv.slice(2);

function stop(message: string): never {
  console.error(message);
  process.exit(1);
}

function save(file: string, body: Uint8Array): void {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, body);
}

const pageDirs = (dist: string): string[] =>
  readdirSync(dist, { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile() && e.name === "index.html")
    .map((e) => relative(dist, e.parentPath).split(sep).join("/"));

if (step === "read") {
  const site = new URL(args[0] ?? "");
  const dist = args[1] ?? "dist";
  const get = async (path: string): Promise<Response | null> => fetch(new URL(path, site)).catch(() => null);
  const isHtml = (res: Response) => res.headers.get("content-type")?.startsWith("text/html") ?? false;

  const file = await get(PACK_PATH);
  let pages: Pages | null = file?.ok ? unpackPages(new Uint8Array(await file.arrayBuffer())) : null;
  if (pages?.has(NOT_FOUND)) console.log(`Read the live HTML of ${pages.size - 1} pages from 1 file.`);
  else {
    const missing = await get("__a-page-that-does-not-exist__/");
    if (missing?.status === 429) stop("The live site answers 429: the account is over its daily Worker requests. Deploy again after 00:00 UTC.");
    if (missing?.status === 404 && isHtml(missing)) {
      console.log("No file with the live HTML, so asking for every page.");
      const ask = async (dir: string): Promise<Answer> => {
        const res = await get(dir ? `${dir}/` : "./");
        return { status: res?.status ?? 0, html: res?.ok && isHtml(res) ? new Uint8Array(await res.arrayBuffer()) : null };
      };
      try {
        pages = await fetchPages(pageDirs(dist), ask);
      } catch (e) {
        stop((e as Error).message);
      }
      pages.set(NOT_FOUND, new Uint8Array(await missing.arrayBuffer()));
      console.log(`Read the live HTML of ${pages.size - 1} pages.`);
    } else {
      // Nothing live answers: a first deploy, or a site that is down.
      pages = new Map();
      console.warn(`Warning: ${site.href} shows no live page, so there is no live HTML to keep.`);
    }
  }
  save(LIVE_HTML_FILE, packPages(pages));
} else if (step === "pack") {
  const dist = args[0] ?? "dist";
  const pages: Pages = new Map(pageDirs(dist).map((dir) => [dir, readFileSync(join(dist, dir, "index.html"))]));
  pages.set(NOT_FOUND, readFileSync(join(dist, "404.html")));
  const pack = packPages(pages);
  if (pack.byteLength > MAX_PACK_BYTES) stop(`The HTML of ${pages.size - 1} pages is ${pack.byteLength} bytes compressed, over Cloudflare's 25 MiB a file; split it.`);
  save(join(dist, PACK_PATH), pack);
  console.log(`Packed the HTML of ${pages.size - 1} pages into ${(pack.byteLength / 1e6).toFixed(1)} MB.`);
} else {
  throw new Error("Usage: node scripts/live-html.ts <read|pack> ...");
}
