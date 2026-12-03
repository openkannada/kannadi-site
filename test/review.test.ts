// Tests for reader review's Worker side on a real SQLite database: npm test
import assert from "node:assert/strict";
import { test } from "node:test";

import { REVIEW_RULES } from "../src/content/review.ts";
import { checkItem, normalizeText } from "../src/lib/review/items.ts";
import { handleReview, type ReviewEnv, reviewPage } from "../src/lib/review/handler.ts";
import { readFileSync } from "node:fs";
import { hashCode, newCode, normalizeCode, readSession, signSession } from "../src/lib/review/session.ts";
import { outcome } from "../src/lib/review/tsv.ts";
import { inviteFrom } from "../src/lib/review/client.ts";
import { reviewDb } from "./review-db.ts";

const SECRET = "s".repeat(40);
const ADMIN = "a".repeat(40);
const PNG = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAAAAAA6fptVAAAACklEQVR4nGNgAAAAAgABSK+kcQAAAABJRU5ErkJggg==";
const ORIGIN = "https://openkannada.org";
const T0 = new Date("2026-12-03T10:00:00Z");
const SITE_OPTS = { host: "openkannada.org", preview: false };

const human = (async () => Response.json({ success: true, hostname: "openkannada.org" })) as typeof fetch;
const bot = (async () => Response.json({ success: false })) as typeof fetch;
const elsewhere = (async () => Response.json({ success: true, hostname: "evil.example" })) as typeof fetch;

function item(batch: string, n: number, extra: Record<string, unknown> = {}) {
  const kind = { R1: "converter", R2: "converter", R12: "converter", R3: "dictionary", R8: "analysis", R11: "llm" }[batch];
  return { key: `${batch}/line-${n}`, batch, kind, position: n, ref: `file.tsv:${n}`, source: { image: { type: "image/png", data: PNG } }, output: { text: `ಪಠ್ಯ ${n}` }, ...extra };
}

/** A site with review open: a database, the secrets, and a clock and Turnstile the test controls. */
function site(opts: { turnstile?: typeof fetch; secret?: string; interleave?: boolean } = {}) {
  const db = reviewDb({ interleave: opts.interleave });
  const env: ReviewEnv = { DB: db, TURNSTILE_SECRET: opts.secret ?? "real-secret", REVIEW_SECRET: SECRET, REVIEW_ADMIN_TOKEN: ADMIN };
  const clock = { now: T0 };
  let turnstile = opts.turnstile ?? human;
  const call = (path: string, init: { method?: string; body?: unknown; cookie?: string; origin?: string | null; auth?: string } = {}) => {
    const headers: Record<string, string> = {};
    const text = init.body === undefined ? undefined : JSON.stringify(init.body);
    if (text !== undefined) {
      headers["content-type"] = "application/json";
      headers["content-length"] = String(new TextEncoder().encode(text).length);
    }
    if (init.cookie) headers.cookie = init.cookie;
    if (init.origin !== null && (init.method ?? "GET") === "POST") headers.origin = init.origin ?? ORIGIN;
    if (init.auth) headers.authorization = `Bearer ${init.auth}`;
    const req = new Request(`https://openkannada.org/api/review/${path}`, { method: init.method ?? "GET", headers, body: text });
    return handleReview(req, env, { host: "openkannada.org", siteKey: "0x4site", now: () => clock.now, fetcher: turnstile });
  };
  const admin = (path: string, method = "GET", body?: unknown) => call(`admin/${path}`, { method, body, auth: ADMIN, origin: null });
  const importItems = async (items: unknown[]) => (await admin("items", "POST", { items })).json();
  const invite = async (label = "Asha", batches?: string[]) => ((await (await admin("readers", "POST", { label, batches })).json()) as { code: string; id: number });
  const signIn = async (code: string) => {
    const res = await call("session", { method: "POST", body: { code, turnstile: "tok" } });
    const cookie = res.headers.get("set-cookie")?.split(";")[0] ?? "";
    return { res, cookie };
  };
  const reader = async (label = "Asha", batches?: string[]) => (await signIn((await invite(label, batches)).code)).cookie;
  const next = async (cookie: string, batch = "R1") => ((await (await call(`next?batch=${batch}`, { cookie })).json()) as { item: { id: number; key: string } | null }).item;
  const answer = (cookie: string, body: Record<string, unknown>) => call("answer", { method: "POST", body, cookie });
  return { db, env, clock, call, admin, importItems, invite, signIn, reader, next, answer, setTurnstile: (f: typeof fetch) => (turnstile = f) };
}

test("review stays closed without its database, the Turnstile secret or a long cookie secret", async () => {
  const s = site();
  for (const env of [{ ...s.env, DB: undefined }, { ...s.env, TURNSTILE_SECRET: undefined }, { ...s.env, REVIEW_SECRET: undefined }, { ...s.env, REVIEW_SECRET: "short" }]) {
    const res = await handleReview(new Request("https://openkannada.org/api/review/config"), env, { host: "openkannada.org", siteKey: "k" });
    assert.equal(res.status, 503);
  }
  assert.equal((await s.call("config")).status, 200);
});

test("/review/ is the 404 page while review is closed, and noindex while it is open", async () => {
  const pages: string[] = [];
  const edge = async (r: Request) => {
    pages.push(new URL(r.url).pathname);
    return new Response("page", { status: new URL(r.url).pathname === "/review/" ? 200 : 404 });
  };
  const closed = await reviewPage(new Request("https://openkannada.org/review/"), {}, edge, SITE_OPTS);
  assert.equal(closed.status, 404);
  assert.notEqual(pages.at(-1), "/review/", "the closed page is never read");
  const open = await reviewPage(new Request("https://openkannada.org/review/"), site().env, edge, SITE_OPTS);
  assert.equal(open.status, 200);
  assert.equal(open.headers.get("x-robots-tag"), "noindex");
  const other = await reviewPage(new Request("https://openkannada.org/reviews-of-fonts/"), {}, edge, SITE_OPTS);
  assert.equal(pages.at(-1), "/reviews-of-fonts/", "other paths pass through untouched");
  assert.equal(other.status, 404);
  const www = await reviewPage(new Request("https://www.openkannada.org/review/"), {}, edge, SITE_OPTS);
  assert.deepEqual([www.status, www.headers.get("location")], [301, "https://openkannada.org/review/"], "other hosts go to the canonical address first");
});

test("an invite code and a Turnstile check sign a reader in with an HttpOnly cookie", async () => {
  const s = site();
  const { code } = await s.invite("Neha");
  assert.match(code, /^[0-9A-Z]{4}-[0-9A-Z]{4}-[0-9A-Z]{4}-[0-9A-Z]{4}$/);
  const stored = s.db.sqlite.prepare("SELECT code_hash FROM review_readers").get() as { code_hash: string };
  assert.notEqual(stored.code_hash, code, "only the code's hash is stored");
  const { res, cookie } = await s.signIn(code.toLowerCase().replaceAll("-", " "));
  assert.equal(res.status, 200);
  assert.match(res.headers.get("set-cookie")!, /HttpOnly; Secure; SameSite=Strict/);
  assert.match(res.headers.get("set-cookie")!, /Path=\/api\/review\//);
  const me = (await (await s.call("me", { cookie })).json()) as { label: string; fresh: boolean };
  assert.equal(me.label, "Neha");
  assert.equal(me.fresh, true);
});

test("a wrong code, a failed Turnstile check or a check solved on another site signs no one in", async () => {
  const s = site();
  const { code } = await s.invite();
  const wrong = await s.signIn("0000-0000-0000-0000");
  assert.equal(wrong.res.status, 403);
  assert.equal(wrong.res.headers.get("set-cookie"), null);
  s.setTurnstile(bot);
  assert.equal((await s.signIn(code)).res.status, 403, "refuses a failed Turnstile check");
  s.setTurnstile(elsewhere);
  const other = await s.signIn(code);
  assert.equal(other.res.status, 403, "refuses a check solved on another site");
  assert.equal(other.res.headers.get("set-cookie"), null);
});

test("Cloudflare's Turnstile test secret works under wrangler dev, where tokens name example.com", async () => {
  const testHost = (async () => Response.json({ success: true, hostname: "example.com" })) as typeof fetch;
  const dev = site({ secret: "1x0000000000000000000000000000000AA", turnstile: testHost });
  assert.equal((await dev.signIn((await dev.invite()).code)).res.status, 200);
  const prod = site({ turnstile: testHost });
  assert.equal((await prod.signIn((await prod.invite()).code)).res.status, 403, "with the real secret, example.com is another site");
});

test("a forged or tampered cookie is refused, and a disabled reader is signed out", async () => {
  const s = site();
  const cookie = await s.reader();
  const [name, value] = cookie.split("=");
  const tampered = `${name}=${value!.replace(/^\d+/, "2")}`;
  assert.equal((await s.call("me", { cookie: tampered })).status, 401, "forged");
  const forged = `${name}=${await signSession("x".repeat(40), { reader: 1, checkedAt: T0.getTime() })}`;
  assert.equal((await s.call("me", { cookie: forged })).status, 401, "signed with another secret");
  assert.equal((await s.call("me", { cookie })).status, 200);
  assert.equal((await s.admin("readers/1/disable", "POST")).status, 200);
  const res = await s.call("me", { cookie });
  assert.equal(res.status, 401);
  assert.match(res.headers.get("set-cookie") ?? "", /Max-Age=0/);
  const again = await s.call("session", { method: "POST", body: { turnstile: "tok" }, cookie });
  assert.equal(again.status, 403, "a disabled reader cannot refresh their session");
});

test("an answer needs a Turnstile check from the last 12 hours; the cookie alone renews it", async () => {
  const s = site();
  await s.importItems([item("R1", 1), item("R1", 2)]);
  let cookie = await s.reader();
  const first = await s.next(cookie);
  s.clock.now = new Date(T0.getTime() + (REVIEW_RULES.checkHours * 3600 + 1) * 1000);
  const stale = await s.answer(cookie, { item: first!.id, verdict: "accept" });
  assert.equal(stale.status, 401);
  assert.deepEqual(await stale.json(), { error: "check" });
  s.setTurnstile(bot);
  assert.equal((await s.call("session", { method: "POST", body: { turnstile: "tok" }, cookie })).status, 403);
  s.setTurnstile(human);
  const renewed = await s.call("session", { method: "POST", body: { turnstile: "tok" }, cookie });
  assert.equal(renewed.status, 200);
  cookie = renewed.headers.get("set-cookie")!.split(";")[0]!;
  assert.equal((await s.answer(cookie, { item: first!.id, verdict: "accept" })).status, 200);
});

test("a reader's id is never reused, so an old cookie cannot become a newer reader", async () => {
  const s = site();
  const old = await s.reader("Removed");
  s.db.sqlite.exec("DELETE FROM review_readers");
  await s.invite("New");
  assert.equal((await s.call("me", { cookie: old })).status, 401);
});

test("posts from another origin are refused", async () => {
  const s = site();
  await s.importItems([item("R1", 1)]);
  const { code } = await s.invite();
  assert.equal((await s.call("session", { method: "POST", body: { code, turnstile: "t" }, origin: "https://evil.example" })).status, 403);
  assert.equal((await s.call("session", { method: "POST", body: { code, turnstile: "t" }, origin: null })).status, 403);
  const cookie = await s.reader("B");
  const it = await s.next(cookie);
  assert.equal((await s.call("answer", { method: "POST", body: { item: it!.id, verdict: "accept" }, cookie, origin: "https://evil.example" })).status, 403, "cross-origin");
  assert.equal((await s.call("session", { method: "POST", body: { code, turnstile: "t" }, origin: "http://localhost:8787" })).status, 403, "a local origin is refused on the real site");
  const body = JSON.stringify({ code, turnstile: "t" });
  const local = await handleReview(
    new Request("http://localhost:8787/api/review/session", { method: "POST", headers: { origin: "http://localhost:8787", "content-type": "application/json", "content-length": String(body.length) }, body }),
    s.env,
    { host: "openkannada.org", siteKey: "k", fetcher: human },
  );
  assert.equal(local.status, 200, "and allowed under wrangler dev");
});

test("the queue never repeats an item for a reader, and gives 2 readers different items first", async () => {
  const s = site();
  await s.importItems([item("R1", 2), item("R1", 1), item("R1", 3)]);
  const a = await s.reader("A");
  const b = await s.reader("B");
  const a1 = await s.next(a);
  assert.equal(a1!.key, "R1/line-1", "in batch order");
  await s.answer(a, { item: a1!.id, verdict: "accept" });
  const b1 = await s.next(b);
  assert.equal(b1!.key, "R1/line-2", "items no one has answered come first");
  const seen = [a1!.key];
  for (let i = 0; i < 2; i++) {
    const it = await s.next(a);
    assert.ok(it && !seen.includes(it.key), "never repeats");
    seen.push(it.key);
    await s.answer(a, { item: it.id, verdict: "unsure" });
  }
  assert.equal(await s.next(a), null, "done after every item");
  const me = (await (await s.call("me", { cookie: a })).json()) as { batches: { id: string; total: number; mine: number; untouched: number }[] };
  assert.deepEqual(me.batches, [{ id: "R1", name: "Nudi lines", total: 3, mine: 3, untouched: 0 }]);
});

test("a fix needs its correction, a fix equal to our text counts as correct, and a reader has 1 answer per item", async () => {
  const s = site();
  await s.importItems([item("R1", 1)]);
  const a = await s.reader();
  const it = await s.next(a);
  assert.equal((await s.answer(a, { item: it!.id, verdict: "fix", correction: "  " })).status, 400);
  assert.equal((await s.answer(a, { item: it!.id, verdict: "maybe" })).status, 400);
  assert.equal((await s.answer(a, { item: 999, verdict: "accept" })).status, 404);
  const same = await s.answer(a, { item: it!.id, verdict: "fix", correction: "ಪಠ್ಯ  1\u200B" });
  assert.deepEqual(await same.json(), { ok: true, verdict: "accept" });
  await s.answer(a, { item: it!.id, verdict: "fix", correction: "ಪಠ್ಯ ೧" });
  const rows = s.db.sqlite.prepare("SELECT verdict, correction FROM review_answers").all();
  assert.deepEqual(rows.map((r) => ({ ...r })), [{ verdict: "fix", correction: "ಪಠ್ಯ ೧" }], "counts 1 reader once, with their latest answer");
  const back = (await (await s.call(`item/${it!.id}`, { cookie: a })).json()) as { item: { answer: unknown } };
  assert.deepEqual(back.item.answer, { verdict: "fix", correction: "ಪಠ್ಯ ೧" }, "going back shows the reader's own answer");
});

test("a reader can save only so many answers a minute", async () => {
  const s = site();
  await s.importItems(Array.from({ length: 50 }, (_, i) => item("R1", i + 1)).slice(0, REVIEW_RULES.maxImport));
  const a = await s.reader();
  let last = 0;
  for (let i = 0; i <= REVIEW_RULES.answersPerMinute; i++) {
    const it = await s.next(a);
    last = (await s.answer(a, { item: it!.id, verdict: "accept" })).status;
  }
  assert.equal(last, 429, "limits how fast 1 reader saves");
  s.clock.now = new Date(T0.getTime() + 61_000);
  const it = await s.next(a);
  assert.equal((await s.answer(a, { item: it!.id, verdict: "accept" })).status, 200);
});

test("a reader invited for some batches sees and answers only those", async () => {
  const s = site();
  await s.importItems([item("R1", 1), item("R3", 1, { source: { text: "human", lang: "en" } })]);
  const r = await s.reader("Dictionary reader", ["R3"]);
  assert.equal(await s.next(r, "R1"), null);
  const r1 = s.db.sqlite.prepare("SELECT id FROM review_items WHERE batch = 'R1'").get() as { id: number };
  assert.equal((await s.call(`item/${r1.id}`, { cookie: r })).status, 404);
  assert.equal((await s.answer(r, { item: r1.id, verdict: "accept" })).status, 404);
  const me = (await (await s.call("me", { cookie: r })).json()) as { batches: { id: string }[] };
  assert.deepEqual(me.batches.map((b) => b.id), ["R3"]);
  assert.ok(await s.next(r, "R3"));
});

test("pictures are served only to signed-in readers, as images that cannot run script", async () => {
  const s = site();
  await s.importItems([item("R1", 1)]);
  const r = await s.reader();
  const it = (await (await s.call("next?batch=R1", { cookie: r })).json()) as { item: { source: { image: string } } };
  const path = it.item.source.image.replace("/api/review/", "");
  assert.equal((await s.call(path)).status, 401, "serves media only to readers");
  const res = await s.call(path, { cookie: r });
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("content-type"), "image/png");
  assert.equal(res.headers.get("content-security-policy"), "default-src 'none'");
  assert.equal(res.headers.get("x-content-type-options"), "nosniff");
});

test("import and invites need the admin token", async () => {
  const s = site();
  assert.equal((await s.call("admin/readers", { method: "POST", body: { label: "x" }, origin: null })).status, 401);
  assert.equal((await s.call("admin/export", { auth: "b".repeat(40) })).status, 401, "needs the admin token");
  const short = await handleReview(new Request("https://openkannada.org/api/review/admin/readers", { headers: { authorization: "Bearer " } }), { ...s.env, REVIEW_ADMIN_TOKEN: "" }, { host: "openkannada.org", siteKey: "k" });
  assert.equal(short.status, 503, "no admin endpoint answers without a long admin token");
});

test("import refuses bad items, caps a request, and a rerun keeps their answers", async () => {
  const s = site();
  const bad = (await s.admin("items", "POST", { items: [item("R1", 1), item("R1", 2, { source: { image: { type: "image/png", data: btoa("<svg/>") } } }), item("R9", 3)] })).status;
  assert.equal(bad, 400, "reports each bad line and stores none");
  assert.equal(s.db.sqlite.prepare("SELECT COUNT(*) AS n FROM review_items").get()!.n, 0);
  const tooMany = await s.admin("items", "POST", { items: Array.from({ length: REVIEW_RULES.maxImport + 1 }, (_, i) => item("R1", i)) });
  assert.equal(tooMany.status, 413, "caps the items in 1 request");
  assert.deepEqual(await s.importItems([item("R1", 1), item("R1", 2)]), { added: 2, skipped: 0, changed: [], retired: [] });
  const a = await s.reader();
  const it = await s.next(a);
  await s.answer(a, { item: it!.id, verdict: "fix", correction: "ಸರಿ" });
  assert.deepEqual(await s.importItems([item("R1", 1, { output: { text: "changed" } }), item("R1", 2), item("R1", 3)]), { added: 1, skipped: 2, changed: ["R1/line-1"], retired: [] }, "reports a stored item whose output changed");
  const kept = s.db.sqlite.prepare("SELECT i.output_text AS t, COUNT(a.item_id) AS n FROM review_items i LEFT JOIN review_answers a ON a.item_id = i.id WHERE i.key = 'R1/line-1'").get()!;
  assert.deepEqual({ ...kept }, { t: "ಪಠ್ಯ 1", n: 1 }, "keeps their answers and the item as first imported");
  assert.equal(s.db.sqlite.prepare("SELECT COUNT(*) AS n FROM review_media").get()!.n, 1, "a picture is stored once");
});

test("the TSV export gives each item's outcome, and every answer on request", async () => {
  const s = site();
  await s.importItems([1, 2, 3, 4, 5].map((n) => item("R1", n, n === 5 ? { output: { text: "ಓದುಗ\tಪಠ್ಯ\nಎರಡು" } } : {})));
  const a = await s.reader("A");
  const b = await s.reader("B");
  const id = (n: number) => (s.db.sqlite.prepare("SELECT id FROM review_items WHERE key = ?").get(`R1/line-${n}`) as { id: number }).id;
  await s.answer(a, { item: id(1), verdict: "accept" });
  await s.answer(b, { item: id(1), verdict: "accept" });
  await s.answer(a, { item: id(2), verdict: "fix", correction: "ಸರಿ ಪಠ್ಯ" });
  await s.answer(b, { item: id(2), verdict: "fix", correction: "ಸರಿ  ಪಠ್ಯ" });
  await s.answer(a, { item: id(3), verdict: "accept" });
  await s.answer(b, { item: id(3), verdict: "fix", correction: "ಬೇರೆ" });
  await s.answer(a, { item: id(4), verdict: "unsure", correction: "ಚಿತ್ರ ಮಸುಕು" });
  const tsv = await (await s.admin("export?batch=R1")).text();
  assert.ok(tsv.endsWith("\n"));
  const rows = tsv.slice(0, -1).split("\n").map((l) => l.split("\t"));
  assert.deepEqual(rows[0], ["key", "batch", "kind", "ref", "output", "status", "answer", "accepts", "fixes", "unsure", "readers", "notes"]);
  const byKey = Object.fromEntries(rows.slice(1).map((r) => [r[0], r]));
  assert.deepEqual(byKey["R1/line-1"]!.slice(5, 11), ["accepted", "ಪಠ್ಯ 1", "2", "0", "0", "1, 2"], "names readers by id");
  assert.deepEqual(byKey["R1/line-2"]!.slice(5, 7), ["fixed", "ಸರಿ ಪಠ್ಯ"], "2 fixes that differ only in spacing agree");
  assert.equal(byKey["R1/line-3"]![5], "conflict");
  assert.deepEqual([byKey["R1/line-4"]![5], byKey["R1/line-4"]![11]], ["unsure", "1: ಚಿತ್ರ ಮಸುಕು"]);
  assert.equal(byKey["R1/line-5"]![5], "open");
  assert.ok(rows.every((r) => r.length === 12), "tabs and line breaks inside text never split a row");
  const all = (await (await s.admin("export?batch=R1&answers=all")).text()).trimEnd().split("\n");
  assert.equal(all.length, 1 + 7);
  assert.deepEqual(all[0]!.split("\t"), ["key", "batch", "kind", "ref", "output", "reader", "verdict", "correction", "answered_at"]);
  assert.equal((await s.admin("export?batch=R99")).status, 400);
});

test("outcome reads 'not sure' as no vote", () => {
  assert.deepEqual(outcome("x", [{ verdict: "accept", correction: "" }, { verdict: "unsure", correction: "" }]), { status: "accepted", answer: "x" });
  assert.deepEqual(outcome("x", [{ verdict: "unsure", correction: "" }]), { status: "unsure", answer: "" });
});

test("items are checked field by field", () => {
  assert.equal(checkItem(item("R1", 1)).ok, true);
  assert.equal(checkItem({ ...item("R1", 1), kind: "llm" }).ok, false, "a batch holds 1 kind");
  assert.equal(checkItem({ ...item("R1", 1), key: "R2/x" }).ok, false, "a key starts with its batch");
  assert.equal(checkItem({ ...item("R1", 1), source: {} }).ok, false, "a source needs something to show");
  assert.equal(checkItem({ ...item("R1", 1), source: { link: "javascript:alert(1)" } }).ok, false, "links are https only");
  assert.equal(checkItem({ ...item("R1", 1), output: {} }).ok, false);
  assert.equal(checkItem({ ...item("R1", 1), source: { image: { type: "image/svg+xml", data: PNG } } }).ok, false, "no SVG");
  assert.equal(checkItem({ ...item("R1", 1), source: { image: { type: "image/png", data: btoa("<svg onload=alert(1)>") } } }).ok, false, "image bytes must match their type");
});

test("text is compared as a reader sees it, keeping ZWJ and ZWNJ", () => {
  assert.equal(normalizeText("ಕ\u200Bನ್ನಡ  \u00AD"), "ಕನ್ನಡ");
  assert.equal(normalizeText("ಕನ್\u200Dನಡ"), "ಕನ್\u200Dನಡ", "keeps joiners");
  assert.equal(normalizeText("ಕನ್\u200Cನಡ"), "ಕನ್\u200Cನಡ");
  assert.equal(normalizeText("a \n\n b"), "a\nb");
});

test("invite codes read the same however they are typed, and links carry them after #", async () => {
  assert.equal(normalizeCode("abcd-efgh io"), "ABCDEFGH10");
  assert.equal(await hashCode("7F3K-Q9TB"), await hashCode("7f3k q9tb"));
  const codes = new Set(Array.from({ length: 200 }, () => newCode()));
  assert.equal(codes.size, 200);
  for (const c of codes) assert.doesNotMatch(c, /[ILOU]/);
  assert.equal(inviteFrom("#invite=7F3K-Q9TB-2MXH-WD4R"), "7F3K-Q9TB-2MXH-WD4R");
  assert.equal(inviteFrom("#invite=<script>"), null);
  assert.equal(await readSession(SECRET, "1.2.abc", 0), null);
});

test("a session ends on the server after its cookie's lifetime, however old the cookie is", async () => {
  const s = site();
  const cookie = await s.reader();
  const day = 86400_000;
  s.clock.now = new Date(T0.getTime() + (REVIEW_RULES.sessionDays - 1) * day);
  assert.equal((await s.call("me", { cookie })).status, 200, "still signed in within the lifetime");
  s.clock.now = new Date(T0.getTime() + (REVIEW_RULES.sessionDays + 1) * day);
  const res = await s.call("me", { cookie });
  assert.equal(res.status, 401, "a cookie kept past its lifetime is refused");
  assert.match(res.headers.get("set-cookie") ?? "", /Max-Age=0/);
  assert.equal((await s.call("session", { method: "POST", body: { turnstile: "tok" }, cookie })).status, 403, "and cannot be renewed");
  assert.equal(await readSession(SECRET, cookie.split("=")[1], T0.getTime() + 5 * 365 * day), null);
});

test("the export leaves out readers' names and disabled readers' answers unless asked", async () => {
  const s = site();
  await s.importItems([item("R1", 1), item("R1", 2)]);
  const a = await s.reader("Asha Rao");
  const b = await s.reader("Banned");
  const id = (n: number) => (s.db.sqlite.prepare("SELECT id FROM review_items WHERE key = ?").get(`R1/line-${n}`) as { id: number }).id;
  await s.answer(a, { item: id(1), verdict: "unsure", correction: "ಮಸುಕು" });
  await s.answer(b, { item: id(1), verdict: "fix", correction: "ತಪ್ಪು" });
  await s.answer(b, { item: id(2), verdict: "fix", correction: "ತಪ್ಪು" });
  await s.admin("readers/2/disable", "POST");
  const rows = async (q: string) => (await (await s.admin(`export?batch=R1${q}`)).text()).slice(0, -1).split("\n").slice(1).map((l) => l.split("\t"));
  const plain = await rows("");
  assert.deepEqual(plain.map((r) => r[5]), ["unsure", "open"], "a disabled reader's answers count for nothing");
  assert.deepEqual([plain[0]![10], plain[0]![11]], ["1", "1: ಮಸುಕು"]);
  assert.ok(!(await (await s.admin("export?batch=R1&answers=all")).text()).includes("Asha"), "no name in any default export");
  const labeled = await rows("&labels=1");
  assert.deepEqual([labeled[0]![10], labeled[0]![11]], ["Asha Rao", "Asha Rao: ಮಸುಕು"], "names on request");
  const withDisabled = await rows("&disabled=include");
  assert.deepEqual(withDisabled.map((r) => r[5]), ["fixed", "fixed"], "disabled readers' answers on request");
});

test("a full import retires the items it no longer has and brings them back when it has them again", async () => {
  const s = site();
  await s.importItems([item("R1", 1), item("R1", 2), item("R1", 3), item("R3", 1, { source: { text: "x", lang: "en" } })]);
  const a = await s.reader("A");
  const b = await s.reader("B");
  const id3 = (s.db.sqlite.prepare("SELECT id FROM review_items WHERE key = 'R1/line-3'").get() as { id: number }).id;
  assert.equal((await s.answer(b, { item: id3, verdict: "fix", correction: "ಸರಿ" })).status, 200);
  assert.equal((await s.admin("retire", "POST", { batch: "R1", keys: [] })).status, 400, "an empty list never retires a whole batch");
  assert.equal((await s.admin("retire", "POST", { batch: "R1", keys: ["R3/line-1"] })).status, 400, "keys must be in the batch");
  assert.deepEqual(await (await s.admin("retire", "POST", { batch: "R1", keys: ["R1/line-1", "R1/line-2"] })).json(), { retired: 1, restored: 0 });
  const seen: string[] = [];
  for (let it = await s.next(a); it && seen.length < 5; it = await s.next(a)) {
    seen.push(it.key);
    await s.answer(a, { item: it.id, verdict: "accept" });
  }
  assert.deepEqual(seen.sort(), ["R1/line-1", "R1/line-2"], "the queue skips a retired item");
  assert.equal((await s.call(`item/${id3}`, { cookie: a })).status, 404);
  assert.equal((await s.answer(a, { item: id3, verdict: "accept" })).status, 404, "a retired item takes no answer");
  const me = (await (await s.call("me", { cookie: a })).json()) as { batches: { id: string; total: number }[] };
  assert.equal(me.batches.find((b) => b.id === "R1")!.total, 2, "progress counts live items");
  const keys = async () => (await (await s.admin("export")).text()).split("\n").slice(1).filter(Boolean).map((l) => l.split("\t")[0]);
  assert.deepEqual(await keys(), ["R1/line-1", "R1/line-2", "R3/line-1"], "the export leaves it out, and other batches are untouched");
  assert.deepEqual(await (await s.admin("retire", "POST", { batch: "R1", keys: ["R1/line-1", "R1/line-2", "R1/line-3"] })).json(), { retired: 0, restored: 1 });
  const back = (await (await s.call(`item/${id3}`, { cookie: b })).json()) as { item: { answer: { verdict: string } } };
  assert.equal(back.item.answer.verdict, "fix", "it comes back with its answers");
});

test("a database error answers 502, such as when the secret is set before the migration runs", async () => {
  const broken = { prepare: () => { throw new Error("D1_ERROR: no such table: review_readers"); }, batch: async () => [] };
  const env: ReviewEnv = { DB: broken as never, TURNSTILE_SECRET: "real-secret", REVIEW_SECRET: SECRET, REVIEW_ADMIN_TOKEN: ADMIN };
  const req = new Request("https://openkannada.org/api/review/session", { method: "POST", headers: { origin: ORIGIN, "content-type": "application/json", "content-length": "30" }, body: JSON.stringify({ code: "AAAA-BBBB", turnstile: "t" }) });
  const res = await handleReview(req, env, { host: "openkannada.org", siteKey: "k", fetcher: human });
  assert.equal(res.status, 502);
  assert.deepEqual(await res.json(), { error: "unavailable" });
});

test("the review migration runs again safely after its SQL was pasted into the console", () => {
  const s = site();
  assert.doesNotThrow(() => s.db.sqlite.exec(readFileSync(new URL("../migrations/0002_review.sql", import.meta.url), "utf8")));
});

test("a picture is served only for a live item in the reader's own batches", async () => {
  const s = site();
  const other = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYGD4DwABBAEAwS2OUAAAAABJRU5ErkJggg==";
  await s.importItems([item("R1", 1), item("R3", 1, { source: { text: "x", lang: "en" }, output: { image: { type: "image/png", data: other } } })]);
  const r3 = await s.reader("Dictionary reader", ["R3"]);
  const all = await s.reader("Everyone");
  const pic = (await s.next(all, "R1"))! as unknown as { source: { image: string } };
  const path = pic.source.image.replace("/api/review/", "");
  assert.equal((await s.call(path, { cookie: all })).status, 200);
  assert.equal((await s.call(path, { cookie: r3 })).status, 404, "a reader limited to R3 cannot fetch an R1 picture");
  await s.admin("retire", "POST", { batch: "R1", keys: ["R1/missing"] });
  assert.equal((await s.call(path, { cookie: all })).status, 404, "nor anyone a retired item's picture");
});

test("the answers-a-minute limit counts a save of the same item again", async () => {
  const s = site();
  await s.importItems([item("R1", 1)]);
  const a = await s.reader("A");
  const first = await s.next(a);
  const statuses: number[] = [];
  for (let i = 0; i <= REVIEW_RULES.answersPerMinute; i++) statuses.push((await s.answer(a, { item: first!.id, verdict: i % 2 ? "accept" : "unsure" })).status);
  assert.equal(statuses.at(-1), 429);
});

test("the answers-a-minute limit holds for saves sent at once", async () => {
  const s = site({ interleave: true });
  await s.importItems(Array.from({ length: REVIEW_RULES.maxImport }, (_, i) => item("R1", i + 1)));
  const b = await s.reader("B");
  const ids = (s.db.sqlite.prepare("SELECT id FROM review_items ORDER BY id").all() as { id: number }[]).map((r) => r.id);
  const at = await Promise.all(ids.map((id) => s.answer(b, { item: id, verdict: "accept" })));
  assert.equal(at.filter((r) => r.status === 200).length, REVIEW_RULES.answersPerMinute, "saves whose statements run in between each other's cannot all read the same count");
});

test("a disabled reader's answers neither push items down the queue nor count as checked", async () => {
  const s = site();
  await s.importItems([item("R1", 1), item("R1", 2)]);
  const a = await s.reader("A");
  const b = await s.reader("B");
  await s.answer(b, { item: (await s.next(b))!.id, verdict: "accept" });
  await s.admin("readers/2/disable", "POST");
  assert.equal((await s.next(a))!.key, "R1/line-1", "the item only a disabled reader answered comes first again");
  const me = (await (await s.call("me", { cookie: a })).json()) as { batches: { untouched: number }[] };
  assert.equal(me.batches[0]!.untouched, 2);
});

test("a rerun reports items whose question or source changed, and items left retired", async () => {
  const s = site();
  await s.importItems([item("R1", 1), item("R1", 2), item("R1", 3)]);
  await s.admin("retire", "POST", { batch: "R1", keys: ["R1/line-1", "R1/line-2"] });
  const r = (await s.importItems([item("R1", 1, { question: "ವೊ: is it ಮೊ?" }), item("R1", 2, { source: { text: "ಮೂಲ", image: { type: "image/png", data: PNG } } }), item("R1", 3)])) as { changed: string[]; retired: string[] };
  assert.deepEqual(r.changed, ["R1/line-1", "R1/line-2"]);
  assert.deepEqual(r.retired, ["R1/line-3"]);
});
