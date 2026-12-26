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
});

test("a page that answers anything but itself or a 404 stops the deploy, and a 429 is not asked again", async () => {
  const pages = await fetchPages(["", "new"], async (dir) => (dir ? { status: 404, html: null } : { status: 200, html: bytes("home") }));
  assert.deepEqual([...pages.keys()], [""]);

  let tries = 0;
  const flaky = await fetchPages(["a"], async () => (++tries === 1 ? { status: 503, html: null } : { status: 200, html: bytes("a") }));
  assert.equal(text(flaky.get("a")), "a", "1 failure is tried again");
  await assert.rejects(fetchPages(["a"], async () => ({ status: 0, html: null })), /\/a\/ answered nothing/);

  const asked: string[] = [];
  const limited = fetchPages(["a", "b", "c"], async (dir) => (asked.push(dir), { status: 429, html: null }), 1);
  await assert.rejects(limited, /\/a\/ answered 429/);
  assert.deepEqual(asked, ["a"]);
});

/** A live site of `files`, path to body, that counts what it is asked; anything else is its 404 page, or `other`. */
async function liveSite(t: TestContext, files: Map<string, string | Uint8Array>, other = 404) {
  const asked: string[] = [];
  const server: Server = createServer((req, res) => {
    const path = req.url ?? "";
    asked.push(path);
    const body = files.get(path);
    const type = path.endsWith("/") || body === undefined ? "text/html; charset=utf-8" : "application/octet-stream";
    res.writeHead(body === undefined ? other : 200, { "content-type": type }).end(body ?? "live 404");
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
    execFile(process.execPath, [script(name), ...args], { cwd }, (e, stdout, stderr) => resolve({ code: e ? Number(e.code) : 0, out: stdout + stderr })),
  );

const OLD = "/_astro/app.OLD12345.js";
const page = (words: string) => `<script src="${OLD}"></script>${words}`;

test("a deploy reads every live page in 1 request, and stages the old HTML with the file that holds it", async (t) => {
  const pack = packPages(new Map([["", bytes(page("old home"))], ["about", bytes(page("old about"))], [NOT_FOUND, bytes("old 404")]]));
  const live = await liveSite(t, new Map<string, string | Uint8Array>([[`/${PACK_PATH}`, pack], [OLD, "old script"]]));
  const root = build(t, { "": "new home", about: "new about", fresh: "new page" });

  for (const step of [["live-html.ts", "read", live.url], ["keep-assets.ts", live.url], ["live-html.ts", "pack"], ["stage.ts", "stage", live.url]] as const) {
    const { code, out } = await run(root, ...step);
    assert.equal(code, 0, out);
  }
  assert.deepEqual([...new Set(live.asked)].sort(), [OLD, `/${PACK_PATH}`], "no page is asked for");

  const stage = join(root, ".deploy/stage");
  assert.equal(readFileSync(join(stage, "about/index.html"), "utf8"), page("old about"));
  assert.throws(() => readFileSync(join(stage, "fresh/index.html")), "a new page waits for step 2");
  assert.equal(readFileSync(join(root, "dist", OLD), "utf8"), "old script");
  const stagedPack = unpackPages(readFileSync(join(stage, PACK_PATH)));
  assert.equal(text(stagedPack?.get("about")), page("old about"), "step 1's file holds the HTML that step 1 leaves live");
  assert.equal(stagedPack?.has("fresh"), false);
  const newPack = unpackPages(readFileSync(join(root, "dist", PACK_PATH)));
  assert.equal(text(newPack?.get("about")), "new about");
  assert.equal(text(newPack?.get(NOT_FOUND)), "new 404");
});

test("without the file a deploy asks for each page once", async (t) => {
  const live = await liveSite(t, new Map([["/", "old home"], ["/about/", "old about"]]));
  const root = build(t, { "": "new home", about: "new about", fresh: "new page" });
  const { code, out } = await run(root, "live-html.ts", "read", live.url);
  assert.equal(code, 0, out);
  assert.equal(live.asked.length, new Set(live.asked).size, "nothing is asked twice");
  const saved = unpackPages(readFileSync(join(root, LIVE_HTML_FILE)));
  assert.deepEqual([...(saved?.keys() ?? [])].sort(), ["", NOT_FOUND, "about"]);
  assert.equal(text(saved?.get(NOT_FOUND)), "live 404");
});

test("over the daily request limit a deploy stops before it publishes anything", async (t) => {
  const live = await liveSite(t, new Map(), 429);
  const { code, out } = await run(build(t, { "": "new home" }), "live-html.ts", "read", live.url);
  assert.equal(code, 1);
  assert.match(out, /daily Worker requests/);
});

test("with no live site the new build goes out as it is", async (t) => {
  const live = await liveSite(t, new Map(), 530);
  const root = build(t, { "": "new home" });
  assert.equal((await run(root, "live-html.ts", "read", live.url)).code, 0);
  const staged = await run(root, "stage.ts", "stage", live.url);
  assert.equal(staged.code, 0, staged.out);
  assert.equal(readFileSync(join(root, ".deploy/stage/index.html"), "utf8"), "new home");
});

test("the file with the live HTML skips the Worker, and is read, then packed, before anything is published", () => {
  const config = readFileSync(new URL("../wrangler.jsonc", import.meta.url), "utf8");
  assert.match(config, /"run_worker_first": \[[^\]]*"!\/_deploy\/\*"/);
  assert.ok(PACK_PATH.startsWith("_deploy/"));
  const lines = deploySteps(new URL("https://openkannada.org/"), true).map((s) => s.args.join(" "));
  const at = (start: string) => lines.findIndex((l) => l.startsWith(start));
  const order = ["scripts/live-html.ts read", "scripts/keep-assets.ts", "scripts/live-html.ts pack", "scripts/stage.ts stage", "--no -- wrangler deploy"].map(at);
  assert.ok(order[0]! >= 0);
  assert.deepEqual(order, [...order].sort((a, b) => a - b));
});
