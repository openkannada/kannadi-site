// Reads and writes the site's HTML as 1 file (src/lib/live-html.ts), so a deploy does not ask the Worker for every page:
//   node scripts/live-html.ts read <site URL> [dist] [--first]   saves the live HTML of dist's pages under .deploy;
//                                                               --first allows a site that is not live yet
//   node scripts/live-html.ts pack [dist]                        puts dist's HTML in dist as the file the next deploy reads
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";

import { type Answer, fetchPages, LIVE_HTML_FILE, NOT_FOUND, PACK_PATH, packPages, type Pages, settled, unpackPages } from "../src/lib/live-html.ts";

/** The largest static file Cloudflare takes. */
const MAX_FILE = Number(process.env.LIVE_HTML_MAX_BYTES ?? 25 * 1024 * 1024);

const first = process.argv.includes("--first");
const [step, ...args] = process.argv.slice(2).filter((a) => a !== "--first");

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
  const pause = Number(process.env.LIVE_HTML_PAUSE_MS ?? 1000);
  const get = (path: string) => settled(new URL(path, site), 4, pause);
  const isHtml = (res: Response) => res.headers.get("content-type")?.startsWith("text/html") ?? false;
  const none = (what: string, res: Response | null): Pages => {
    if (res?.status === 429) stop("The live site answers 429: the account is over its daily Worker requests. Deploy again after 00:00 UTC.");
    const answer = `${what} answered ${res?.status ?? "nothing"}`;
    if (!first) stop(`${answer}, so the live HTML cannot be read, and publishing without it could break open pages. Try again, or add --first for a site that is not live yet.`);
    console.warn(`Warning: ${answer}, so there is no live HTML to keep.`);
    return new Map();
  };
  const everyPage = async (): Promise<Pages> => {
    const missing = await get("__a-page-that-does-not-exist__/");
    if (missing?.status !== 404 || !isHtml(missing)) return none("The live 404 page", missing);
    console.log("No file with the live HTML, so asking for every page.");
    const ask = async (dir: string): Promise<Answer> => {
      const res = await get(dir ? `${dir}/` : "./");
      return { status: res?.status ?? 0, html: res?.ok && isHtml(res) ? new Uint8Array(await res.arrayBuffer()) : null };
    };
    const pages = await fetchPages(pageDirs(dist), ask).catch((e: Error) => stop(e.message));
    pages.set(NOT_FOUND, new Uint8Array(await missing.arrayBuffer()));
    return pages;
  };

  const file = await get(PACK_PATH);
  const packed = file?.ok ? unpackPages(new Uint8Array(await file.arrayBuffer())) : null;
  const pages = packed?.has(NOT_FOUND) ? packed : file?.ok || file?.status === 404 ? await everyPage() : none("The file with the live HTML", file);
  if (pages.size) console.log(`Read the live HTML of ${pages.size - 1} pages${pages === packed ? " from 1 file" : ""}.`);
  save(LIVE_HTML_FILE, packPages(pages));
} else if (step === "pack") {
  const dist = args[0] ?? "dist";
  const pages: Pages = new Map(pageDirs(dist).map((dir) => [dir, readFileSync(join(dist, dir, "index.html"))]));
  pages.set(NOT_FOUND, readFileSync(join(dist, "404.html")));
  const pack = packPages(pages);
  if (pack.byteLength > MAX_FILE) stop(`The packed HTML is ${pack.byteLength} bytes, over the 25 MiB Cloudflare takes for 1 file.`);
  save(join(dist, PACK_PATH), pack);
  console.log(`Packed the HTML of ${pages.size - 1} pages into ${(pack.byteLength / 1e6).toFixed(1)} MB.`);
} else {
  throw new Error("Usage: node scripts/live-html.ts <read|pack> ...");
}
