// A deploy in 2 steps, so no page names a build file the edge does not serve yet. Step 1 publishes the new build
// with the live HTML, which names only files that step 1 also carries; step 2 publishes the new build as is:
//   node scripts/stage.ts stage <site URL> [dist] [stage]
//   node scripts/stage.ts wait <site URL> [dist] [tries] [seconds apart] [seconds to settle]
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";

import { assetRefs, keepAssets } from "../src/lib/assets.ts";
import { LIVE_HTML_FILE, NOT_FOUND, PACK_PATH, packPages, type Pages, settled, unpackPages } from "../src/lib/live-html.ts";

const [step, siteArg, distArg = "dist", ...rest] = process.argv.slice(2);
const site = new URL(siteArg ?? "");
const dist = distArg;
const sleep = (seconds: number) => new Promise((r) => setTimeout(r, seconds * 1000));

async function get(path: string, method = "GET"): Promise<Response | null> {
  try {
    return await fetch(new URL(path, site), { method });
  } catch {
    return null;
  }
}

function stop(message: string): never {
  console.error(message);
  process.exit(1);
}

if (step === "stage") {
  const stage = rest[0] ?? ".deploy/stage";
  rmSync(stage, { recursive: true, force: true });
  cpSync(dist, stage, { recursive: true });
  const pages = readdirSync(dist, { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile() && e.name === "index.html")
    .map((e) => relative(dist, e.parentPath).split(sep).join("/"));
  const live = existsSync(LIVE_HTML_FILE) ? unpackPages(readFileSync(LIVE_HTML_FILE)) : null;
  if (!live) stop(`${LIVE_HTML_FILE} holds no live HTML; run node scripts/live-html.ts read ${site.href} first.`);
  if (!live.has(NOT_FOUND)) {
    // Nothing live answers: a first deploy, or a site that is down. The new build goes out as is.
    console.warn("Warning: no live page answered, so step 1 publishes the new build as is.");
    process.exit(0);
  }
  const staged: Pages = new Map();
  for (const dir of pages) {
    const html = live.get(dir);
    const file = join(stage, dir, "index.html");
    if (html) {
      writeFileSync(file, html);
      staged.set(dir, html);
    } else {
      // A new page waits for step 2 behind the live 404 page.
      rmSync(file);
    }
  }
  const unpublished = pages.length - staged.size;
  staged.set(NOT_FOUND, live.get(NOT_FOUND) ?? new Uint8Array());
  writeFileSync(join(stage, NOT_FOUND), staged.get(NOT_FOUND) ?? "");
  // If step 2 never runs, the next deploy must read the HTML that step 1 left live.
  mkdirSync(dirname(join(stage, PACK_PATH)), { recursive: true });
  writeFileSync(join(stage, PACK_PATH), packPages(staged));
  // Every file the staged HTML names goes out in both steps, whatever an earlier step kept.
  const folder = join(stage, "_astro");
  mkdirSync(folder, { recursive: true });
  const refs = [...staged.values()].flatMap((html) => assetRefs(new TextDecoder().decode(html)));
  const { files, failed } = await keepAssets(refs, new Set(readdirSync(folder)), async (ref) => {
    const res = await settled(new URL(ref, site), 4, Number(process.env.LIVE_HTML_PAUSE_MS ?? 1000));
    if (res?.status !== 200 && res?.status !== 404) stop(`${ref} answered ${res?.status ?? "nothing"}, so step 1 would name a build file it does not carry. Deploy again.`);
    return res.ok ? new Uint8Array(await res.arrayBuffer()) : null;
  });
  for (const [name, body] of files) {
    writeFileSync(join(folder, name), body);
    writeFileSync(join(dist, "_astro", name), body);
  }
  if (failed.length) console.warn(`Warning: the live site named ${failed.length} build files it did not serve: ${failed.join(", ")}`);
  console.log(`Staged the live HTML of ${staged.size - 1} pages and the 404 page; ${unpublished} new pages wait for step 2; ${files.size} more live build files kept.`);
} else if (step === "wait") {
  const tries = Number(rest[0] ?? 24);
  const pause = Number(rest[1] ?? 5);
  const settle = Number(rest[2] ?? 30);
  const folder = join(dist, "_astro");
  const names = existsSync(folder) ? readdirSync(folder) : [];
  let missing = names;
  for (let attempt = 1; attempt <= tries && missing.length; attempt++) {
    const status = await Promise.all(missing.map(async (n) => ((await get(`_astro/${n}`, "HEAD"))?.status === 200 ? null : n)));
    missing = status.filter((n): n is string => n !== null);
    if (missing.length && attempt < tries) await sleep(pause);
  }
  if (missing.length) stop(`${missing.length} build files are still not served, so step 2 does not run: ${missing.join(", ")}`);
  // 1 location answering does not prove every location does; give the rest time to catch up.
  await sleep(settle);
  console.log(`All ${names.length} build files are served here; waited ${settle}s more for other locations.`);
} else {
  throw new Error("Usage: node scripts/stage.ts <stage|wait> <site URL> [dist] ...");
}
