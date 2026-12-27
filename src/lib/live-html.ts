// The live site's HTML as 1 compressed file, which every publish puts beside the pages, so the next deploy can
// read all of them in 1 request instead of asking the Worker for each.
import { constants, zstdCompressSync, zstdDecompressSync } from "node:zlib";

/** Where the site serves the file; wrangler.jsonc keeps this folder away from the Worker. */
export const PACK_PATH = "_deploy/live-html.zst";
/** Where a deploy keeps the live HTML it read, outside dist. */
export const LIVE_HTML_FILE = ".deploy/live-html.zst";
/** The key of the 404 page in a pack; every other key is a page's folder, "" for the home page. */
export const NOT_FOUND = "404.html";

const MAGIC = "live-html 1\n";
// Pages repeat the same header and footer, so a window far wider than 1 page shrinks them about 50 times.
const WINDOW_LOG = 27;

export type Pages = Map<string, Uint8Array>;

export function packPages(pages: Pages): Uint8Array {
  const entries = [...pages].sort(([a], [b]) => (a < b ? -1 : 1));
  const index = Buffer.from(JSON.stringify(entries.map(([dir, html]) => [dir, html.byteLength])));
  const size = Buffer.alloc(4);
  size.writeUInt32BE(index.byteLength);
  return zstdCompressSync(Buffer.concat([Buffer.from(MAGIC), size, index, ...entries.map(([, html]) => html)]), {
    params: {
      [constants.ZSTD_c_compressionLevel]: 9,
      [constants.ZSTD_c_enableLongDistanceMatching]: 1,
      [constants.ZSTD_c_windowLog]: WINDOW_LOG,
      [constants.ZSTD_c_checksumFlag]: 1,
    },
  });
}

/** The pages in a pack, or null when it is not a whole pack. */
export function unpackPages(pack: Uint8Array): Pages | null {
  try {
    const data = zstdDecompressSync(pack, { params: { [constants.ZSTD_d_windowLogMax]: WINDOW_LOG } });
    if (data.toString("utf8", 0, MAGIC.length) !== MAGIC) return null;
    let at = MAGIC.length + 4;
    const end = at + data.readUInt32BE(MAGIC.length);
    const index = JSON.parse(data.toString("utf8", at, end)) as [string, number][];
    at = end;
    const pages: Pages = new Map();
    for (const [dir, length] of index) {
      pages.set(dir, data.subarray(at, at + length));
      at += length;
    }
    return pages;
  } catch {
    return null;
  }
}

/** What `url` answers once it is 200, 404 or 429; after `tries` other answers, the last of them, or null for none. */
export async function settled(url: URL, tries = 4, pause = 1000): Promise<Response | null> {
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(url).catch(() => null);
    if ((res && [200, 404, 429].includes(res.status)) || attempt >= tries) return res;
    await res?.body?.cancel();
    await new Promise((r) => setTimeout(r, pause * attempt));
  }
}

/** What a page's address answered: its HTML, or null when the live site has no such page. */
export type Answer = { status: number; html: Uint8Array | null };

/**
 * Each page of `dirs` as the live site serves it, a few at a time. A 404 is a page the live site does not have. Any
 * other answer throws, since a deploy would otherwise put the 404 page at an address that works.
 */
export async function fetchPages(dirs: string[], ask: (dir: string) => Promise<Answer>, atOnce = 20): Promise<Pages> {
  const pages: Pages = new Map();
  const queue = [...dirs];
  const worker = async () => {
    for (let dir = queue.shift(); dir !== undefined; dir = queue.shift()) {
      const answer = await ask(dir);
      if (answer.html) pages.set(dir, answer.html);
      else if (answer.status !== 404) {
        queue.length = 0;
        throw new Error(`/${dir}${dir ? "/" : ""} answered ${answer.status || "nothing"}, so the live HTML is not complete.`);
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(atOnce, dirs.length) }, worker));
  return pages;
}
