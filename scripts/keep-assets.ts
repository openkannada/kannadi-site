// Before a deploy replaces the site, copies the live build files under /_astro/ that the new build lacks into
// dist/_astro, so a page already open, or HTML still cached, keeps its styles and scripts until the next deploy.
// It reads the live HTML that scripts/live-html.ts saved, and never stops a deploy: node scripts/keep-assets.ts <site URL> [dist]
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

import { assetRefs, KEPT_FILE, keepAssets } from "../src/lib/assets.ts";
import { LIVE_HTML_FILE, unpackPages } from "../src/lib/live-html.ts";

const site = new URL(process.argv[2] ?? "");
const dist = process.argv[3] ?? "dist";
const folder = join(dist, "_astro");
mkdirSync(folder, { recursive: true });
async function get(path: string): Promise<Response | null> {
  try {
    const res = await fetch(new URL(path, site));
    return res.ok ? res : null;
  } catch {
    return null;
  }
}

const live = existsSync(LIVE_HTML_FILE) ? unpackPages(readFileSync(LIVE_HTML_FILE)) : null;
const refs = [...(live?.values() ?? [])].flatMap((html) => assetRefs(new TextDecoder().decode(html)));
const { files, failed } = await keepAssets(refs, new Set(readdirSync(folder)), async (ref) => {
  const res = await get(ref);
  return res ? new Uint8Array(await res.arrayBuffer()) : null;
});
for (const [name, body] of files) writeFileSync(join(folder, name), body);
mkdirSync(dirname(KEPT_FILE), { recursive: true });
writeFileSync(KEPT_FILE, `${JSON.stringify([...files.keys()].map((n) => `/_astro/${n}`).sort(), null, 2)}\n`);

if (!refs.length) console.warn(`Warning: no live HTML names a build file, so nothing was kept. Normal on a first deploy.`);
if (failed.length) console.warn(`Warning: the live site named ${failed.length} build files it did not serve: ${failed.join(", ")}`);
console.log(`Kept ${files.size} live build files that this build lacks.`);
