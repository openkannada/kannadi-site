// Tests for the Worker's few paths and for _redirects, which the asset server answers without it: npm test
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { canonicalRedirect, handle, LIBRARY_MOVES, REDIRECTS, redirectsFile } from "../src/lib/edge.ts";

const assets = {
  fetch: async (input) => {
    const path = new URL(input instanceof Request ? input.url : String(input)).pathname;
    if (path === "/a/") return new Response("<h1>A</h1>", { headers: { "content-type": "text/html" } });
    return new Response("", { status: 404 });
  },
};
const LIVE = { host: "openkannada.org", launched: true };
const get = (url, init = {}, options = LIVE) => handle(new Request(url, init), assets, options);

test("every other host and plain http go to https://openkannada.org with the path and query kept", async () => {
  for (const from of ["https://www.openkannada.org/a/?q=1", "https://openkannada.com/a/?q=1", "https://www.openkannada.com/a/?q=1", "http://openkannada.org/a/?q=1"]) {
    const r = await get(from);
    assert.equal(r.status, 301, from);
    assert.equal(r.headers.get("location"), "https://openkannada.org/a/?q=1", from);
  }
  assert.equal(canonicalRedirect(new URL("https://openkannada.org/a/"), "openkannada.org"), null);
  assert.equal(canonicalRedirect(new URL("http://localhost:8787/a/"), "openkannada.org"), null, "wrangler dev answers as itself");
});

test("a branch Preview answers on its own host and is never indexed", async () => {
  const preview = { host: "openkannada.org", launched: true, preview: true };
  const page = await get("https://workers-builds-openkannada.prasad-personal.workers.dev/a/", {}, preview);
  assert.equal(page.status, 200);
  assert.equal(await page.text(), "<h1>A</h1>");
  assert.equal(page.headers.get("x-robots-tag"), "noindex");
  const production = await get("https://workers-builds-openkannada.prasad-personal.workers.dev/a/");
  assert.equal(production.status, 301, "production never answers on another host");
});

test("before launch every response says noindex, and after launch none does", async () => {
  const before = await get("https://openkannada.org/a/", {}, { host: "openkannada.org", launched: false });
  assert.equal(before.headers.get("x-robots-tag"), "noindex");
  const missing = await get("https://openkannada.org/nothing", {}, { host: "openkannada.org", launched: false });
  assert.equal(missing.headers.get("x-robots-tag"), "noindex");
  const after = await get("https://openkannada.org/a/");
  assert.equal(after.headers.get("x-robots-tag"), null);
});

test("the site is launched: pages are indexable, and only the form endpoint says noindex", async () => {
  const { LIVE: live } = await import("../src/content/site.ts");
  assert.equal(live.launched, true, "launched on 22 November 2026");
  assert.equal(live.origin, `https://${live.host}`);
  const { default: worker } = await import("../worker/index.ts");
  const res = await worker.fetch(new Request("https://openkannada.org/a/"), { ASSETS: assets });
  assert.equal(res.headers.get("x-robots-tag"), null);
  const api = await worker.fetch(new Request("https://openkannada.org/api/interest", { method: "POST", body: "{}" }), { ASSETS: assets });
  assert.equal(api.headers.get("x-robots-tag"), "noindex", "the form endpoint stays out of search");
  const moved = await worker.fetch(new Request("https://www.openkannada.org/a/?q=1"), { ASSETS: assets });
  assert.equal(moved.headers.get("location"), "https://openkannada.org/a/?q=1");
});

/** Cloudflare's reading of _redirects: the static line for the exact path, else the first dynamic line that matches, with the query kept. */
function follow(file: string, url: string): [number, string] | null {
  const { pathname, search } = new URL(url);
  const rules = file.trimEnd().split("\n").map((line) => line.split(" ") as [string, string, string]);
  const exact = rules.find(([from]) => !from.includes("*") && from === pathname);
  if (exact) return [Number(exact[2]), `${exact[1]}${search}`];
  for (const [from, to, status] of rules.filter(([f]) => f.includes("*"))) {
    const m = new RegExp(`^${from.split("*").map(RegExp.escape).join("(.*)")}$`).exec(pathname);
    if (m) return [Number(status), `${to.replace(":splat", m[1]!)}${search}`];
  }
  return null;
}

const PAGES = ["/", "/brand/", "/kn/", "/editor/", "/vachanagalu/basavanna/"];
const file = redirectsFile(PAGES);

test("_redirects stays inside Cloudflare's limits of 2,000 static and 100 dynamic lines", () => {
  const lines = file.trimEnd().split("\n");
  assert.ok(lines.filter((l) => !l.includes("*")).length <= 2000);
  assert.ok(lines.filter((l) => l.includes("*")).length <= 100);
  assert.ok(lines.findIndex((l) => l.includes("*")) > lines.findLastIndex((l) => !l.includes("*")), "static lines come first");
  assert.throws(() => redirectsFile(Array.from({ length: 2001 }, (_, i) => `/p${i}/`)), /2,000/);
});

test("/names-and-logos/ and its Kannada address answer 301 to the brand page from every path under them, with the query kept", () => {
  assert.deepEqual(REDIRECTS, { "/names-and-logos/": "/brand/", "/kn/names-and-logos/": "/kn/brand/", "/downloads/": "/fonts/" });
  for (const [from, to] of [
    ["https://openkannada.org/names-and-logos/", "/brand/"],
    ["https://openkannada.org/names-and-logos/?utm_source=x&a=1", "/brand/?utm_source=x&a=1"],
    ["https://openkannada.org/names-and-logos", "/brand/"],
    ["https://openkannada.org/names-and-logos/index.md", "/brand/index.md"],
    ["https://openkannada.org/names-and-logos/logo.svg", "/brand/logo.svg"],
    ["https://openkannada.org/kn/names-and-logos/?q=1", "/kn/brand/?q=1"],
    ["https://openkannada.org/kn/names-and-logos", "/kn/brand/"],
  ]) assert.deepEqual(follow(file, from), [301, to], from);
  for (const path of ["/brand/", "/names-and-logos-old/", "/x/names-and-logos/"]) assert.equal(follow(file, `https://openkannada.org${path}`), null, path);
});

test("/downloads/ answers 301 to the fonts page, where the downloads are", () => {
  assert.equal(REDIRECTS["/downloads/"], "/fonts/");
  for (const [from, to] of [
    ["https://openkannada.org/downloads/", "/fonts/"],
    ["https://openkannada.org/downloads", "/fonts/"],
    ["https://openkannada.org/downloads/?utm_source=x", "/fonts/?utm_source=x"],
  ]) assert.deepEqual(follow(file, from), [301, to], from);
});

test("a library text that moved answers 301 from its path, its path without the slash and its index.md; a held text answers 302 to its list", () => {
  const moved = JSON.parse(readFileSync(new URL("../data/literature/moved.json", import.meta.url), "utf8")) as Record<string, string>;
  assert.ok(Object.keys(moved).length >= 100);
  assert.deepEqual([...LIBRARY_MOVES], Object.entries(moved));
  for (const [from, to] of Object.entries(moved)) {
    const status = from.startsWith(to) ? 302 : 301;
    assert.deepEqual(follow(file, `https://openkannada.org${from}`), [status, to], from);
    assert.deepEqual(follow(file, `https://openkannada.org${from.slice(0, -1)}?q=1`), [status, `${to}?q=1`], from);
    assert.deepEqual(follow(file, `https://openkannada.org${from}index.md`), [status, `${to}index.md`], from);
  }
  assert.deepEqual(follow(file, "https://openkannada.org/vachanagalu/basavanna/adiyalagali/"), [301, "/vachanagalu/basavanna/aratavadagittenna/"]);
  assert.deepEqual(follow(file, "https://openkannada.org/vachanagalu/basavanna/tanuva-nosi-manava/index.md"), [302, "/vachanagalu/basavanna/index.md"]);
  assert.equal(follow(file, "https://openkannada.org/vachanagalu/basavanna/adiyalagali-2/"), null, "only that text");
});

test("a page's path without its slash answers 301, and the page itself never redirects", () => {
  for (const page of PAGES.filter((p) => p !== "/")) {
    assert.deepEqual(follow(file, `https://openkannada.org${page.slice(0, -1)}?q=1`), [301, `${page}?q=1`], page);
    assert.equal(follow(file, `https://openkannada.org${page}`), null, page);
  }
  assert.equal(follow(file, "https://openkannada.org/"), null);
});
