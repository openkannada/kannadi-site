// Tests for markdown content negotiation: npm test
import assert from "node:assert/strict";
import { test } from "node:test";

import { canonicalRedirect, handle, movedTo, REDIRECTS } from "../src/lib/edge.ts";
import { markdownPathFor, prefersMarkdown } from "../src/lib/negotiate.ts";

test("markdown is served only to clients that ask for it over HTML", () => {
  assert.equal(prefersMarkdown("text/markdown"), true);
  assert.equal(prefersMarkdown("text/markdown, text/html;q=0.9"), true);
  assert.equal(prefersMarkdown("text/html, text/markdown;q=0.5"), false);
  assert.equal(prefersMarkdown("text/markdown;q=0.8, */*;q=0.9"), false);
  assert.equal(prefersMarkdown("text/markdown;q=0"), false);
  assert.equal(prefersMarkdown("text/html,application/xhtml+xml,*/*;q=0.8"), false);
  assert.equal(prefersMarkdown(null), false);
  assert.equal(markdownPathFor("/nudi-to-unicode/"), "/nudi-to-unicode/index.md");
  assert.equal(markdownPathFor("/llms.txt"), null);
});

const assets = {
  fetch: async (input) => {
    const path = new URL(input instanceof Request ? input.url : String(input)).pathname;
    if (path === "/a/index.md") return new Response("# A", { headers: { "content-type": "application/octet-stream", "x-robots-tag": "noindex" } });
    if (path === "/a/" || path === "/b/") return new Response("<h1>A</h1>", { headers: { "content-type": "text/html" } });
    if (path === "/a") return new Response(null, { status: 307, headers: { location: "/a/" } });
    return new Response("", { status: 404 });
  },
};
const LIVE = { host: "openkannada.org", launched: true };
const get = (url, init = {}, options = LIVE) => handle(new Request(url, init), assets, options);

test("the Worker answers markdown requests with the mirror and marks pages as varying by Accept", async () => {
  const md = await get("https://openkannada.org/a/", { headers: { accept: "text/markdown" } });
  assert.equal(md.headers.get("content-type"), "text/markdown; charset=utf-8");
  assert.equal(md.headers.get("vary"), "Accept");
  assert.equal(await md.text(), "# A");
  assert.equal(md.headers.get("x-robots-tag"), null, "the page served as markdown is still the page, not its noindex mirror file");
  const page = await get("https://openkannada.org/a/");
  assert.equal(await page.text(), "<h1>A</h1>");
  assert.equal(page.headers.get("vary"), "Accept");
  const missing = await get("https://openkannada.org/b/", { headers: { accept: "text/markdown" } });
  assert.equal(await missing.text(), "<h1>A</h1>");
  const head = await get("https://openkannada.org/a/", { method: "HEAD", headers: { accept: "text/markdown" } });
  assert.equal(head.status, 200);
  assert.equal(await head.text(), "");
});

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
  const moved = await get("https://workers-builds-openkannada.prasad-personal.workers.dev/names-and-logos/", {}, preview);
  assert.equal(moved.headers.get("location"), "/brand/");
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

test("a page's missing trailing slash is a permanent redirect", async () => {
  const res = await get("https://openkannada.org/a");
  assert.equal(res.status, 308);
  assert.equal(res.headers.get("location"), "/a/");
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

test("moved pages answer 301 to their new path, with the query kept, before launch too", async () => {
  assert.deepEqual(REDIRECTS, { "/names-and-logos/": "/brand/", "/kn/names-and-logos/": "/kn/brand/", "/downloads/": "/fonts/" });
  for (const [from, to] of [
    ["https://openkannada.org/names-and-logos/", "/brand/"],
    ["https://openkannada.org/names-and-logos/?utm_source=x&a=1", "/brand/?utm_source=x&a=1"],
    ["https://openkannada.org/names-and-logos", "/brand/"],
    ["https://openkannada.org/names-and-logos/index.md", "/brand/index.md"],
    ["https://openkannada.org/kn/names-and-logos/?q=1", "/kn/brand/?q=1"],
    ["https://openkannada.org/downloads/", "/fonts/"],
    ["https://openkannada.org/downloads", "/fonts/"],
  ]) {
    const r = await get(from, {}, { host: "openkannada.org", launched: false });
    assert.equal(r.status, 301, from);
    assert.equal(r.headers.get("location"), to, from);
    assert.equal(r.headers.get("x-robots-tag"), "noindex", from);
  }
  assert.equal(movedTo(new URL("https://openkannada.org/brand/")), null);
  assert.equal(movedTo(new URL("https://openkannada.org/names-and-logos-old/")), null, "only the path itself and what is under it");
  const library = new Map([["/vachanagalu/basavanna/adiyalagali/", "/vachanagalu/basavanna/aratavadagittenna/"]]);
  for (const [from, to] of [
    ["https://openkannada.org/vachanagalu/basavanna/adiyalagali/", "/vachanagalu/basavanna/aratavadagittenna/"],
    ["https://openkannada.org/vachanagalu/basavanna/adiyalagali", "/vachanagalu/basavanna/aratavadagittenna/"],
    ["https://openkannada.org/vachanagalu/basavanna/adiyalagali/index.md?q=1", "/vachanagalu/basavanna/aratavadagittenna/index.md?q=1"],
  ]) assert.equal(movedTo(new URL(from), library), to, from);
  assert.equal(movedTo(new URL("https://openkannada.org/vachanagalu/basavanna/adiyalagali-2/"), library), null, "only that text");
  assert.equal(movedTo(new URL("https://openkannada.org/vachanagalu/basavanna/"), library), null);
  const other = await get("https://www.openkannada.org/names-and-logos/?q=1");
  assert.equal(other.headers.get("location"), "https://openkannada.org/names-and-logos/?q=1", "the host is fixed first, then the path");
});

test("a library text that moved answers 301, and a text held for a reader answers 302 to its author's list", async () => {
  const moved = await get("https://openkannada.org/vachanagalu/basavanna/adiyalagali/");
  assert.equal(moved.status, 301);
  assert.equal(moved.headers.get("location"), "/vachanagalu/basavanna/aratavadagittenna/");
  for (const [from, to] of [
    ["https://openkannada.org/vachanagalu/basavanna/tanuva-nosi-manava/", "/vachanagalu/basavanna/"],
    ["https://openkannada.org/vachanagalu/basavanna/tanuva-nosi-manava/index.md", "/vachanagalu/basavanna/index.md"],
  ]) {
    const held = await get(from);
    assert.equal(held.status, 302, from);
    assert.equal(held.headers.get("location"), to, from);
  }
});
