import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { type TestContext, test } from "node:test";
import { fileURLToPath } from "node:url";

import { deploySteps } from "../src/lib/deploy.ts";
import { matchesGlobs } from "../src/lib/edge.ts";
import { fetchPages, LIVE_HTML_FILE, NOT_FOUND, PACK_PATH, packPages, unpackPages } from "../src/lib/live-html.ts";

const bytes = (s: string) => new Uint8Array(Buffer.from(s));
const text = (b: Uint8Array | undefined) => (b ? Buffer.from(b).toString() : undefined);
const script = (name: string) => fileURLToPath(new URL(`../scripts/${name}`, import.meta.url));

test("a pack holds every page as it was, and a broken one is not read", () => {
  const pages = new Map([["", bytes("<p>home</p>")], ["kn/about", bytes("<p>ಕನ್ನಡ</p>")], ["empty", bytes("")], [NOT_FOUND, bytes("<p>not here</p>")]]);
  const pack = packPages(pages);
  assert.deepEqual([...(unpackPages(pack) ?? [])].map(([d, h]) => [d, text(h)]).sort(), [...pages].map(([d, h]) => [d, text(h)]).sort());
  assert.equal(unpackPages(pack.subarray(0, pack.byteLength - 5)), null, "cut short");
  assert.equal(unpackPages(bytes("<!DOCTYPE html>")), null, "another file");
  for (let i = 12; i < pack.byteLength; i += 7) {
    const bad = Uint8Array.from(pack);
    bad[i]! ^= 1;
    const read = unpackPages(bad);
    if (read) assert.deepEqual([...read].map(([d, h]) => [d, text(h)]).sort(), [...pages].map(([d, h]) => [d, text(h)]).sort(), `a changed byte at ${i} reads as other HTML`);
  }
});

test("a page that answers anything but itself or a 404 stops the deploy at once", async () => {
  const pages = await fetchPages(["", "new"], async (dir) => (dir ? { status: 404, html: null } : { status: 200, html: bytes("home") }));
  assert.deepEqual([...pages.keys()], [""]);
  await assert.rejects(fetchPages(["a"], async () => ({ status: 0, html: null })), /\/a\/ answered nothing/);
  const asked: string[] = [];
  const limited = fetchPages(["a", "b", "c"], async (dir) => (asked.push(dir), { status: 429, html: null }), 1);
  await assert.rejects(limited, /\/a\/ answered 429/);
  assert.deepEqual(asked, ["a"]);
});

type Reply = { status: number; body?: string | Uint8Array; type?: string };
const ok = (body: string | Uint8Array): Reply => ({ status: 200, body });
const LIVE_404: Reply = { status: 404, body: "live 404" };

/** A live site of `files`, path to body, that counts what it is asked. `first` answers a path's first requests, and `other` any other path. */
async function liveSite(t: TestContext, files: Record<string, string | Uint8Array>, { other = LIVE_404, first = {} as Record<string, number[]>, types = {} as Record<string, string> } = {}) {
  const asked: string[] = [];
  const server: Server = createServer((req, res) => {
    const path = req.url ?? "";
    asked.push(path);
    const early = first[path]?.shift();
    if (early === 0) return void req.socket.destroy();
    const { status, body, type }: Reply = early ? { status: early } : path in files ? ok(files[path]!) : other;
    res.writeHead(status, { "content-type": type ?? types[path] ?? (path.endsWith("/") ? "text/html; charset=utf-8" : "application/octet-stream") }).end(body);
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  t.after(() => server.close());
  return { asked, url: `http://127.0.0.1:${(server.address() as AddressInfo).port}/` };
}

function build(t: TestContext, pages: Record<string, string>): string {
  const root = mkdtempSync(join(tmpdir(), "live-html-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const [dir, html] of Object.entries({ ...pages })) {
    mkdirSync(join(root, "dist", dir), { recursive: true });
    writeFileSync(join(root, "dist", dir, "index.html"), html);
  }
  writeFileSync(join(root, "dist/404.html"), "new 404");
  mkdirSync(join(root, "dist/_astro"));
  return root;
}

const run = (cwd: string, name: string, ...args: string[]) =>
  new Promise<{ code: number; out: string }>((resolve) =>
    execFile(process.execPath, [script(name), ...args], { cwd, env: { ...process.env, LIVE_HTML_PAUSE_MS: "1" } }, (e, stdout, stderr) => resolve({ code: e ? Number(e.code) : 0, out: stdout + stderr })),
  );

const OLD = "/_astro/app.OLD12345.js";
const page = (words: string) => `<script src="${OLD}"></script>${words}`;

const oldPack = () => packPages(new Map([["", bytes(page("old home"))], ["about", bytes(page("old about"))], [NOT_FOUND, bytes("old 404")]]));

test("a deploy reads every live page in 1 request, and stages the old HTML with the file that holds it", async (t) => {
  const live = await liveSite(t, { [`/${PACK_PATH}`]: oldPack(), [OLD]: "old script" });
  const root = build(t, { "": "new home", about: "new about", fresh: "new page" });
  writeFileSync(join(root, "dist/_redirects"), "/old/ /about/ 301\n");

  for (const step of [["live-html.ts", "read", live.url], ["keep-assets.ts", live.url], ["live-html.ts", "pack"], ["stage.ts", "stage", live.url]] as const) {
    const { code, out } = await run(root, ...step);
    assert.equal(code, 0, out);
    if (step[0] === "keep-assets.ts") assert.equal(readFileSync(join(root, "dist", OLD), "utf8"), "old script", "kept before the build is staged");
  }
  assert.deepEqual([...new Set(live.asked)].sort(), [OLD, `/${PACK_PATH}`], "no page is asked for");

  const stage = join(root, ".deploy/stage");
  assert.equal(readFileSync(join(stage, "about/index.html"), "utf8"), page("old about"));
  assert.equal(readFileSync(join(stage, NOT_FOUND), "utf8"), "old 404");
  assert.equal(readFileSync(join(stage, "_redirects"), "utf8"), "/old/ /about/ 301\n", "moved addresses redirect in both steps");
  assert.throws(() => readFileSync(join(stage, "fresh/index.html")), "a new page waits for step 2");
  const stagedPack = unpackPages(readFileSync(join(stage, PACK_PATH)));
  assert.equal(text(stagedPack?.get("about")), page("old about"), "step 1's file holds the HTML that step 1 leaves live");
  assert.equal(stagedPack?.has("fresh"), false);
  const newPack = unpackPages(readFileSync(join(root, "dist", PACK_PATH)));
  assert.equal(text(newPack?.get("about")), "new about");
  assert.equal(text(newPack?.get(NOT_FOUND)), "new 404");
});

test("without the file a deploy asks for each page once", async (t) => {
  const live = await liveSite(t, { "/": "old home", "/about/": "old about" });
  const root = build(t, { "": "new home", about: "new about", fresh: "new page" });
  const { code, out } = await run(root, "live-html.ts", "read", live.url);
  assert.equal(code, 0, out);
  assert.equal(live.asked.length, new Set(live.asked).size, "nothing is asked twice");
  const saved = unpackPages(readFileSync(join(root, LIVE_HTML_FILE)));
  assert.deepEqual([...(saved?.keys() ?? [])].sort(), ["", NOT_FOUND, "about"]);
  assert.equal(text(saved?.get(NOT_FOUND)), "live 404");
});

test("a short failure of a live site is tried again, and never taken for a first deploy", async (t) => {
  const probe = "/__a-page-that-does-not-exist__/";
  const live = await liveSite(t, { "/": "old home" }, { first: { [`/${PACK_PATH}`]: [503, 0], [probe]: [503], "/": [0] } });
  const root = build(t, { "": "new home" });
  const { code, out } = await run(root, "live-html.ts", "read", live.url);
  assert.equal(code, 0, out);
  assert.equal(text(unpackPages(readFileSync(join(root, LIVE_HTML_FILE)))?.get("")), "old home");
});

test("a live site that does not answer stops the deploy, unless it is said to be the first", async (t) => {
  const root = build(t, { "": "new home" });
  for (const live of [await liveSite(t, {}, { other: { status: 530 } }), await liveSite(t, {}, { other: { status: 404, body: "no such host", type: "text/plain" } })]) {
    rmSync(join(root, ".deploy"), { recursive: true, force: true });
    const { code, out } = await run(root, "live-html.ts", "read", live.url);
    assert.equal(code, 1, "a site that should be live");
    assert.match(out, /--first/);
    const unread = await run(root, "stage.ts", "stage", live.url);
    assert.equal(unread.code, 1, "nothing is staged without the live HTML");

    assert.equal((await run(root, "live-html.ts", "read", live.url, "dist", "--first")).code, 0);
    const staged = await run(root, "stage.ts", "stage", live.url);
    assert.equal(staged.code, 0, staged.out);
    assert.equal(readFileSync(join(root, ".deploy/stage/index.html"), "utf8"), "new home");
  }
});

test("a page that answers 200 with something other than HTML stops the deploy", async (t) => {
  const live = await liveSite(t, { "/": "a login page" }, { types: { "/": "application/json" } });
  const { code, out } = await run(build(t, { "": "new home" }), "live-html.ts", "read", live.url);
  assert.equal(code, 1);
  assert.match(out, /\/ answered 200/);
});

test("over the daily request limit a deploy stops before it publishes anything", async (t) => {
  const live = await liveSite(t, {}, { other: { status: 429 } });
  const { code, out } = await run(build(t, { "": "new home" }), "live-html.ts", "read", live.url, "dist", "--first");
  assert.equal(code, 1);
  assert.match(out, /daily Worker requests/);
  assert.equal(live.asked.length, 1, "asking again only spends more requests");
});

test("a pack that answers with a server error stops the deploy, and is not read as a site without one", async (t) => {
  const live = await liveSite(t, { "/": "old home" }, { first: { [`/${PACK_PATH}`]: [503, 503, 503, 503] } });
  const { code, out } = await run(build(t, { "": "new home" }), "live-html.ts", "read", live.url);
  assert.equal(code, 1);
  assert.match(out, /The file with the live HTML answered 503/);
  assert.ok(!live.asked.includes("/"), "no page is asked for");
});

test("stage stops when no live HTML was read", async (t) => {
  const live = await liveSite(t, {});
  const { code, out } = await run(build(t, { "": "new home" }), "stage.ts", "stage", live.url);
  assert.equal(code, 1);
  assert.match(out, /holds no live HTML/);
});

test("a pack too large for 1 static file stops the deploy", async (t) => {
  const root = build(t, { "": "new home" });
  process.env.LIVE_HTML_MAX_BYTES = "10";
  t.after(() => delete process.env.LIVE_HTML_MAX_BYTES);
  const { code, out } = await run(root, "live-html.ts", "pack");
  assert.equal(code, 1);
  assert.match(out, /over the 25 MiB/);
});

test("step 1 stops when a build file the live HTML names does not answer, and goes on when it is gone", async (t) => {
  for (const [other, want] of [[{ status: 503 }, 1], [LIVE_404, 0]] as const) {
    const live = await liveSite(t, { [`/${PACK_PATH}`]: oldPack() }, { other });
    const root = build(t, { "": "new home", about: "new about" });
    assert.equal((await run(root, "live-html.ts", "read", live.url)).code, 0);
    assert.equal((await run(root, "stage.ts", "stage", live.url)).code, want);
  }
});

test("the file with the live HTML skips the Worker, and is read, then packed, before anything is published", () => {
  const workerFirst = JSON.parse(readFileSync(new URL("../wrangler.jsonc", import.meta.url), "utf8").replace(/^\s*\/\/.*$/gm, "")).assets.run_worker_first;
  assert.ok(PACK_PATH.startsWith("_deploy/"));
  assert.ok(!matchesGlobs(`/${PACK_PATH}`, workerFirst));
  const headers = readFileSync(new URL("../public/_headers", import.meta.url), "utf8");
  assert.match(headers, /^\/_deploy\/\*\n  Content-Type: application\/zstd\n  X-Robots-Tag: noindex$/m);
  const reads = (launched: boolean) => deploySteps(new URL("https://openkannada.org/"), launched).some((s) => s.args.includes("--first"));
  assert.deepEqual([reads(true), reads(false)], [false, true], "only a site before launch may be missing");
  const lines = deploySteps(new URL("https://openkannada.org/"), true).map((s) => s.args.join(" "));
  const at = (start: string) => lines.findIndex((l) => l.startsWith(start));
  const order = ["scripts/live-html.ts read", "scripts/keep-assets.ts", "scripts/live-html.ts pack", "scripts/stage.ts stage", "--no -- wrangler deploy"].map(at);
  assert.ok(order[0]! >= 0);
  assert.deepEqual(order, [...order].sort((a, b) => a - b));
});
